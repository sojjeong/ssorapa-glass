import { corsHeaders, getAdminClient, jsonResponse, requireAuthUser } from '../_shared/supabase.ts';

type FeedbackStatus = 'open' | 'reviewing' | 'resolved' | 'closed';

interface AdminFeedbackPayload {
  action?: unknown;
  id?: unknown;
  status?: unknown;
}

const VALID_STATUSES = new Set<FeedbackStatus>(['open', 'reviewing', 'resolved', 'closed']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const { user, error: authError } = await requireAuthUser(req);
    if (!user) {
      return jsonResponse({ error: authError ?? '로그인이 필요합니다.' }, 401);
    }

    const admin = getAdminClient();
    const { data: profile, error: profileError } = await admin
      .from('ssorapa_profiles')
      .select('is_admin')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error('[admin-feedback] profile lookup error:', profileError);
      return jsonResponse({ error: '권한 정보를 확인하지 못했습니다.' }, 500);
    }
    if (!(profile as { is_admin?: boolean } | null)?.is_admin) {
      return jsonResponse({ error: '관리자 권한이 필요합니다.' }, 403);
    }

    const body = (await req.json()) as AdminFeedbackPayload;
    const action = typeof body.action === 'string' ? body.action.trim() : '';

    if (action === 'list') {
      const { data, error } = await admin
        .from('feedback_reports')
        .select('id, user_id, nickname, category, message, contact_email, context_json, status, created_at, resolved_at')
        .order('created_at', { ascending: false })
        .limit(500);

      if (error) {
        console.error('[admin-feedback] list error:', error);
        return jsonResponse({ error: '피드백 목록을 불러오지 못했습니다.' }, 500);
      }

      return jsonResponse({ reports: data ?? [] });
    }

    if (action === 'update-status') {
      const id = typeof body.id === 'string' ? body.id.trim() : '';
      const status = typeof body.status === 'string' ? body.status.trim() : '';

      if (!UUID_RE.test(id)) {
        return jsonResponse({ error: '유효하지 않은 피드백 ID입니다.' }, 400);
      }
      if (!VALID_STATUSES.has(status as FeedbackStatus)) {
        return jsonResponse({ error: '유효하지 않은 상태 값입니다.' }, 400);
      }

      const isCompleted = status === 'resolved' || status === 'closed';
      const resolvedAt = isCompleted ? new Date().toISOString() : null;

      const { data, error } = await admin
        .from('feedback_reports')
        .update({ status, resolved_at: resolvedAt })
        .eq('id', id)
        .select('id, user_id, nickname, category, message, contact_email, context_json, status, created_at, resolved_at')
        .maybeSingle();

      if (error) {
        console.error('[admin-feedback] update error:', error);
        return jsonResponse({ error: '상태를 변경하지 못했습니다.' }, 500);
      }
      if (!data) {
        return jsonResponse({ error: '해당 피드백을 찾을 수 없습니다.' }, 404);
      }

      return jsonResponse({ ok: true, report: data });
    }

    return jsonResponse({ error: '지원하지 않는 요청입니다.' }, 400);
  } catch (err) {
    console.error('[admin-feedback] unexpected error:', err);
    return jsonResponse({ error: '요청을 처리하는 중 오류가 발생했습니다.' }, 500);
  }
});
