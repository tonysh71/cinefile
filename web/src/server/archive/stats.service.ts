import { Policy } from "@/server/shared/policy";
import { SCREENING_FORMAT_LABELS, type ViewingStats } from "@/shared/domain";
import type { StatsRepository, StatsRow } from "./stats.repository";

function countBy(values: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

function toShare(counts: Map<string, number>, total: number) {
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count, ratio: total > 0 ? count / total : 0 }))
    .sort((a, b) => b.count - a.count);
}

function formatLabel(row: StatsRow): string {
  // 포맷은 선택 입력이라 비워 둘 수 있다. 빼 버리면 비율 합이 100%가 되지 않으므로
  // "미입력"도 하나의 항목으로 센다.
  return row.screeningFormat ? SCREENING_FORMAT_LABELS[row.screeningFormat] : "미입력";
}

export function createStatsService(repository: StatsRepository) {
  return {
    /** FR39 — 연도별 관람 편수, 자주 간 극장 상위 5곳, 상영 포맷별 비율, 장르별 비율 */
    async forYear(memberId: string, year: number): Promise<ViewingStats> {
      const rows = await repository.rowsForYear(memberId, year);
      const total = rows.length;

      const theaterCounts = countBy(
        rows.map((row) => row.theaterName).filter((name): name is string => Boolean(name)),
      );

      // 한 영화에 장르가 여럿이라 기록 수가 아니라 "장르가 등장한 횟수"를 분모로 쓴다.
      // 그래야 비율 합이 100%가 된다.
      const genreOccurrences = rows.flatMap((row) => row.genres);
      const genreCounts = countBy(genreOccurrences);

      return {
        year,
        total,
        topTheaters: toShare(theaterCounts, total).slice(0, Policy.frequentTheaterCount),
        formats: toShare(countBy(rows.map(formatLabel)), total),
        genres: toShare(genreCounts, genreOccurrences.length),
      };
    },
  };
}
