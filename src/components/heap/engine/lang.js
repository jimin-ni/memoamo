// 엔진이 화면에 쓰는 글의 언어. 설정(src/lib/settings/prefs.ts)에서 고른 언어를 그때그때 읽는다.
// tr('쪽지함', 'Letters') 처럼 두 언어를 같이 적고, 글을 만드는 순간의 언어를 고른다.
// 계속 떠 있는 글(단추 이름 등)은 onLanguage 로 언어가 바뀔 때 다시 쓴다.
import { currentLanguage } from '../../../lib/settings/prefs';
import { localize } from '../../../lib/i18n/server-text';

export const lang = () => currentLanguage();
export const tr = (ko, en) => (currentLanguage() === 'en' ? en : ko);

// 언어가 바뀌면 fn 을 부른다 (같은 탭은 cmms:prefs, 다른 탭은 storage). 끊는 함수를 돌려준다.
export function onLanguage(fn) {
  let last = currentLanguage();
  const check = () => { const now = currentLanguage(); if (now !== last) { last = now; fn(now); } };
  window.addEventListener('cmms:prefs', check);
  window.addEventListener('storage', check);
  return () => { window.removeEventListener('cmms:prefs', check); window.removeEventListener('storage', check); };
}

// 서버가 준 안내 글(한국어 원문)을 지금 언어로 (src/lib/i18n/server-text.ts)
export const msg = text => localize(text, currentLanguage());
