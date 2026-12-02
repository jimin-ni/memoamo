import { HEAP_FUNNEL_POLICY } from "@/lib/heap/policy";
import {
  createYoutubeClient,
  fetchPlaylistTitle,
  fetchPlaylistVideoIds,
  fetchYoutubeUploads as fetchUploadsJs,
  fetchYoutubeVideos,
  resolveYoutubeChannel,
} from "./youtube-api.mjs";

// YouTube 채널 가져오기와 영상 고르기의 API 쪽. 네트워크만 쓰고 DB는 건드리지 않는다 (DB는 repo.importReels, repo.addPickedReels가 한다).
// 서버에서만 불러 쓴다. YOUTUBE_API_KEY는 여기서 환경 변수로만 읽고 반환값에도 오류에도 싣지 않는다.
// 읽기 함수 본문은 youtube-api.mjs 에 있다. 크론(scripts/heap-youtube-daily.mjs)이 같은 규칙으로 영상을 거르게 하려는 것이다.

export type YoutubeClient = ReturnType<typeof createYoutubeClient>;

// 키가 없으면 null. 호출하는 쪽이 "가져오기를 쓸 수 없음"으로 돌려준다.
export function getYoutubeClient(): YoutubeClient | null {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return null;
  return createYoutubeClient(key);
}

export type YoutubeChannel = {
  // UC…로 시작하는 채널 ID
  externalId: string;
  title: string;
  url: string;
  uploadsPlaylistId: string;
};

export type ImportCandidate = {
  externalId: string;
  sourceUrl: string;
  title: string;
  wide: boolean;
  viewCount: number | null;
  publishedAt: Date | null;
  // 영상을 올린 채널 ID(UC…)와 이름
  channelExternalId: string;
  channelTitle: string;
};

export { fetchPlaylistTitle, fetchPlaylistVideoIds, fetchYoutubeVideos, resolveYoutubeChannel };

// 채널 업로드 목록의 최근 영상부터 maxPages쪽까지. 결과는 게시 시각이 최근인 순서다.
export function fetchYoutubeUploads(
  client: YoutubeClient,
  channel: YoutubeChannel,
  maxPages: number = HEAP_FUNNEL_POLICY.importMaxPages,
): Promise<ImportCandidate[]> {
  return fetchUploadsJs(client, channel, maxPages);
}
