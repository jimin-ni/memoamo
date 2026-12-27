// 힙 유튜브 영상 하루 점검. Render Cron Job(claude-cron-youtube)이 하루 한 번 돌린다. docs/dev/cron.md 참고.
//   node --env-file=.env.local scripts/heap-youtube-daily.mjs [--dry-run]
// 1) 새로 고침: 힙의 모든 유튜브 영상을 videos.list로 다시 읽어 제목, 조회수, 올린 채널 이름을 고친다 (50개당 1유닛).
//    더는 힙에 둘 수 없는 영상(지워짐, 비공개, 퍼가기 막힘)은 줄을 지운다 (2026-12-03 윤 결정).
//    가져오기와 같은 거름 규칙을 쓴다 (youtube-api.mjs 의 fetchYoutubeVideos): 결과에 없으면 둘 수 없는 영상이다.
// 2) 새 영상: 연결된 유튜브 채널마다 업로드 목록 첫 쪽(최근 50개)을 읽어, 힙에 없고 빼 두지 않은 영상을 넣는다.
//    합계 상한(300, 한 풀)까지만 넣고 오래된 영상은 밀어내지 않는다. 상한 때문에 못 넣은 최근 영상이 있으면 관리자에게 알린다.
// 3) 보관 기한이 지난 탈퇴 후 보관 정보를 지운다 (withdrawn-purge.mjs). 유튜브 작업과 따로 돌아 한쪽이 실패해도 다른 쪽은 한다.
// 팬 조각(heap_pieces)은 고치지 않고 볼 수 없게 된 수만 센다.
// --dry-run: API는 부르되 DB에 쓰지 않고 메일도 보내지 않는다.
// 출력과 메일에는 건수와 방 주소(slug)만 싣는다. API 키, 사용자 정보는 싣지 않는다.
import pg from "pg";
import { createYoutubeClient, fetchYoutubeUploads, fetchYoutubeVideos } from "../src/lib/heap/youtube-api.mjs";
import { sendAdminMail } from "./admin-mail.mjs";
import { purgeWithdrawn } from "./withdrawn-purge.mjs";

// src/lib/heap/policy.ts 의 HEAP_FUNNEL_POLICY.importTotalMax 와 같은 값이어야 한다.
const TOTAL_MAX = 300;
// 업로드 목록은 첫 쪽만 본다. 하루에 50개 넘게 올리는 채널은 없다고 본다.
const UPLOAD_PAGES = 1;
// 상한 알림은 이 시간 안에 올라온 영상만 센다. 하루 한 번 도는 크론이 같은 영상을 매일 다시 알리지 않게 한다.
const ALERT_WINDOW_MS = 36 * 60 * 60 * 1000;
// 한 번에 지울 영상이 이보다 많으면 지우지 않고 알리기만 한다 (API 쪽 이상으로 힙을 비우는 일을 막는다).
const DELETE_GUARD = { minRows: 10, maxShare: 0.2 };

const dryRun = process.argv.includes("--dry-run");
const log = (...a) => console.log("[youtube-daily]", ...a);

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });

/** @type {string[]} 관리자 메일에 실을 줄 */
const alerts = [];
let failed = false;

// 유튜브 키가 없거나 API가 실패해도 정리는 되도록 가장 먼저 한다.
try {
  log(`탈퇴 보관 정보 ${dryRun ? "지울 대상" : "지움"}: ${await purgeWithdrawn(db, dryRun)}줄`);
} catch (error) {
  failed = true;
  log("탈퇴 보관 정보 정리 실패:", error instanceof Error ? error.message : "알 수 없음");
  alerts.push("기한이 지난 탈퇴 보관 정보를 지우지 못했어요. Render 의 claude-cron-youtube 로그를 확인해 주세요.");
}

const client = createYoutubeClient(process.env.YOUTUBE_API_KEY);

async function refreshAll() {
  const { rows } = await db.query(
    `select r.id, r.external_id, r.title, r.view_count, r.uploader_name, h.slug
       from heap_reels r join heap_rooms h on h.id = r.room_id
      where r.platform = 'youtube'`,
  );
  const ids = [...new Set(rows.map((r) => r.external_id))];
  const live = new Map((await fetchYoutubeVideos(client, ids)).map((v) => [v.externalId, v]));

  const dead = rows.filter((r) => !live.has(r.external_id));
  const changed = rows.filter((r) => {
    const v = live.get(r.external_id);
    return v && (v.title !== r.title || v.viewCount !== (r.view_count === null ? null : Number(r.view_count)) || (v.channelTitle && v.channelTitle !== r.uploader_name));
  });
  log(`새로 고침: 영상 ${rows.length}줄, 바뀜 ${changed.length}, 둘 수 없음 ${dead.length}`);

  const deadByRoom = countBy(dead, (r) => r.slug);
  const guardLimit = Math.max(DELETE_GUARD.minRows, Math.floor(rows.length * DELETE_GUARD.maxShare));
  const deleteBlocked = dead.length > guardLimit;
  if (deleteBlocked) {
    alerts.push(`볼 수 없게 된 영상 ${dead.length}개를 지우지 않았어요. 한 번에 지울 수 있는 수(${guardLimit})를 넘어 사람이 확인해야 해요.`);
  }
  if (dead.length) log("둘 수 없는 영상 (방별):", JSON.stringify(deadByRoom));
  if (dryRun) return;

  for (const r of changed) {
    const v = live.get(r.external_id);
    await db.query(
      `update heap_reels set title = $2, view_count = $3, uploader_name = coalesce($4, uploader_name), updated_at = now() where id = $1`,
      [r.id, v.title, v.viewCount, v.channelTitle || null],
    );
  }
  if (dead.length && !deleteBlocked) {
    const res = await db.query(`delete from heap_reels where id = any($1::uuid[])`, [dead.map((r) => r.id)]);
    log(`지움: ${res.rowCount}줄`);
  }
}

