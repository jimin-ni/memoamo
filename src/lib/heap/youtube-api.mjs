// YouTube Data API 호출과 주소 해석. 순수 JavaScript라서 앱(src/lib/heap/import.ts)과
// 스크립트(scripts/heap-import-channels.mjs)가 같이 쓴다. DB 접근은 없다.
// API 키는 요청 헤더로만 보내고, 오류 메시지와 반환값에 싣지 않는다.

const API = "https://www.googleapis.com/youtube/v3";

// 호출마다 쿼터 1유닛으로 센다. (search.list는 쓰지 않는다. channels, playlistItems, videos는 모두 1유닛.)
// 키가 없으면 만들 때 던진다.
/** @param {string | undefined} apiKey */
export function createYoutubeClient(apiKey) {
  if (!apiKey) throw new Error("YOUTUBE_API_KEY가 없습니다. .env.local을 확인하세요.");
  let units = 0;
  return {
    /**
     * @param {string} path  예: "channels"
     * @param {Record<string, string>} params
     * @returns {Promise<any>}
     */
    async get(path, params) {
      units += 1;
      let res;
      try {
        res = await fetch(`${API}/${path}?${new URLSearchParams(params)}`, {
          headers: { "x-goog-api-key": apiKey },
          cache: "no-store",
          signal: AbortSignal.timeout(15_000),
        });
      } catch {
        throw new Error(`YouTube API ${path} 연결 실패`);
      }
      if (!res.ok) {
        let reason = "";
        try {
          reason = (await res.json())?.error?.errors?.[0]?.reason ?? "";
        } catch {}
        throw new Error(`YouTube API ${path} 실패: HTTP ${res.status} ${reason}`.trim());
      }
      return res.json();
    },
    units: () => units,
  };
}

const YOUTUBE_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com"];
const HANDLE = /^@[\p{L}\p{N}._-]{3,30}$/u;
const CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;
const CHANNEL_TAB = /\/(?:videos|shorts|streams|featured|playlists|community|about)$/;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
// 재생목록 ID (PL…, UU…, OL… 등). 모양만 본다. 실제로 있는지는 API가 답한다.
const PLAYLIST_ID = /^[A-Za-z0-9_-]{12,64}$/;

// 퍼센트 인코딩된 핸들을 풀고 모양을 검사한다. 맞지 않으면 null.
/** @param {string} raw */
function cleanHandle(raw) {
  let handle;
  try {
    handle = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return HANDLE.test(handle) ? handle : null;
}

// 크리에이터가 붙여 넣은 채널 주소 또는 @핸들을 해석한다.
// 받는 것: @핸들, youtube.com/@핸들, youtube.com/channel/UC…(24자). 그 밖의 주소(영상, 검색, /c/ 이름, /user/ 이름)는 null이다.
/** @param {unknown} input @returns {{ kind: "handle" | "id", value: string } | null} */
export function parseChannelInput(input) {
  if (typeof input !== "string") return null;
  const raw = input.trim();
  if (raw.length === 0 || raw.length > 200) return null;

  if (raw.startsWith("@")) {
    const handle = cleanHandle(raw);
    return handle ? { kind: "handle", value: handle } : null;
  }

  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username !== "" || url.password !== "" || url.port !== "") return null;
  if (!YOUTUBE_HOSTS.includes(url.hostname)) return null;

  // 채널 화면의 탭 주소(/@이름/videos, /channel/UC…/shorts 등)는 채널 주소로 본다.
  const path = url.pathname.replace(/\/$/, "").replace(CHANNEL_TAB, "");
  const handleMatch = /^\/(@[^/]+)$/.exec(path);
  if (handleMatch) {
    const handle = cleanHandle(handleMatch[1]);
    return handle ? { kind: "handle", value: handle } : null;
  }
  const idMatch = /^\/channel\/([^/]+)$/.exec(path);
  if (idMatch && CHANNEL_ID.test(idMatch[1])) return { kind: "id", value: idMatch[1] };
  return null;
}

// 방 주인이 힙에 영상을 넣으려고 붙여 넣은 유튜브 주소를 해석한다. 영상 하나, 재생목록, 채널(주소나 @핸들) 중 하나다.
// 받는 영상 주소: youtube.com/watch?v=…, youtu.be/…, youtube.com/shorts/…, youtube.com/live/…
// 받는 재생목록 주소: youtube.com/playlist?list=…. watch 주소에 list가 같이 붙어 있으면 영상 하나로 본다 (v가 더 구체적이다).
// 채널은 parseChannelInput과 같은 규칙이다. 그 밖의 주소는 null.
/**
 * @param {unknown} input
 * @returns {{ kind: "video", id: string } | { kind: "playlist", id: string } | { kind: "channel", ref: { kind: "handle" | "id", value: string } } | null}
 */
