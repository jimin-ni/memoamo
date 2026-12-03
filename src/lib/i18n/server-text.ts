// 서버가 돌려주는 안내 글(서버 액션, API, 서버가 검사한 결과)의 영어. 서버는 한국어 원문을 그대로 돌려주고,
// 화면이 보여 줄 때 localize(원문, 언어) 로 바꾼다. 서버 코드에 언어를 넘기지 않아도 되게 한 곳에 모았다.
// - 서버 쪽 문구를 새로 만들거나 고치면 여기의 영어도 같이 고친다. 표에 없는 글은 원문(한국어) 그대로 보인다.
// - 숫자가 들어가는 글은 PATTERNS 에 정규식으로 둔다.
// - 사람이 쓴 글(채팅, 방명록, 편지의 내용과 이름)은 여기를 지나지 않는다.
import type { Language } from "./index";
import { moderationText } from "@/lib/moderation/policy";

const EXACT: Record<string, string> = {
  // 공통
  "로그인이 필요합니다.": "Please log in.",
  "로그인이 필요해요.": "Please log in.",
  "잘못된 요청이에요.": "Invalid request.",
  "처리하지 못했어요.": "Something went wrong.",
  "권한이 없어요.": "You don’t have permission.",
  "허용되지 않은 역할입니다.": "That role isn’t allowed.",
  "알 수 없는 오류": "Unknown error",
  // 방 (heap/messages.ts)
  "방을 찾을 수 없어요.": "Room not found.",
  "이 방의 주인만 할 수 있어요.": "Only the room owner can do this.",
  "이름은 1자 이상 12자 이하로 적어 주세요.": "Names must be 1–12 characters.",
  "오늘은 이미 남겼어요. 내일 다시 남길 수 있어요.": "You already signed today. You can sign again tomorrow.",
  "방 꾸미기 내용이 올바르지 않아요.": "The room layout isn’t valid.",
  "방 사진을 올리지 못했어요.": "Couldn’t upload the room photo.",
  "크리에이터 계정만 할 수 있어요.": "Only creator accounts can do this.",
  "고를 수 없는 템플릿이에요.": "That template isn’t available.",
  "쓸 수 없는 주소예요.": "That address can’t be used.",
  "방 이름은 1자 이상 40자 이하로, 줄바꿈 없이 적어 주세요.": "Room names must be 1–40 characters, on one line.",
  "이미 쓰고 있는 주소예요. 다른 주소를 골라 주세요.": "That address is taken. Please choose another.",
  "이미 내 방이 있어요.": "You already have a room.",
  "시도가 너무 많아요. 잠시 뒤에 다시 해 주세요.": "Too many attempts. Please try again in a moment.",
  "먼저 내 미니홈을 만들어 주세요.": "Please create your room first.",
  "유튜브 채널 주소(youtube.com/@이름 또는 /channel/UC…)나 @핸들을 적어 주세요.": "Enter a YouTube channel address (youtube.com/@name or /channel/UC…) or an @handle.",
  "영상 가져오기는 10분에 한 번만 할 수 있어요. 잠시 뒤에 다시 해 주세요.": "You can import videos once every 10 minutes. Please try again later.",
  "채널을 찾지 못했어요. 주소를 다시 확인해 주세요.": "Channel not found. Please check the address.",
  "이미 다른 크리에이터가 연결한 채널이에요.": "Another creator has already linked this channel.",
  "연결할 수 있는 채널 수를 넘었어요.": "You’ve reached the channel limit.",
  "지금은 영상 가져오기를 쓸 수 없어요.": "Video import isn’t available right now.",
  "영상을 가져오지 못했어요. 잠시 뒤에 다시 해 주세요.": "Couldn’t import videos. Please try again in a moment.",
  "유튜브 영상 링크만 넣을 수 있어요. 한 줄에 하나씩 붙여 넣어 주세요.": "Only YouTube video links can be added. Paste one per line.",
  "한 번에 붙여 넣을 수 있는 링크 수를 넘었어요. 나눠서 넣어 주세요.": "Too many links at once. Please paste them in smaller batches.",
  "영상을 찾을 수 없어요.": "Video not found.",
  "뺄 수 있는 영상 수를 넘었어요.": "You can’t hide any more videos.",
  "쪽지는 1자 이상 200자 이하, 8줄 이하로 적어 주세요.": "Letters must be 1–200 characters and up to 8 lines.",
  "답장은 1자 이상 200자 이하로 적어 주세요.": "Replies must be 1–200 characters.",
  "이름은 12자까지 적을 수 있어요.": "Names can be up to 12 characters.",
  "이 방에는 쪽지 트리가 없어요": "This room has no letter tree",
  "고를 수 없는 색이나 글씨체예요.": "That colour or font isn’t available.",
  "쪽지를 걸 수 없는 자리예요.": "A letter can’t be hung there.",
  "다른 쪽지와 너무 가까워요. 조금 옆에 걸어 주세요.": "Too close to another letter. Hang it a little to the side.",
  "오늘 남길 수 있는 쪽지를 다 썼어요. 내일 다시 남길 수 있어요.": "You’ve used up today’s letters. You can write again tomorrow.",
  "긴 글을 쓸 수 있는 횟수(EXTEND LIMIT)를 다 썼어요.": "You’ve used up your longer posts (EXTEND LIMIT).",
  "쪽지를 찾을 수 없어요.": "Letter not found.",
  "내가 쓴 쪽지만 지울 수 있어요.": "You can only delete your own letters.",
  "공개 시각이 올바르지 않아요.": "The reveal time isn’t valid.",
  "공개 시각이 되기 전에는 쪽지를 열 수 없어요.": "Letters can’t be opened before the reveal time.",
  "방 주인만 볼 수 있어요.": "Only the room owner can see this.",
  // 방 주소 (heap/slug.ts)
  "주소에는 영문 소문자, 숫자, 하이픈(-)만 쓸 수 있어요.": "Addresses can only use lowercase letters, numbers and hyphens (-).",
  "하이픈은 처음과 끝에 둘 수 없고 연달아 쓸 수 없어요.": "Hyphens can’t be at the start or end, or repeated.",
  "이 주소는 쓸 수 없어요. 다른 주소를 골라 주세요.": "This address can’t be used. Please choose another.",
  // 가구 자리 (heap/layout.ts 의 itemPlacementError, 꾸미기 알림에 붙는다)
  "가구가 방 밖으로 나가요.": "The furniture goes outside the room.",
  "벽에 거는 가구는 뒷벽이나 왼쪽 벽 안에 붙여 걸어야 해요.": "Wall pieces must hang inside the back or left wall.",
  "벽에 거는 가구의 높이가 벽 안에 들지 않아요.": "The wall piece doesn’t fit within the wall height.",
  "액자 높이가 올바르지 않아요.": "The frame height isn’t valid.",
  "액자는 뒷벽이나 왼쪽 벽에 붙여 걸어야 해요.": "Frames must hang on the back or left wall.",
  "벽에 거는 가구는 높이가 있어야 해요.": "Wall pieces need a height.",
  "벽에 거는 가구는 뒷벽이나 왼쪽 벽에 등을 붙여 걸어야 해요.": "Wall pieces must hang with their back against the back or left wall.",
  "이 방에는 사진 더미가 있어야 해요.": "This room needs a photo pile.",
  // 신고·차단 (moderation/repo.ts, heap/blocks-repo.ts)
  "메시지를 찾을 수 없어요.": "Message not found.",
  "신고할 권한이 없어요.": "You can’t report this.",
  "방 주인의 글은 신고할 수 없어요.": "The room owner’s posts can’t be reported.",
  "이미 내려간 글이에요.": "This post was already taken down.",
  "글을 찾을 수 없어요.": "Post not found.",
  "차단할 권한이 없어요.": "You can’t block this person.",
  "자기 자신은 차단할 수 없어요.": "You can’t block yourself.",
  "사용자를 찾을 수 없어요.": "User not found.",
  "관리자는 차단할 수 없어요.": "Admins can’t be blocked.",
  "이미 차단한 사용자예요.": "You already blocked this user.",
  "처리할 수 없는 차단이에요.": "This block can’t be changed.",
  "재검토를 요청할 차단이 없어요.": "There’s no block to appeal.",
  "이미 재검토를 요청했어요.": "You already asked for a review.",
  "검토할 기록이 아니에요.": "This record can’t be reviewed.",
  "원문을 볼 수 없어요.": "The original can’t be viewed.",
  "이미 풀린 차단이에요.": "This block was already lifted.",
  "내 글은 가릴 수 없어요.": "You can’t hide your own post.",
  "익명 쪽지": "Anonymous letter",
  // 금칙어 사전 (moderation/dictionary-repo.ts)
  "관리자만 바꿀 수 있어요.": "Only admins can change this.",
  "단어를 입력해 주세요.": "Please enter a word.",
  "이미 허용 목록에 있어요.": "Already on the allow list.",
  "이미 지워졌어요.": "Already deleted.",
  // 버블 채팅 (bubble/actions.ts, talk-actions.ts, policy.ts, API)
  "크리에이터만 대화방을 열 수 있어요.": "Only creators can open a chat room.",
  "대화방 이름을 입력해 주세요.": "Please enter a chat room name.",
  "이미 열린 대화방이 있어요. 닫은 뒤에 새로 열 수 있어요.": "You already have an open chat room. Close it to open a new one.",
  "대화방을 찾을 수 없어요.": "Chat room not found.",
  "이 대화방에는 참여할 수 없어요.": "You can’t join this chat room.",
  "닫힌 대화방입니다.": "This chat room is closed.",
  "이 대화방에서는 메시지를 보낼 수 없어요.": "You can’t send messages in this chat room.",
  "답장할 메시지를 찾을 수 없어요.": "The message you’re replying to wasn’t found.",
  "메시지를 너무 많이 보냈어요. 잠시 후 다시 시도해 주세요.": "You’ve sent too many messages. Please try again shortly.",
  "삭제할 수 없어요. 보낸 지 10분이 지났거나 이미 삭제되었어요.": "Can’t delete. It’s been over 10 minutes or it was already deleted.",
  "대화방을 닫을 권한이 없어요.": "You can’t close this chat room.",
  "이미 닫힌 대화방이에요.": "This chat room is already closed.",
  "메시지를 입력해 주세요.": "Please enter a message.",
  "이 대화방을 볼 수 없어요.": "You can’t view this chat room.",
  "이 대화를 볼 수 없어요.": "You can’t view this conversation.",
  "AI 반응 미리보기는 지금 쓰지 않아요.": "AI reaction preview is turned off right now.",
  "구독자만 반응 미리보기를 쓸 수 있어요.": "Only subscribers can use reaction preview.",
  "크리에이터만 크리에이터 톡을 쓸 수 있어요.": "Only creators can use Creator Talk.",
  "대화할 크리에이터를 골라 주세요.": "Please choose creators to talk with.",
  "크리에이터만 초대할 수 있어요.": "Only creators can be invited.",
  "이 대화에서는 메시지를 보낼 수 없어요.": "You can’t send messages in this conversation.",
  "나만 남은 대화": "Just me",
  // 크리에이터 프로필 (creator/actions.ts)
  "크리에이터만 성격을 저장할 수 있어요.": "Only creators can save a persona.",
  "크리에이터만 프로필 사진을 등록할 수 있어요.": "Only creators can upload a profile photo.",
  "사진 파일을 골라 주세요.": "Please choose a photo file.",
  "PNG, JPEG, WebP, GIF 사진만 올릴 수 있어요.": "Only PNG, JPEG, WebP and GIF photos can be uploaded.",
  "크리에이터만 프로필 사진을 바꿀 수 있어요.": "Only creators can change the profile photo.",
  // 닉네임 (nickname.ts)
  "사용할 수 있는 닉네임이에요.": "This nickname is available.",
  "닉네임을 입력해 주세요.": "Please enter a nickname.",
  "커뮤니티 가이드라인을 지키는 닉네임을 사용해 주세요.": "Please use a nickname that follows the community guidelines.",
  "커뮤니티 가이드라인을 어기는 닉네임은 제한될 수 있어요.": "Nicknames that break the community guidelines may be restricted.",
};

