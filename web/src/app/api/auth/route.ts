import { createSupabaseServerClient } from "@/server/shared/supabase";
import { Policy } from "@/server/shared/policy";

// 가입·로그인·로그아웃을 한 핸들러에서 action으로 구분한다 (FR11·13).
// 화면이 Supabase를 직접 호출하지 않도록, 인증도 /api 를 거치게 한다.

type Action = "signup" | "login" | "logout";

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  const action = body.action as Action | undefined;
  const supabase = await createSupabaseServerClient();

  if (action === "logout") {
    await supabase.auth.signOut();
    return Response.json({ ok: true });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (email.length === 0 || password.length === 0) {
    return Response.json({ error: "이메일과 비밀번호를 입력해 주세요." }, { status: 400 });
  }

  if (action === "signup") {
    const nickname = typeof body.nickname === "string" ? body.nickname.trim() : "";
    if (
      nickname.length < Policy.nicknameMinLength ||
      nickname.length > Policy.nicknameMaxLength
    ) {
      return Response.json(
        { error: `닉네임은 ${Policy.nicknameMaxLength}자 이내로 입력해 주세요.` },
        { status: 400 },
      );
    }

    // nickname은 members 행을 만드는 DB 트리거가 읽는다 (0001_init.sql).
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { nickname } },
    });
    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({ ok: true });
  }

  if (action === "login") {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return Response.json({ error: "이메일 또는 비밀번호가 올바르지 않습니다." }, { status: 401 });
    }

    // FR15 — 탈퇴한 계정은 다시 들어올 수 없다.
    // Supabase Auth 의 계정은 남아 있어 비밀번호 인증 자체는 통과하므로, 여기서 막는다.
    const { data: member } = await supabase
      .from("members")
      .select("account_status")
      .eq("id", data.user.id)
      .maybeSingle();

    if ((member as { account_status: string } | null)?.account_status === "withdrawn") {
      await supabase.auth.signOut();
      return Response.json({ error: "탈퇴한 계정입니다." }, { status: 403 });
    }

    return Response.json({ ok: true });
  }

  return Response.json({ error: "알 수 없는 요청입니다." }, { status: 400 });
}
