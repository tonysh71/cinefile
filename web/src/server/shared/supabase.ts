import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

function readEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`환경 변수 ${name} 가 비어 있습니다. web/.env.local 을 확인하세요.`);
  }
  return value;
}

/**
 * 로그인한 사용자의 세션으로 동작하는 Supabase 클라이언트.
 * 이 클라이언트의 요청은 RLS 정책을 그대로 거치므로, 서버 코드가 권한 검사를 중복하지 않는다.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(
    readEnv("NEXT_PUBLIC_SUPABASE_URL"),
    readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          // Server Component 렌더 중에는 쿠키를 쓸 수 없다. 그 경우 세션 갱신은 proxy.ts가 맡는다.
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // 무시
          }
        },
      },
    },
  );
}

/**
 * secret 키로 도는 클라이언트. RLS 를 지나친다.
 *
 * **Cron(FR56·66) 처럼 로그인 세션이 없는 경로에서만 쓴다.** 사용자의 요청을 처리하는
 * 경로에서는 절대 쓰지 않는다 — 권한 검사가 통째로 사라진다.
 * 세션을 읽지 않으므로 쿠키도 보지 않고, 토큰을 저장하지도 않는다.
 */
export function createSupabaseServiceClient() {
  return createClient(readEnv("NEXT_PUBLIC_SUPABASE_URL"), readEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * FR16 — 지금 로그인한 사람이 관리자인가.
 *
 * 판정은 DB 의 is_admin() 이 한다 (0016). 여기서 members.role 을 직접 읽지 않는 이유는,
 * 같은 판정을 두 군데서 따로 구현하면 어긋나기 때문이다. RLS 정책도 같은 함수를 본다.
 */
export async function isCurrentMemberAdmin(): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("is_admin");
  if (error) return false;
  return data === true;
}

/** 로그인한 회원의 id. 로그인하지 않았으면 null. */
export async function getCurrentMemberId(): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}