export function parseYoutubeSource(input) {
  if (typeof input !== "string") return null;
  const raw = input.trim();
  if (raw.length === 0 || raw.length > 2048) return null;
  if (raw.startsWith("@")) {
    const ref = parseChannelInput(raw);
    return ref ? { kind: "channel", ref } : null;
  }

  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username !== "" || url.password !== "" || url.port !== "") return null;
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : url.pathname;

  if (url.hostname === "youtu.be") {
    const id = path.slice(1);
    return VIDEO_ID.test(id) ? { kind: "video", id } : null;
  }
  if (!YOUTUBE_HOSTS.includes(url.hostname)) return null;

  if (path === "/watch") {
    const id = url.searchParams.get("v") ?? "";
    return VIDEO_ID.test(id) ? { kind: "video", id } : null;
  }
  const short = /^\/(?:shorts|live)\/([^/]+)$/.exec(path);
  if (short) return VIDEO_ID.test(short[1]) ? { kind: "video", id: short[1] } : null;
  if (path === "/playlist") {
    const id = url.searchParams.get("list") ?? "";
    return PLAYLIST_ID.test(id) ? { kind: "playlist", id } : null;
  }
  const ref = parseChannelInput(raw);
  return ref ? { kind: "channel", ref } : null;
}

// creator.json의 링크 목록에서 YouTube @핸들만 뽑는다 (스크립트용). 같은 핸들은 한 번만.
/** @param {{ url?: unknown }[] | undefined} links @returns {string[]} */
export function youtubeHandles(links) {
  /** @type {string[]} */
  const handles = [];
  for (const link of links ?? []) {
    if (typeof link.url !== "string") continue;
    const parsed = parseChannelInput(link.url);
    if (parsed?.kind === "handle" && !handles.includes(parsed.value)) handles.push(parsed.value);
  }
  return handles;
}

// ISO 8601 길이("PT1M30S", "PT45S", "P0D")를 초로 바꾼다. 읽지 못하면 null. 라이브·예정 영상은 0이다.
/** @param {unknown} value @returns {number | null} */
export function parseIsoDuration(value) {
  if (typeof value !== "string") return null;
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value);
  if (!match) return null;
  const [, d, h, m, s] = match.map((part) => Number(part ?? 0));
  return d * 86400 + h * 3600 + m * 60 + s;
}

// videos.list(part=player, maxWidth)의 player로 영상이 가로인지 본다. 세로가 가로보다 길 때만 세로다.
// 크기가 없거나 이상하면 가로로 본다 (유튜브 영상의 기본 모양이다).
/** @param {unknown} player @returns {boolean} */
export function isWideEmbed(player) {
  const p = /** @type {{ embedWidth?: unknown, embedHeight?: unknown } | null | undefined} */ (player);
  const w = Number(p?.embedWidth), h = Number(p?.embedHeight);
  if (!(w > 0) || !(h > 0)) return true;
  return h <= w;
}

// ---------- API 읽기 (앱의 import.ts 와 크론 scripts/heap-youtube-daily.mjs 가 같이 쓴다) ----------
// 쿼터: 채널 확인 1유닛 + 재생목록 쪽당 1유닛 + 영상 정보 50개 묶음당 1유닛. search.list는 쓰지 않는다.

/** @typedef {ReturnType<typeof createYoutubeClient>} YoutubeClient */
/** @typedef {{ externalId: string, title: string, url: string, uploadsPlaylistId: string }} YoutubeChannel */
/**
 * @typedef {{
 *   externalId: string, sourceUrl: string, title: string, wide: boolean,
 *   viewCount: number | null, publishedAt: Date | null,
 *   channelExternalId: string, channelTitle: string,
 * }} ImportCandidate
 */

