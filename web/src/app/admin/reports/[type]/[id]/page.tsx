import { AdminReportDetail } from "./AdminReportDetail";

// URL 의 대상 종류·id 를 읽는 라우트라 미리 생성할 수 없다.
export const instant = false;

export default async function AdminReportDetailPage({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  const { type, id } = await params;
  return <AdminReportDetail targetType={type} targetId={id} />;
}