// 검사 결과의 뒷부분 ("items[3].fn: 링크는 http(s) 주소여야 해요." 의 ": " 뒤). 앞의 위치는 그대로 둔다
const DETAIL: Record<string, string> = {
  "객체가 아니에요.": "must be an object.",
  "객체여야 해요.": "must be an object.",
  "비어 있어요.": "is empty.",
  "알 수 없는 기능 종류": "unknown function type",
  "earlyModeration은 true/false여야 해요.": "earlyModeration must be true/false.",
  "날짜는 YYYY-MM-DD 형식의 실제 날짜여야 해요.": "dates must be real dates in YYYY-MM-DD format.",
  "링크는 http(s) 주소여야 해요.": "links must be http(s) addresses.",
  "유튜브 영상이나 재생목록 주소여야 해요.": "must be a YouTube video or playlist address.",
  "이메일 주소가 올바르지 않아요.": "the email address isn’t valid.",
  "제목과 url(또는 email) 하나만 있어야 해요.": "needs a title and exactly one url (or email).",
  "주소는 http(s) 또는 mailto여야 해요.": "addresses must be http(s) or mailto.",
  "모델 가구에만 쓸 수 있어요.": "only works on model furniture.",
  "#RRGGBB 형식이어야 해요.": "must be in #RRGGBB format.",
};
const DETAIL_PATTERNS: [RegExp, (...m: string[]) => string][] = [
  [/^알 수 없는 필드 (.+)$/, (f) => `unknown field ${f}`],
  [/^알 수 없는 부분 (.+)$/, (p) => `unknown part ${p}`],
  [/^이 모델에는 (.+) 부분이 없어요\.$/, (p) => `this model has no ${p} part.`],
  [/^날짜는 (\d+)개까지예요\.$/, (n) => `up to ${n} dates.`],
  [/^링크는 (\d+)개까지예요\.$/, (n) => `up to ${n} links.`],
  [/^(설명|이름|제목)은 1~(\d+)자여야 해요\.$/, (w, n) => `${({ 설명: "descriptions", 이름: "names", 제목: "titles" } as Record<string, string>)[w]} must be 1–${n} characters.`],
  [/^이 가구에는 (.+) 기능을 달 수 없어요\.$/, (k) => `this furniture can’t hold the ${k} function.`],
];
function detail(text: string): string | null {
  if (DETAIL[text]) return DETAIL[text];
  for (const [re, fn] of DETAIL_PATTERNS) {
    const m = re.exec(text);
    if (m) return fn(...m.slice(1));
  }
  return null;
}

