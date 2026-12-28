import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { corsHeaders, getAdminClient, jsonResponse } from '../_shared/supabase.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const loginId = String(body.loginId ?? '').trim();
    const password = String(body.password ?? '');
    const nickname = String(body.nickname ?? '').trim();

    if (!/^[a-zA-Z0-9_]{4,20}$/.test(loginId)) {
      return jsonResponse({ error: '아이디는 영문, 숫자, 밑줄(_) 4~20자로 입력해 주세요.' }, 400);
    }
    if (nickname.length < 2 || nickname.length > 16) {
      return jsonResponse({ error: '닉네임은 2~16자로 입력해 주세요.' }, 400);
    }
    if (password.length < 6 || password.length > 72) {
      return jsonResponse({ error: '비밀번호는 6자 이상 입력해 주세요.' }, 400);
    }

    const admin = getAdminClient();
    const { data: available } = await admin.rpc('check_login_id_available', {
      p_login_id: loginId,
    });
    if (available === false) {
      return jsonResponse({ error: '이미 사용 중인 아이디입니다.' }, 409);
    }

    const email = `${loginId.toLowerCase()}@id.ssorapa.app`;
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { app: 'ssorapa', login_id: loginId, nickname },
    });

    if (createErr || !created.user) {
      const msg = createErr?.message?.includes('already')
        ? '이미 사용 중인 아이디입니다.'
        : '회원가입 처리 중 오류가 발생했습니다.';
      return jsonResponse({ error: msg }, 400);
    }

    // 트리거 보완 및 1단계 초기 진행 상태 생성
    await admin.from('ssorapa_profiles').upsert(
      { id: created.user.id, login_id: loginId, nickname, current_stage: 1 },
      { onConflict: 'id' },
    );
    await admin.from('stage_progress').upsert(
      { user_id: created.user.id, stage_id: 1, status: 'playing' },
      { onConflict: 'user_id,stage_id' },
    );

    return jsonResponse({
      ok: true,
      user: { id: created.user.id, nickname },
    });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
