-- 0021: 제안 문장(title, cause, proposal)이 어디서 왔는지. errorLog.analyze 가 쓴다 (#152).
--    rule: 규칙(analyze.ts RULES) 또는 규칙에 맞지 않을 때의 기본 문장
--    llm:  규칙에 맞지 않은 묶음을 OpenAI 가 쓴 것. 다음 실행에서는 다시 부르지 않고 횟수만 고친다.
--          고친(done) 묶음이 또 나서 다시 열릴 때만 새로 부른다.
alter table app_error_proposals
  add column text_source text not null default 'rule' check (text_source in ('rule', 'llm'));
