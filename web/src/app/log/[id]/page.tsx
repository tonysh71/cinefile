import { RecordDetail } from "./RecordDetail";

// URL 의 id 를 읽는 라우트라 미리 생성할 수 없다.
export const instant = false;

// 동적 라우트의 id 를 서버에서 읽어 넘긴다.
// 클라이언트에서 useParams() 를 쓰면 Next 16 이 프리렌더 중 URL 데이터 접근이라며 막는다.
export default async function RecordDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RecordDetail id={id} />;
}
