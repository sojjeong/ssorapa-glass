import { useEffect, useState } from 'react';
import { loginIdSchema, loginSchema, resetPasswordSchema, signupSchema } from '@ssorapa/shared';
import { X } from 'lucide-react';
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

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAuthModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, setAuthModalOpen]);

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
      if (!ok) setError('이미 사용 중인 아이디예요.');
    } catch (e) {
      setError(e instanceof Error ? e.message : '중복 확인에 실패했어요.');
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
        showToast(`${profile.nickname}님, 반가워요!`, 'success');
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
        showToast(`${profile.nickname}님, 가입이 완료됐어요!`, 'success');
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
        showToast('비밀번호가 재설정됐어요. 새 비밀번호로 로그인해 주세요.', 'success');
        setPassword('');
        resetForm('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '요청 처리 중 오류가 발생했어요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'var(--backdrop)' }}
      onClick={() => setAuthModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="로그인 및 가입"
        className="sg-panel w-full max-w-md space-y-4"
        style={{ borderColor: 'var(--accent)', boxShadow: 'var(--shadow-md)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: 'var(--ink)' }}>
              로그인 / 가입
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>
              이메일 없이 아이디·닉네임으로 진행 기록을 저장해요.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="sg-btn"
            style={{ padding: '6px 10px', minHeight: 36 }}
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="tabs">
          {[
            { id: 'login' as const, label: '로그인' },
            { id: 'signup' as const, label: '회원가입' },
            { id: 'reset' as const, label: '비밀번호 재설정' },
          ].map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={tab === id ? 'on' : ''}
              style={{ padding: '9px 4px', fontSize: 14 }}
              onClick={() => resetForm(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}
            >
              아이디 (영문·숫자·밑줄 4~20자, 타인 비공개)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={loginId}
                onChange={(e) => {
                  setLoginId(e.target.value);
                  setIdChecked('idle');
                }}
                placeholder="artisan_01"
                autoComplete="username"
                className="sg-input"
                required
              />
              {tab === 'signup' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckId}
                  className="sg-btn"
                  style={{ flexShrink: 0, fontSize: 13.5, padding: '8px 12px' }}
                >
                  중복 확인
                </button>
              )}
            </div>
            {tab === 'signup' && idChecked === 'available' && (
              <p style={{ fontSize: 13.5, color: 'var(--ok)', fontWeight: 600, margin: '6px 0 0' }}>
                ✓ 사용 가능한 아이디예요.
              </p>
            )}
          </div>

          {(tab === 'signup' || tab === 'reset') && (
            <div>
              <label
                style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}
              >
                닉네임 (2~16자{tab === 'reset' ? ', 가입 시 등록한 닉네임' : ', 게임 내 공개'})
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="대성당 장인"
                className="sg-input"
                required
              />
            </div>
          )}

          <div>
            <label
              style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}
            >
              {tab === 'reset' ? '새 비밀번호 (6자 이상)' : '비밀번호'}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              className="sg-input"
              required
            />
          </div>

          {error && (
            <div className="result lose" style={{ padding: '11px 13px', fontSize: 14 }}>
              {error}
            </div>
          )}

          <button type="submit" disabled={busy} className="submit">
            {busy
              ? '처리 중...'
              : tab === 'login'
                ? '로그인'
                : tab === 'signup'
                  ? '가입하고 시작하기'
                  : '비밀번호 재설정'}
          </button>
        </form>
      </div>
    </div>
  );
}