// 숫자가 들어가는 글
const PATTERNS: [RegExp, (...m: string[]) => string][] = [
  [/^(\d+)초 뒤에 다시 보낼 수 있어요\.$/, (s) => `You can send again in ${s} seconds.`],
  [/^대화방 이름은 (\d+)자까지 쓸 수 있어요\.$/, (n) => `Chat room names can be up to ${n} characters.`],
  [/^대화 이름은 (\d+)자까지 쓸 수 있어요\.$/, (n) => `Conversation names can be up to ${n} characters.`],
  [/^메시지는 (\d+)자까지 보낼 수 있어요\. \(현재 (\d+)자\)$/, (n, c) => `Messages can be up to ${n} characters. (now ${c})`],
  [/^대화에는 나를 포함해 (\d+)명까지 들어갈 수 있어요\.$/, (n) => `A conversation can have up to ${n} people, including you.`],
  [/^성격은 (\d+)자까지 쓸 수 있어요\.$/, (n) => `Personas can be up to ${n} characters.`],
  [/^사진은 (\d+)KB까지 올릴 수 있어요\.$/, (n) => `Photos can be up to ${n} KB.`],
  [/^(\d+)자 이하로 입력해 주세요\.$/, (n) => `Please enter ${n} characters or fewer.`],
  [/^닉네임은 (\d+)자를 넘지 않게 입력해 주세요\.$/, (n) => `Nicknames can be up to ${n} characters.`],
  [/^주소는 (\d+)자 이상 (\d+)자 이하로 적어 주세요\.$/, (a, b) => `Addresses must be ${a}–${b} characters.`],
];

