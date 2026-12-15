import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

/**
 * 단위 테스트 설정.
 *
 * 테스트 대상은 **요구사항의 수치·규칙을 담은 순수 함수**다 (policy.ts, scoring.ts).
 * 화면·API·DB 는 여기서 다루지 않는다 — 그쪽은 Supabase 와 브라우저가 있어야 하고,
 * 지금은 로컬에서 사람이 눌러 확인한다(작업로그에 기록).
 *
 * coverage 를 전체 소스로 재면 테스트하지 않는 화면·API 때문에 숫자가 의미를 잃는다.
 * 그래서 **측정 범위를 두 파일로 한정**하고, 그 안에서의 비율을 보고한다.
 */
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/server/shared/policy.ts", "src/server/recommendation/scoring.ts"],
      reporter: ["text", "json-summary"],
    },
  },
});