async function countDeadPieces() {
  const { rows } = await db.query(
    `select external_id from heap_pieces where platform = 'youtube' and status in ('voting', 'landed')`,
  );
  if (rows.length === 0) return;
  const ids = [...new Set(rows.map((r) => r.external_id))];
  const live = new Set((await fetchYoutubeVideos(client, ids)).map((v) => v.externalId));
  const dead = rows.filter((r) => !live.has(r.external_id)).length;
  log(`팬 조각: 유튜브 ${rows.length}개 중 볼 수 없음 ${dead}개 (고치지 않음)`);
}

async function importNewUploads() {
  const { rows: channels } = await db.query(
    `select c.id, c.creator_id, c.external_id, h.id as room_id, h.slug
       from heap_creator_channels c join heap_rooms h on h.creator_id = c.creator_id
      where c.platform = 'youtube'`,
  );
  for (const ch of channels) {
    // 업로드 목록 주소는 채널 ID의 UC 를 UU 로 바꾼 것이다 (channels.list 1유닛을 아낀다).
    const channel = { externalId: ch.external_id, title: "", url: "", uploadsPlaylistId: `UU${ch.external_id.slice(2)}` };
    let candidates;
    try {
      candidates = await fetchYoutubeUploads(client, channel, UPLOAD_PAGES);
    } catch (error) {
      log(`채널 읽기 실패 (${ch.slug}):`, error instanceof Error ? error.message : "알 수 없음");
      continue;
    }
    const result = await addToRoom(ch, candidates);
    log(`새 영상 ${ch.slug}: 넣음 ${result.added}, 상한으로 못 넣음 ${result.capped} (최근 ${result.cappedRecent})`);
    if (result.cappedRecent > 0) {
      alerts.push(`방 ${ch.slug}: 새로 올라온 영상 ${result.cappedRecent}개를 상한(${TOTAL_MAX}개)이 차서 넣지 못했어요.`);
    }
  }
}

// importReels(repo.ts)와 같은 순서: 방 행을 잠그고, 뺀 영상과 이미 있는 영상을 건너뛰고, 남은 자리만큼 최근 것부터 넣는다.
async function addToRoom(ch, candidates) {
  const conn = await db.connect();
  try {
    await conn.query("begin");
    const room = (await conn.query(`select layout from heap_rooms where id = $1 for update`, [ch.room_id])).rows[0];
    const excluded = new Set(Array.isArray(room?.layout?.excludedReels) ? room.layout.excludedReels : []);
    const existing = (await conn.query(`select platform, external_id from heap_reels where room_id = $1`, [ch.room_id])).rows;
    const have = new Set(existing.map((r) => `${r.platform}:${r.external_id}`));
    const visible = existing.filter((r) => !excluded.has(`${r.platform}:${r.external_id}`)).length;

    const fresh = candidates.filter((c) => !have.has(`youtube:${c.externalId}`) && !excluded.has(`youtube:${c.externalId}`));
    const slots = Math.max(0, TOTAL_MAX - visible);
    const chosen = fresh.slice(0, slots);
    const skipped = fresh.slice(slots);
    const since = Date.now() - ALERT_WINDOW_MS;
    const cappedRecent = skipped.filter((c) => c.publishedAt && c.publishedAt.getTime() >= since).length;

    if (!dryRun) {
      for (const c of chosen) {
        await conn.query(
          `insert into heap_reels (room_id, channel_id, platform, external_id, source_url, title, wide, view_count, published_at, uploader_name)
           values ($1, $2, 'youtube', $3, $4, $5, $6, $7, $8, $9)
           on conflict (room_id, platform, external_id) do nothing`,
          [ch.room_id, ch.id, c.externalId, c.sourceUrl, c.title, c.wide, c.viewCount, c.publishedAt, c.channelTitle || null],
        );
      }
    }
    await conn.query(dryRun ? "rollback" : "commit");
    return { added: chosen.length, capped: skipped.length, cappedRecent };
  } catch (error) {
    await conn.query("rollback").catch(() => {});
    throw error;
  } finally {
    conn.release();
  }
}

function countBy(list, key) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const item of list) out[key(item)] = (out[key(item)] ?? 0) + 1;
  return out;
}

try {
  await refreshAll();
  await countDeadPieces();
  await importNewUploads();
} catch (error) {
  failed = true;
  log("실패:", error instanceof Error ? error.message : "알 수 없음");
  alerts.push("유튜브 하루 점검이 중간에 실패했어요. Render 의 claude-cron-youtube 로그를 확인해 주세요.");
} finally {
  log(`API 사용: ${client.units()}유닛${dryRun ? " (dry-run, DB 쓰기 없음)" : ""}`);
  await db.end();
}

if (alerts.length) {
  if (dryRun || !process.env.ADMIN_MAIL_URL) log("알림 (보내지 않음):", alerts.join(" / "));
  else {
    try {
      await sendAdminMail("유튜브 하루 점검", alerts);
      log(`알림 메일 보냄: ${alerts.length}줄`);
    } catch (error) {
      log("알림 메일 실패:", error instanceof Error ? error.message : "알 수 없음");
    }
  }
}
process.exitCode = failed ? 1 : 0;
