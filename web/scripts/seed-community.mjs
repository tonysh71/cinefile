// 커뮤니티 확인용 시드 — 임의 회원과 공개 리뷰를 만든다.
//
// SQL 로 auth.users 를 직접 건드리지 않고 실제 가입·로그인 API 를 거친다.
// 그래야 members 행 생성 트리거, RLS, 검증이 모두 실제 경로로 동작한다.
//
//   node scripts/seed-community.mjs            # 기본 http://localhost:3000
//   node scripts/seed-community.mjs <baseUrl>
//
// 개발용이며 운영 데이터에는 쓰지 않는다.

const BASE = process.argv[2] ?? "http://localhost:3000";
const PASSWORD = "seeduser1234";

const MEMBERS = [
  {
    nickname: "심야상영",
    email: "cinefile.seed.night@gmail.com",
    reviews: [
      { query: "기생충", rating: 5, body: "계단을 오르내리는 것만으로 계급이 보인다. 다시 봐도 설계가 촘촘하다.", spoiler: false },
      { query: "올드보이", rating: 4.5, body: "복도 장면은 여전히 숨이 막힌다.", spoiler: false },
    ],
  },
  {
    nickname: "주말극장",
    email: "cinefile.seed.weekend@gmail.com",
    reviews: [
      { query: "듄", rating: 4, body: "사막의 소리가 극장을 가득 채운다. IMAX 로 본 보람이 있었다.", spoiler: false },
      { query: "기생충", rating: 4, body: "후반부 지하실이 드러나는 순간 영화가 완전히 달라진다.", spoiler: true },
    ],
  },
  {
    nickname: "독립영화관",
    email: "cinefile.seed.indie@gmail.com",
    reviews: [
      { query: "버닝", rating: 4.5, body: "비닐하우스 이야기를 듣고 나면 모든 장면이 다르게 보인다.", spoiler: false },
      { query: "올드보이", rating: 3.5, body: "지금 보면 과한 면도 있지만 그 과함이 이 영화다.", spoiler: false },
    ],
  },
];

async function call(path, options = {}, cookie = "") {
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { cookie } : {}),
      ...(options.headers ?? {}),
    },
  });
  const setCookie = response.headers.getSetCookie?.() ?? [];
  const jar = setCookie.map((entry) => entry.split(";")[0]).join("; ");
  const body = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, body, jar };
}

async function findMovie(query) {
  const { body } = await call(`/api/movies?q=${encodeURIComponent(query)}`);
  return body?.movies?.[0] ?? null;
}

let created = 0;
let skipped = 0;

for (const member of MEMBERS) {
  const signup = await call("/api/auth", {
    method: "POST",
    body: JSON.stringify({
      action: "signup",
      email: member.email,
      password: PASSWORD,
      nickname: member.nickname,
    }),
  });

  if (!signup.ok && !String(signup.body?.error ?? "").includes("already")) {
    console.log(`  ${member.nickname}: 가입 응답 — ${signup.body?.error ?? signup.status}`);
  }

  const login = await call("/api/auth", {
    method: "POST",
    body: JSON.stringify({ action: "login", email: member.email, password: PASSWORD }),
  });

  if (!login.ok) {
    console.log(`  ${member.nickname}: 로그인 실패 — ${login.body?.error}`);
    continue;
  }

  const cookie = login.jar;
  const existing = await call("/api/log", {}, cookie);
  const already = new Set((existing.body?.records ?? []).map((record) => record.movieId));

  for (const review of member.reviews) {
    const movie = await findMovie(review.query);
    if (!movie) {
      console.log(`  ${member.nickname}: '${review.query}' 를 찾지 못함`);
      continue;
    }
    if (already.has(movie.id)) {
      skipped += 1;
      continue;
    }

    const result = await call(
      "/api/log",
      {
        method: "POST",
        body: JSON.stringify({
          movieId: movie.id,
          rating: review.rating,
          watchedOn: "2026-10-15",
          channel: { kind: "theater", theaterId: null, format: null },
          review: { body: review.body, containsSpoiler: review.spoiler, visibility: "public" },
        }),
      },
      cookie,
    );

    if (result.ok) created += 1;
    else console.log(`  ${member.nickname}: 기록 실패 — ${result.body?.error}`);
  }
}

console.log(`완료: 공개 리뷰 ${created}건 생성, ${skipped}건 건너뜀(이미 있음)`);
