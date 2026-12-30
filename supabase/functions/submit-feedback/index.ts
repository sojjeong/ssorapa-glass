import { corsHeaders, getAdminClient, jsonResponse } from '../_shared/supabase.ts';

type FeedbackCategory = 'bug' | 'idea' | 'etc';

interface SubmitFeedbackPayload {
  category?: unknown;
  message?: unknown;
  contactEmail?: unknown;
  context?: unknown;
}

const VALID_CATEGORIES = new Set<FeedbackCategory>(['bug', 'idea', 'etc']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeContext(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  try {
    const serialized = JSON.stringify(raw);
    if (serialized.length > 4000) return { truncated: true };
    return JSON.parse(serialized) as Record<string, unknown>;
  } catch {
    return {};
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const body = (await req.json()) as SubmitFeedbackPayload;

    const category = typeof body.category === 'string' ? body.category.trim() : '';
    if (!VALID_CATEGORIES.has(category as FeedbackCategory)) {
      return jsonResponse({ error: '유효한 제보 유형을 선택해 주세요.' }, 400);
    }

    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (message.length < 2) {
      return jsonResponse({ error: '내용을 2자 이상 입력해 주세요.' }, 400);
    }
    if (message.length > 2000) {
      return jsonResponse({ error: '내용은 2,000자 이내로 입력해 주세요.' }, 400);
    }

    const rawContact = typeof body.contactEmail === 'string' ? body.contactEmail.trim() : '';
    if (rawContact && (rawContact.length > 120 || !EMAIL_RE.test(rawContact))) {
      return jsonResponse({ error: '올바른 이메일 형식을 입력해 주세요.' }, 400);
    }

    const contextJson = sanitizeContext(body.context);
    const admin = getAdminClient();

    // Optional authentication: attach user_id & nickname if logged in
    let userId: string | null = null;
    let nickname: string | null = null;
    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (token) {
      const { data: userData } = await admin.auth.getUser(token);
      if (userData?.user) {
        userId = userData.user.id;
        const { data: profileData } = await admin
          .from('ssorapa_profiles')
          .select('nickname')
          .eq('id', userId)
          .maybeSingle();
        nickname = (profileData as { nickname?: string } | null)?.nickname ?? null;
      }
    }

    const { data, error } = await admin
      .from('feedback_reports')
      .insert({
        user_id: userId,
        nickname,
        category,
        message,
        contact_email: rawContact || null,
        context_json: contextJson,
      })
      .select('id')
      .single();

    if (error) {
      console.error('[submit-feedback] insert error:', error);
      return jsonResponse({ error: '제보 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.' }, 500);
    }

    return jsonResponse({ ok: true, id: data.id }, 201);
  } catch (err) {
    console.error('[submit-feedback] unexpected error:', err);
    return jsonResponse({ error: '요청을 처리하는 중 오류가 발생했습니다.' }, 500);
  }
});