// 제어 문자를 빼고 앞뒤 공백을 다듬어 maxChars(코드포인트)로 자른다.
/** @param {unknown} value @param {number} maxChars @returns {string} */
function cleanText(value, maxChars) {
  if (typeof value !== "string") return "";
  return Array.from(value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ").replace(/\s+/g, " ").trim())
    .slice(0, maxChars)
    .join("");
}

// 채널 확인. 핸들이나 채널 ID로 찾지 못하면 null.
/**
 * @param {YoutubeClient} client
 * @param {{ kind: "handle" | "id", value: string }} ref
 * @returns {Promise<YoutubeChannel | null>}
 */
export async function resolveYoutubeChannel(client, ref) {
  /** @type {Record<string, string>} */
  const params = { part: "snippet,contentDetails" };
  if (ref.kind === "handle") params.forHandle = ref.value;
  else params.id = ref.value;
  const data = await client.get("channels", params);
  const item = data?.items?.[0];
  const id = item?.id;
  const uploads = item?.contentDetails?.relatedPlaylists?.uploads;
  if (typeof id !== "string" || !CHANNEL_ID.test(id) || typeof uploads !== "string") return null;
  return {
    externalId: id,
    title: cleanText(item?.snippet?.title, 100),
    url: `https://www.youtube.com/channel/${id}`,
    uploadsPlaylistId: uploads,
  };
}

// 재생목록(채널의 업로드 목록도 재생목록이다)의 영상 ID를 앞에서부터 maxPages쪽(쪽당 50개)까지 읽는다. 쪽당 1유닛.
// more: 읽지 않은 쪽이 남았으면 true.
/**
 * @param {YoutubeClient} client
 * @param {string} playlistId
 * @param {number} maxPages
 * @returns {Promise<{ ids: string[], more: boolean }>}
 */
export async function fetchPlaylistVideoIds(client, playlistId, maxPages) {
  /** @type {string[]} */
  const ids = [];
  const seen = new Set();
  /** @type {string | undefined} */
  let pageToken;
  for (let page = 0; page < maxPages; page += 1) {
    /** @type {Record<string, string>} */
    const params = { part: "contentDetails", playlistId, maxResults: "50" };
    if (pageToken) params.pageToken = pageToken;
    const data = await client.get("playlistItems", params);
    for (const item of data?.items ?? []) {
      const id = item?.contentDetails?.videoId;
      if (typeof id === "string" && VIDEO_ID.test(id) && !seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
    pageToken = typeof data?.nextPageToken === "string" ? data.nextPageToken : undefined;
    if (!pageToken) break;
  }
  return { ids, more: pageToken !== undefined };
}

// 영상 정보를 50개씩 묶어 조회한다 (묶음당 1유닛). 결과는 ids의 순서를 따른다.
// 빼는 것: 라이브·예정(길이 0), 공개가 아닌 영상, 다른 곳에 퍼가기가 막힌 영상(공식 플레이어로 재생할 수 없다),
// onlyChannel이 있으면 그 채널의 영상이 아닌 것. 크론은 "결과에 없는 영상 = 힙에 둘 수 없는 영상"으로 본다.
/**
 * @param {YoutubeClient} client
 * @param {readonly string[]} ids
 * @param {string} [onlyChannel]
 * @returns {Promise<ImportCandidate[]>}
 */
export async function fetchYoutubeVideos(client, ids, onlyChannel) {
  /** @type {Map<string, ImportCandidate>} */
  const found = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const data = await client.get("videos", {
      part: "snippet,contentDetails,statistics,status,player",
      id: ids.slice(i, i + 50).join(","),
      maxResults: "50",
      // maxWidth를 주면 player.embedWidth/embedHeight가 영상의 실제 가로세로 비율을 따른다 (같은 호출, 추가 쿼터 없음).
      maxWidth: "1000",
    });
    for (const item of data?.items ?? []) {
      const id = item?.id;
      if (typeof id !== "string" || !VIDEO_ID.test(id)) continue;
      const channelId = item?.snippet?.channelId;
      if (typeof channelId !== "string" || !CHANNEL_ID.test(channelId)) continue;
      if (onlyChannel && channelId !== onlyChannel) continue;
      if (item?.status?.privacyStatus !== "public" || item?.status?.embeddable !== true) continue;
      if (item?.snippet?.liveBroadcastContent && item.snippet.liveBroadcastContent !== "none") continue;
      const seconds = parseIsoDuration(item?.contentDetails?.duration);
      if (seconds === null || seconds <= 0) continue;

      // 카드 모양은 영상 길이가 아니라 화면 비율로 정한다. 3분 이하의 가로 영상도 가로 카드다.
      const short = !isWideEmbed(item?.player);
      const views = Number(item?.statistics?.viewCount);
      const published = new Date(item?.snippet?.publishedAt);
      found.set(id, {
        externalId: id,
        sourceUrl: short ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
        title: cleanText(item?.snippet?.title, 300),
        wide: !short,
        viewCount: Number.isSafeInteger(views) && views >= 0 ? views : null,
        publishedAt: Number.isNaN(published.getTime()) ? null : published,
        channelExternalId: channelId,
        channelTitle: cleanText(item?.snippet?.channelTitle, 100),
      });
    }
  }
  return ids.flatMap((id) => found.get(id) ?? []);
}

// 채널 업로드 목록의 최근 영상부터 maxPages쪽까지. 채널 ID가 맞지 않는 영상은 뺀다. 결과는 게시 시각이 최근인 순서다.
/**
 * @param {YoutubeClient} client
 * @param {YoutubeChannel} channel
 * @param {number} maxPages
 * @returns {Promise<ImportCandidate[]>}
 */
export async function fetchYoutubeUploads(client, channel, maxPages) {
  const { ids } = await fetchPlaylistVideoIds(client, channel.uploadsPlaylistId, maxPages);
  const out = await fetchYoutubeVideos(client, ids, channel.externalId);
  return out.sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));
}

// 재생목록의 제목. 없거나 볼 수 없는 재생목록이면 null (1유닛).
/** @param {YoutubeClient} client @param {string} playlistId @returns {Promise<string | null>} */
export async function fetchPlaylistTitle(client, playlistId) {
  const data = await client.get("playlists", { part: "snippet", id: playlistId, maxResults: "1" });
  const item = data?.items?.[0];
  if (item?.id !== playlistId) return null;
  return cleanText(item?.snippet?.title, 100);
}
