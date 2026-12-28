import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { corsHeaders, getAdminClient, jsonResponse } from '../_shared/supabase.ts';

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const loginId = String(body.loginId ?? '').trim();
    const nickname = String(body.nickname ?? '').trim();
    const newPassword = String(body.newPassword ?? '');

    if (!/^[a-zA-Z0-9_]{4,20}$/.test(loginId) || nickname.length < 2 || nickname.length > 16) {
      return jsonResponse({ error: '아이디 또는 닉네임이 일치하지 않습니다.' }, 400);
    }
    if (newPassword.length < 6 || newPassword.length > 72) {
      return jsonResponse({ error: '새 비밀번호는 6자 이상 입력해 주세요.' }, 400);
    }

    const admin = getAdminClient();
    const lowerLoginId = loginId.toLowerCase();
    const ipRaw = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
    const ipHash = await sha256Hex(ipRaw);
    const windowStart = new Date(Date.now() - 15 * 60 * 1000).toISOString();

    // 15분 내 5회 이상 실패 시 차단
    const { count: loginFailCount } = await admin
      .from('password_reset_logs')
      .select('id', { count: 'exact', head: true })
      .eq('login_id', lowerLoginId)
      .eq('succeeded', false)
      .gte('created_at', windowStart);

    const { count: ipFailCount } = await admin
      .from('password_reset_logs')
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash)
      .eq('succeeded', false)
      .gte('created_at', windowStart);

    if ((loginFailCount ?? 0) >= 5 || (ipFailCount ?? 0) >= 10) {
      return jsonResponse(
        { error: '시도 횟수가 너무 많습니다. 15분 후 다시 시도해 주세요.' },
        429,
      );
    }

    const { data: profiles } = await admin
      .from('ssorapa_profiles')
      .select('id, login_id, nickname')
      .ilike('login_id', lowerLoginId)
      .limit(1);

    const matched = profiles?.[0];
    if (!matched || matched.nickname.trim() !== nickname) {
      await admin.from('password_reset_logs').insert({
        login_id: lowerLoginId,
        user_id: matched?.id ?? null,
        ip_hash: ipHash,
        succeeded: false,
      });
      return jsonResponse({ error: '아이디 또는 닉네임이 일치하지 않습니다.' }, 400);
    }

    const { error: updateErr } = await admin.auth.admin.updateUserById(matched.id, {
      password: newPassword,
    });
    if (updateErr) {
      return jsonResponse({ error: '비밀번호를 재설정하지 못했습니다.' }, 500);
    }

    await admin.from('password_reset_logs').insert({
      login_id: lowerLoginId,
      user_id: matched.id,
      ip_hash: ipHash,
      succeeded: true,
    });

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