// 작성자 안내(모더레이션) 문구는 policy.ts 의 두 언어 표에서 바로 짝을 맞춘다
const ko = moderationText("ko");
const en = moderationText("en");
for (const k of Object.keys(ko) as (keyof typeof ko)[]) {
  const a = ko[k];
  const b = en[k];
  if (typeof a === "string" && typeof b === "string") EXACT[a] = b;
}
PATTERNS.push(
  [/^규칙 위반으로 게시되지 않았어요\. \(경고 (\d+)\/\d+\)( 경고가 3회 쌓여 이제 글을 쓸 수 없어요\.)?$/, (n, more) => `${en.blocked(Number(n))}${more ? ` ${en.nowBlocked}` : ""}`],
  [/^규칙 위반 직후라 (\d+)초 뒤에 다시 보낼 수 있어요\.$/, (s) => en.cooldown(Number(s))],
);

// 서버가 준 안내 글을 고른 언어로. 모르는 글은 그대로 둔다.
export function localize(text: string | null | undefined, lang: Language): string {
  if (!text) return text ?? "";
  if (lang === "ko") return text;
  const hit = EXACT[text];
  if (hit) return hit;
  for (const [re, fn] of PATTERNS) {
    const m = re.exec(text);
    if (m) return fn(...m.slice(1));
  }
  // 검사 결과의 뒷부분만 온 것, 또는 "위치: 내용" 꼴의 검사 결과
  const whole = detail(text);
  if (whole) return whole.charAt(0).toUpperCase() + whole.slice(1);
  const colon = text.indexOf(": ");
  if (colon > 0) {
    const d = detail(text.slice(colon + 2));
    if (d) return `${text.slice(0, colon)}: ${d}`;
  }
  return text;
}
