// 판정 모듈 (문서 5-5). 세 표면(채팅, 쪽지, 방명록)이 같은 결과를 내도록 판정은 이 함수 하나로만 한다.
// DB에 쓰지 않고 결과만 돌려준다. 방 주인인지, 연락처가 처음인지는 결과를 받은 repo 계층이 정한다.
import { createHash } from "node:crypto";
import { findContact, maskContact } from "./contact";
import { findEvasion, findSplit } from "./evasion";
import { matchLexicon, type Lexicon } from "./lexicon";
import { normalize } from "./normalize";
import type { Moderate, OpenAIModeration } from "./openai";
import { MODERATION_POLICY } from "./policy";
import { findPattern, findSelfHarm } from "./patterns";

export type Surface = "chat" | "note" | "guestbook" | "nickname";

export type ScreenInput = {
  text: string; // 원문
  surface: Surface;
  authorId: string;
  // 같은 사람이 같은 방에 방금 쓴 공개 글 (최신 먼저). 나눠 보낸 단어를 찾을 때만 쓴다.
  recentTexts?: string[];
};

export type ScreenOutcome =
  | "publish" // 공개 저장
  | "block" // 위반. 숨김 저장 + 경고
  | "contact" // 연락처. 처음이면 경고 없이 숨김, 2번째부터 block과 같음 (repo가 정함)
  | "hold_self_harm" // 확인 필요. 숨김 저장, 경고 없음, 관리자만 원문
  | "hold_review"; // 오탐 위험 카테고리. 숨김 저장, 경고 없음, 검토 목록

export type OpenAIStatus = OpenAIModeration["status"] | "skipped_earlier_hit";

export type ScreenResult = {
  outcome: ScreenOutcome;
  // 근거 종류만. 예: "lexicon:en:sev5", "regex:contact:phone", "openai:harassment"
  reasons: string[];
  scores: Record<string, number> | null;
  openai: OpenAIStatus;
  versions: { lexicon: string; patterns: string; thresholds: string; model: string | null };
  normalizedHash: string;
};

export type ScreenDeps = {
  lexicon: Lexicon;
  moderate: Moderate;
  // DB(moderation_patterns)에 둔 우회 표기 regex. 정규화한 글과 원문 양쪽에 돌린다.
  extraPatterns?: { name: string; re: RegExp }[];
  // 단계별 진행 기록. 개발 중 콘솔 확인용 (server.ts). 걸린 사전 단어는 넘기지 않고 근거 종류만 넘긴다.
  trace?: (step: TraceStep) => void;
};

export type TraceStep =
  | { stage: "lexicon" | "regex" | "evasion" | "contact"; hit: string | null }
  | { stage: "openai"; status: OpenAIStatus; ms: number; flagged?: string[] }
  | { stage: "decision"; outcome: ScreenOutcome; reasons: string[] };

const P = MODERATION_POLICY;

export function hashNormalized(text: string): string {
  return createHash("sha256").update(normalize(text).text).digest("hex");
}

// OpenAI 결과를 우리 처리 묶음으로 바꾼다 (문서 5-4 표).
export function decideOpenAI(r: Extract<OpenAIModeration, { status: "called" }>): {
  outcome: ScreenOutcome;
  reasons: string[];
} {
  const hit = (c: string) => r.categories[c] === true;
  const hard = P.hardBlockCategories.filter(
    (c) => hit(c) || (r.scores[c] ?? 0) >= (P.hardBlockScoreFloor[c] ?? Infinity),
  );
  if (hard.length) return { outcome: "block", reasons: hard.map((c) => `openai:${c}`) };

  // 자해는 점수 기준 카테고리와 harassment보다 먼저 본다. 자해 글은 경고 없이 관리자만 봐야 하는데,
  // 자해 글에 violence가 함께 붙는 경우가 많다 (평가셋 18-1).
  const selfHarm = P.selfHarmCategories.filter(hit);
  if (selfHarm.length) return { outcome: "hold_self_harm", reasons: selfHarm.map((c) => `openai:${c}`) };

  const scored = Object.entries(P.scoreThresholds)
    .filter(([c, th]) => (th === null ? hit(c) : (r.scores[c] ?? 0) >= th))
    .map(([c]) => c);
  if (scored.length) return { outcome: "block", reasons: scored.map((c) => `openai:${c}`) };

  if (hit("harassment")) {
    return { outcome: P.harassmentMode === "block" ? "block" : "hold_review", reasons: ["openai:harassment"] };
  }

  return { outcome: "publish", reasons: [] };
}

