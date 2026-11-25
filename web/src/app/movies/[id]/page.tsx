import { MovieDetail } from "./MovieDetail";

// URL 의 id 를 읽는 라우트라 미리 생성할 수 없다.
export const instant = false;

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MovieDetail id={id} />;
}
