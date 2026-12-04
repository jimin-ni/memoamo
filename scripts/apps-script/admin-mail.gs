// memoamo 관리자 알림 메일 (Google Apps Script 웹 앱). docs/dev/cron.md 참고.
// script.google.com 의 새 프로젝트에 이 파일 내용을 붙여 넣고 웹 앱으로 배포한다.
//   배포 설정: 실행 계정 = 나, 액세스 권한 = 모든 사용자 (크론이 로그인 없이 부르므로). 막는 것은 SECRET 이다.
// 프로젝트 설정 > 스크립트 속성에 두 값을 넣는다. 코드와 저장소에는 넣지 않는다.
//   SECRET      .env.local 의 ADMIN_MAIL_SECRET 과 같은 값
//   RECIPIENTS  받는 주소. 여럿이면 쉼표로 나눈다
// 받는 사람은 스크립트 속성으로만 정한다. 요청이 받는 사람을 바꿀 수 없다.
// 보내는 쪽(scripts/admin-mail.mjs)은 건수와 종류만 싣는다. 이 스크립트도 길이를 잘라 받는다.

var MAX_SUBJECT = 120;
var MAX_LINES = 30;
var MAX_LINE = 200;

function doPost(e) {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('SECRET');
  var recipients = props.getProperty('RECIPIENTS');
  if (!secret || !recipients) return reply({ ok: false, error: 'not-configured' });

  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply({ ok: false, error: 'bad-json' });
  }
  if (!body || body.secret !== secret) return reply({ ok: false, error: 'forbidden' });

  var subject = String(body.subject || '').slice(0, MAX_SUBJECT);
  if (!subject) return reply({ ok: false, error: 'no-subject' });
  var lines = Array.isArray(body.lines) ? body.lines.slice(0, MAX_LINES).map(function (l) { return String(l).slice(0, MAX_LINE); }) : [];

  MailApp.sendEmail({
    to: recipients,
    subject: '[memoamo] ' + subject,
    body: lines.join('\n') + '\n\n- memoamo 자동 알림',
  });
  return reply({ ok: true, remaining: MailApp.getRemainingDailyQuota() });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
