import { getCurrentMemberId } from "@/server/shared/supabase";
import { buildCommentService } from "@/server/community/build-service";
import { CommentError } from "@/server/community/comment.service";

type Context = { params: Promise<{ id: string }> };

function toResponse(error: unknown, fallback: string) {
  if (error instanceof CommentError) {
    const status = error.code === "NOT_FOUND" || error.code === "REVIEW_NOT_OPEN" ? 404 : 400;
    return Response.json({ error: error.message, code: error.code }, { status });
  }
  console.error(fallback, error);
  return Response.json({ error: fallback }, { status: 500 });
}

/** FR42 — 공개 리뷰의 댓글 목록. 공개 리뷰 조회와 같은 범위라 비회원도 읽을 수 있다. */
export async function GET(_request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const memberId = await getCurrentMemberId();
    const service = await buildCommentService();
    return Response.json({ comments: await service.listForReview(id, memberId) });
  } catch (error) {
    return toResponse(error, "댓글을 불러오지 못했습니다.");
  }
}

/** FR42 — 공개 리뷰에 댓글 남기기. 회원만. */
export async function POST(request: Request, { params }: Context) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  const { body } = (payload ?? {}) as Record<string, unknown>;

  try {
    const { id } = await params;
    const service = await buildCommentService();
    const comment = await service.create(id, memberId, body);
    return Response.json({ comment }, { status: 201 });
  } catch (error) {
    return toResponse(error, "댓글을 남기지 못했습니다.");
  }
}
