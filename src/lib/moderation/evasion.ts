// 사전 단어를 쪼개거나 가린 우회 표기 비교 (docs/dev/moderation.md 3-1-2). 결과는 위반이 아니라 검토 숨김으로만 쓴다.
import { SUFFIXES, lookupWord, type Lexicon, type LexiconTerm } from "./lexicon";
import { normalize } from "./normalize";

export type EvasionHit = { kind: "joined" | "masked" | "split"; term: LexiconTerm };

// he'll이 hell로 붙지 않게 영어 축약형 어미를 지운다.
const CONTRACTION = /['’](?:ll|s|t|re|ve|d|m|em)(?![\p{L}\p{N}])/gu;
const LINK = /^(?:https?:\/\/|www\.)/;
// 치환 문자(@ $ ! |)를 글자로 볼 때와 구분 기호로 볼 때를 모두 시도한다.
const SEPARATORS = [/[^\p{L}\p{N}@$!|]+/u, /[^\p{L}\p{N}]+/u];
const MASK = /[*#]/;

function lookupJoined(lex: Lexicon, joined: string): LexiconTerm | null {
  const n = normalize(joined);
  if (n.tokens.length !== 1) return null;
  return lookupWord(lex, n.tokens[0]) ?? lookupWord(lex, n.squeezedTokens[0]);
}

// 띄어쓰기 없이 기호로 나뉜 이웃 조각을 이어 비교한다 (fu;ck).
function matchJoined(lex: Lexicon, chunk: string): LexiconTerm | null {
  for (const separator of SEPARATORS) {
    const pieces = chunk.split(separator).filter(Boolean);
    for (let start = 0; start < pieces.length - 1; start++) {
      let joined = pieces[start];
      for (let end = start + 1; end < pieces.length && joined.length <= lex.maxWordLength; end++) {
        joined += pieces[end];
        const hit = lookupJoined(lex, joined);
        if (hit) return hit;
      }
    }
  }
  return null;
}

// 가린 기호 하나를 글자 하나로 보고 비교한다 (f*ck). 첫 글자와 끝 글자는 보여야 한다.
function matchMasked(lex: Lexicon, chunk: string): LexiconTerm | null {
  for (const word of chunk.split(/[^\p{L}*#]+/u)) {
    const masked = word.replace(/^[*#]+|[*#]+$/g, "");
    if (!MASK.test(masked)) continue;
    const forms = [masked, ...SUFFIXES.filter((s) => masked.endsWith(s)).map((s) => masked.slice(0, -s.length))];
    for (const form of forms) {
      if (form.length < 4 || !MASK.test(form) || MASK.test(form.at(-1)!)) continue;
      const re = new RegExp(`^${form.replace(/[*#]/g, "\\p{L}")}$`, "u");
      for (const [key, term] of lex.words) {
        if (key.length === form.length && !lex.allow.has(key) && re.test(key)) return term;
      }
    }
  }
  return null;
}

// 한 메시지 안의 우회 표기를 찾는다.
export function findEvasion(lex: Lexicon, raw: string): EvasionHit | null {
  const text = raw.normalize("NFKC").toLowerCase().replace(CONTRACTION, " ");
  for (const chunk of text.split(/\s+/)) {
    if (!chunk || LINK.test(chunk)) continue;
    const joined = matchJoined(lex, chunk);
    if (joined) return { kind: "joined", term: joined };
    const masked = matchMasked(lex, chunk);
    if (masked) return { kind: "masked", term: masked };
  }
  return null;
}

// 여러 메시지로 나눠 보낸 단어를 찾는다. recent는 같은 사람의 직전 글이고 최신 글이 먼저다.
// 두 글이 모두 여러 단어면 우연히 이어진 것으로 보고 넘어간다 ("a new pen" → "is it good").
export function findSplit(lex: Lexicon, raw: string, recent: string[]): EvasionHit | null {
  const current = normalize(raw).tokens;
  if (!current.length) return null;
  let joined = current[0];
  let single = current.length === 1;
  for (const body of recent) {
    const previous = normalize(body).tokens;
    if (!previous.length) continue;
    if (!single && previous.length > 1) return null;
    joined = previous[previous.length - 1] + joined;
    if (joined.length > lex.maxWordLength) return null;
    const term = lookupJoined(lex, joined);
    if (term) return { kind: "split", term };
    if (previous.length > 1) return null;
    single = true;
  }
  return null;
}