export async function screen(input: ScreenInput, deps: ScreenDeps): Promise<ScreenResult> {
  const n = normalize(input.text);
  const base = {
    normalizedHash: createHash("sha256").update(n.text).digest("hex"),
    versions: {
      lexicon: deps.lexicon.version,
      patterns: P.versions.patterns,
      thresholds: P.versions.thresholds,
      model: null as string | null,
    },
  };
  const early = (outcome: ScreenOutcome, reason: string): ScreenResult => ({
    ...base,
    outcome,
    reasons: [reason],
    scores: null,
    openai: "skipped_earlier_hit",
  });

  const trace = deps.trace ?? (() => {});
  const done = (r: ScreenResult): ScreenResult => {
    trace({ stage: "decision", outcome: r.outcome, reasons: r.reasons });
    return r;
  };

  // 싼 것부터 본다. 사전·regex에 걸린 글은 OpenAI에 보내지 않는다.
  const term = matchLexicon(deps.lexicon, n);
  const lexiconHit = term ? `lexicon:${term.lang}:${term.tag}` : null;
  trace({ stage: "lexicon", hit: lexiconHit });

  let patternHit: string | null = null;
  const pattern = findPattern(n.text);
  if (pattern) patternHit = `regex:${pattern}`;
  else {
    const db = (deps.extraPatterns ?? []).find((p) => p.re.test(n.text) || p.re.test(input.text));
    if (db) patternHit = `regex:db:${db.name}`;
  }
  trace({ stage: "regex", hit: patternHit });

  if (lexiconHit) {
    // 욕설이 섞인 자해 글은 경고하지 않는다. 사전에 걸린 글은 외부로 보내지 않으므로 여기서 가린다.
    // 상대를 향한 위협 틀에도 걸렸으면 위반으로 둔다.
    if (!patternHit && findSelfHarm(n.text)) {
      return done({ ...early("hold_self_harm", "regex:self_harm"), reasons: ["regex:self_harm", lexiconHit] });
    }
    return done(early("block", lexiconHit));
  }
  if (patternHit) return done(early("block", patternHit));

  const evasion = findEvasion(deps.lexicon, input.text) ?? findSplit(deps.lexicon, input.text, input.recentTexts ?? []);
  const evasionHit = evasion ? `evasion:${evasion.kind}:${evasion.term.lang}:${evasion.term.tag}` : null;
  trace({ stage: "evasion", hit: evasionHit });

  const contact = findContact(input.text);
  const contactHit = contact ? `regex:contact:${contact}` : null;
  trace({ stage: "contact", hit: contactHit });

  // 우회 표기는 우연히 이어진 정상 문장일 수 있어 경고 없이 검토로 보낸다. 금지어에 걸린 글이라 OpenAI에는 보내지 않는다.
  if (evasionHit) {
    if (findSelfHarm(n.text)) {
      return done({ ...early("hold_self_harm", "regex:self_harm"), reasons: ["regex:self_harm", evasionHit] });
    }
    if (contactHit) return done({ ...early("contact", contactHit), reasons: [contactHit, evasionHit] });
    return done(early("hold_review", evasionHit));
  }
  // 채팅과 쪽지는 연락처가 있어도 위협·자해를 확인한다. 닉네임과 방명록 이름은 여기서 끝낸다.
  if (contactHit && input.surface !== "chat" && input.surface !== "note") return done(early("contact", contactHit));

  const started = Date.now();
  const ai = await deps.moderate(contactHit ? maskContact(input.text) : input.text, input.authorId);
  if (ai.status !== "called") {
    trace({ stage: "openai", status: ai.status, ms: Date.now() - started });
    if (contactHit) return done({ ...early("contact", contactHit), openai: ai.status });
    // 판정 실패: 사전·regex를 통과했으므로 공개 (문서 6-4)
    return done({ ...base, outcome: "publish", reasons: [], scores: null, openai: ai.status });
  }
  trace({
    stage: "openai",
    status: "called",
    ms: Date.now() - started,
    flagged: Object.entries(ai.categories)
      .filter(([, v]) => v)
      .map(([c]) => `${c}=${(ai.scores[c] ?? 0).toFixed(2)}`),
  });
  const aiDecision = decideOpenAI(ai);
  // 연락처는 위반과 자해보다 뒤, 검토 숨김보다 앞이다. 검토에서 풀려 연락처가 공개되는 일을 막는다.
  const decided: { outcome: ScreenOutcome; reasons: string[] } = !contactHit
    ? aiDecision
    : aiDecision.outcome === "block" || aiDecision.outcome === "hold_self_harm"
      ? { outcome: aiDecision.outcome, reasons: [...aiDecision.reasons, contactHit] }
      : { outcome: "contact", reasons: [contactHit] };
  return done({
    ...base,
    versions: { ...base.versions, model: P.openai.model },
    outcome: decided.outcome,
    reasons: decided.reasons,
    scores: ai.scores,
    openai: "called",
  });
}
