import { useState } from 'react';
import { loginIdSchema, loginSchema, resetPasswordSchema, signupSchema } from '@ssorapa/shared';
import { CheckCircle2, KeyRound, LogIn, UserPlus, X } from 'lucide-react';
import { authApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';

type AuthTab = 'login' | 'signup' | 'reset';

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, setAuth, showToast } = useAppStore();
  const [tab, setTab] = useState<AuthTab>('login');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [idChecked, setIdChecked] = useState<'idle' | 'available' | 'taken'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!authModalOpen) return null;

  const resetForm = (nextTab: AuthTab) => {
    setTab(nextTab);
    setError(null);
    setIdChecked('idle');
  };

  const handleCheckId = async () => {
    setError(null);
    const parsed = loginIdSchema.safeParse(loginId);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? '아이디 형식을 확인해 주세요.');
      return;
    }
    setBusy(true);
    try {
      const ok = await authApi.checkLoginIdAvailable(parsed.data);
      setIdChecked(ok ? 'available' : 'taken');
      if (!ok) setError('이미 사용 중인 아이디입니다.');
    } catch (e) {
      setError(e instanceof Error ? e.message : '중복 확인에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (tab === 'login') {
        const parsed = loginSchema.safeParse({ loginId, password });
        if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
        const profile = await authApi.login(parsed.data.loginId, parsed.data.password);
        setAuth(profile, false);
        setAuthModalOpen(false);
        showToast(`${profile.nickname}님, 환영합니다!`, 'success');
      } else if (tab === 'signup') {
        const parsed = signupSchema.safeParse({ loginId, password, nickname });
        if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
        const profile = await authApi.signup(
          parsed.data.loginId,
          parsed.data.password,
          parsed.data.nickname,
        );
        setAuth(profile, false);
        setAuthModalOpen(false);
        showToast(`${profile.nickname}님, 가입이 완료되었습니다!`, 'success');
      } else {
        const parsed = resetPasswordSchema.safeParse({
          loginId,
          nickname,
          newPassword: password,
        });
        if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
        await authApi.resetPassword(
          parsed.data.loginId,
          parsed.data.nickname,
          parsed.data.newPassword,
        );
        showToast('패스워드가 재설정되었습니다. 새 패스워드로 로그인해 주세요.', 'success');
        setPassword('');
        resetForm('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '요청 처리 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      onClick={() => setAuthModalOpen(false)}
    >
      <div
        className="surface-card w-full max-w-md p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">복원 장인 계정</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              이메일 없이 아이디·닉네임으로 진행 기록을 저장합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="btn-subtle p-1.5 rounded-lg"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          {[
            { id: 'login' as const, label: '로그인', icon: LogIn },
            { id: 'signup' as const, label: '회원가입', icon: UserPlus },
            { id: 'reset' as const, label: '비번 초기화', icon: KeyRound },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => resetForm(id)}
              className="flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-semibold transition-colors"
              style={{
                backgroundColor: tab === id ? 'var(--bg-surface)' : 'transparent',
                color: tab === id ? 'var(--accent-primary)' : 'var(--text-secondary)',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              아이디 (영문·숫자·밑줄 4~20자, 타인 비공개)
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={loginId}
                onChange={(e) => {
                  setLoginId(e.target.value);
                  setIdChecked('idle');
                }}
                placeholder="artisan_01"
                autoComplete="username"
                className="flex-1 px-3 py-2 rounded-lg text-sm border outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                required
              />
              {tab === 'signup' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckId}
                  className="btn-subtle px-2.5 py-2 rounded-lg text-xs font-semibold shrink-0"
                >
                  중복 확인
                </button>
              )}
            </div>
            {tab === 'signup' && idChecked === 'available' && (
              <p className="text-xs mt-1 flex items-center gap-1" style={{ color: 'var(--status-success)' }}>
                <CheckCircle2 className="w-3.5 h-3.5" /> 사용 가능한 아이디입니다.
              </p>
            )}
          </div>

          {(tab === 'signup' || tab === 'reset') && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                닉네임 (2~16자{tab === 'reset' ? ', 가입 시 등록한 닉네임' : ', 게임 내 공개'})
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="대성당 장인"
                className="w-full px-3 py-2 rounded-lg text-sm border outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              {tab === 'reset' ? '새 패스워드 (6자 이상)' : '패스워드'}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              className="w-full px-3 py-2 rounded-lg text-sm border outline-none"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              required
            />
          </div>

          {error && (
            <div
              className="text-xs p-2.5 rounded-lg font-medium"
              style={{
                backgroundColor: 'var(--status-danger-bg)',
                color: 'var(--status-danger)',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-primary w-full py-2.5 rounded-xl text-sm font-bold disabled:opacity-50"
          >
            {busy
              ? '처리 중...'
              : tab === 'login'
                ? '로그인'
                : tab === 'signup'
                  ? '가입하고 바로 시작'
                  : '패스워드 재설정'}
          </button>
        </form>
      </div>
    </div>
  );
}
