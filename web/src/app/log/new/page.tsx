import { NewRecord } from "./NewRecord";

// 검색 문자열(?movieId=)을 읽는 라우트라 미리 생성할 수 없다.
export const instant = false;

export default async function NewRecordPage({
  searchParams,
}: {
  searchParams: Promise<{ movieId?: string }>;
}) {
  const { movieId } = await searchParams;
  return <NewRecord presetMovieId={movieId ?? null} />;
}
