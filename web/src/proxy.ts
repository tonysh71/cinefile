import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Next.js 16부터 middleware가 proxy로 이름이 바뀌었다.
// 여기서 하는 일은 Supabase 세션 쿠키 갱신 하나뿐이다. 권한 판단은 각 Route Handler가 한다.

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // 이 호출이 만료된 토큰을 갱신하고, 갱신된 쿠키를 위 setAll로 흘려보낸다.
  const { data } = await supabase.auth.getUser();

  // 진입점 분기를 page.tsx가 아니라 여기서 한다.
  // page.tsx에서 세션을 읽어 redirect 하면 Vercel이 그 라우트를 정적으로 캐시해 버려
  // (x-nextjs-prerender: 1) 리다이렉트가 동작하지 않는다. proxy는 캐시 조회보다 먼저 돈다.
  if (request.nextUrl.pathname === "/") {
    const target = new URL(data.user ? "/diary" : "/login", request.url);
    return NextResponse.redirect(target);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
