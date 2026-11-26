import { MemberProfileView } from "./MemberProfileView";

// URL 의 id 를 읽는 라우트라 미리 생성할 수 없다.
// 클라이언트 컴포넌트에서 useParams() 를 쓰면 프리렌더가 거부되므로 여기서 읽어 props 로 내린다.
export const instant = false;

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MemberProfileView id={id} />;
}
