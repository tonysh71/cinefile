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

/** FR43 — 본인이 쓴 댓글 수정 */
export async function PATCH(request: Request, { params }: Context) {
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
    const comment = await service.update(id, memberId, body);
    return Response.json({ comment });
  } catch (error) {
    return toResponse(error, "댓글을 수정하지 못했습니다.");
  }
}

/** FR43 — 본인이 쓴 댓글 삭제 */
export async function DELETE(_request: Request, { params }: Context) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const service = await buildCommentService();
    await service.remove(id, memberId);
    return Response.json({ ok: true });
  } catch (error) {
    return toResponse(error, "댓글을 삭제하지 못했습니다.");
  }
}
