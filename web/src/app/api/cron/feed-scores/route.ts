import { connection } from "next/server";
import { createSupabaseServiceClient } from "@/server/shared/supabase";
import { createFeedRepository } from "@/server/recommendation/feed.repository";
import { createFeedService } from "@/server/recommendation/feed.service";

/**
 * FR56 — SystemTimer 가 매일 새벽 4시에 전체 회원의 추천 점수를 다시 계산한다.
 *
 * SystemTimer 의 실체는 Vercel Cron 이다 (vercel.json). 한국 04:00 = UTC 19:00 이라
 * 스케줄은 `0 19 * * *` 이다.
 *
 * 로그인 세션이 없으므로 secret 키로 도는 클라이언트를 쓴다. 그래서 **이 경로는
 * 아무나 부르면 안 된다** — 아래 CRON_SECRET 검사가 그 문지기다.
 */

/** 회원 수에 비례해 오래 걸린다. Vercel 무료 플랜의 상한이 60초다. */
export const maxDuration = 60;

function isFromCron(request: Request): boolean {
  const expected = process.env.CRON_SECRET;

  // 비밀값이 없으면 누구나 부를 수 있게 되므로, 열어 두지 않고 막는다.
  if (!expected) return false;

  // Vercel 은 CRON_SECRET 이 설정돼 있으면 이 헤더를 붙여 호출한다.
  return request.headers.get("authorization") === `Bearer ${expected}`;
}

export async function GET(request: Request) {
  // 이 경로는 매번 실제로 돌아야 한다. 없으면 Next 가 정적으로 판단해(빌드 로그에 `○`)
  // 빌드 시점 응답을 캐시하고, Cron 이 불러도 재계산이 일어나지 않는다.
  // 다른 /api 들은 세션 쿠키를 읽어 저절로 동적이 되지만 이 경로는 세션을 안 읽는다.
  // (cacheComponents 가 켜져 있어 `export const dynamic` 은 쓸 수 없다.)
  await connection();

  if (!isFromCron(request)) {
    // 이 경로가 있다는 것 자체를 알리지 않는다.
    return new Response("Not Found", { status: 404 });
  }

  try {
    const service = createFeedService(
      createFeedRepository(createSupabaseServiceClient(), { privileged: true }),
    );
    const { total, failed } = await service.recalculateAll();

    console.log(`FR56 재계산: 대상 ${total}명, 실패 ${failed.length}명`);

    // 일부가 실패해도 200 으로 돌려준다. Cron 을 실패로 표시해 봐야 다시 돌지 않고,
    // 다음 날 어차피 또 돈다. 몇 명이 실패했는지는 본문과 로그에 남긴다.
    return Response.json({ ok: true, total, failedCount: failed.length });
  } catch (error) {
    console.error("GET /api/cron/feed-scores", error);
    return Response.json({ error: "재계산에 실패했습니다." }, { status: 500 });
  }
}
