import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://phkebpzrofljgqdtvefn.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY || 'missing-key', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export class EdgeFunctionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function invokeEdgeFunction<T>(
  functionName: string,
  payload: Record<string, unknown>,
  requireAuth = true,
): Promise<T> {
  if (!SUPABASE_KEY) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY가 설정되지 않았습니다.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: SUPABASE_KEY,
  };

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (requireAuth && !accessToken) {
    throw new Error('로그인이 필요합니다.');
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${SUPABASE_URL}/functions/v1/${functionName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new EdgeFunctionError(
      (data as { error?: string }).error || `요청 처리에 실패했습니다. (${res.status})`,
      res.status,
    );
  }
  return data as T;
}
