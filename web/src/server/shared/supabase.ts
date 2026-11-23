import { createServerClient } from "@supabase/ssr";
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

/** 로그인한 회원의 id. 로그인하지 않았으면 null. */
export async function getCurrentMemberId(): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}
