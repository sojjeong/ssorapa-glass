import { CircleHelp, LogOut, MessageSquarePlus, Monitor, Moon, Sun, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { authApi } from '../services/api';
import { useAppStore, type ThemeMode } from '../store/useAppStore';

const THEME_META: Record<ThemeMode, { label: string; nextHint: string }> = {
  system: { label: '시스템', nextHint: '테마: 시스템 설정 따름 (누르면 밝게 전환)' },
  light: { label: '밝게', nextHint: '테마: 밝게 (누르면 어둡게 전환)' },
  dark: { label: '어둡게', nextHint: '테마: 어둡게 (누르면 시스템 설정으로 전환)' },
};

const NAV_ITEMS = [
  { to: '/', label: '오늘의 챌린지' },
  { to: '/multi', label: '멀티플레이' },
  { to: '/stats', label: '통계' },
];

export function TopBar() {
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountToggleRef = useRef<HTMLButtonElement>(null);
  const {
    themeMode,
    cycleThemeMode,
    profile,
    setAuth,
    setAuthModalOpen,
    setRulesModalOpen,
    openFeedbackModal,
    showToast,
  } = useAppStore();

  useEffect(() => {
    if (!accountOpen) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer);
  }, [accountOpen]);

  const handleLogout = async () => {
    await authApi.logout();
    setAccountOpen(false);
    setAuth(null, false);
    showToast('로그아웃됐어요.');
  };

  const themeInfo = THEME_META[themeMode];

  return (
    <header className="sg-nav">
      <div className="sg-nav-inner">
        <Link to="/" className="sg-nav-brand">
          <span className="sg-nav-mark" aria-hidden="true">◆</span>
          쏘라파 글라스
        </Link>

        <div className="sg-nav-actions">
          <button
            type="button"
            onClick={() => setRulesModalOpen(true)}
            className="sg-btn sg-nav-control"
            title="빛 단서와 복원 규칙 보기"
            aria-label="규칙"
            aria-haspopup="dialog"
          >
            <CircleHelp size={16} aria-hidden="true" />
            <span className="sg-nav-button-label">규칙</span>
          </button>

          <button
            type="button"
            onClick={() => openFeedbackModal('bug')}
            className="sg-btn sg-nav-control sg-nav-feedback-desktop"
            title="버그 제보 및 기능 건의"
            aria-label="버그 제보 · 건의"
            aria-haspopup="dialog"
          >
            <MessageSquarePlus size={16} aria-hidden="true" />
            <span className="sg-nav-button-label">제보</span>
          </button>

          <button
            type="button"
            onClick={cycleThemeMode}
            className="sg-btn sg-nav-control"
            title={themeInfo.nextHint}
            aria-label={themeInfo.nextHint}
          >
            {themeMode === 'light' ? (
              <Sun size={16} aria-hidden="true" />
            ) : themeMode === 'dark' ? (
              <Moon size={16} aria-hidden="true" />
            ) : (
              <Monitor size={16} aria-hidden="true" />
            )}
            <span className="sg-nav-button-label">{themeInfo.label}</span>
          </button>

          {profile ? (
            <div
              className="sg-nav-account"
              ref={accountRef}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setAccountOpen(false);
              }}
              onKeyDown={(event) => {
                if (accountOpen && event.key === 'Escape') {
                  setAccountOpen(false);
                  accountToggleRef.current?.focus();
                }
              }}
            >
              <button
                type="button"
                className="sg-btn sg-nav-control sg-nav-account-toggle"
                ref={accountToggleRef}
                onClick={() => setAccountOpen((open) => !open)}
                aria-label="계정"
                aria-expanded={accountOpen}
                aria-controls="sg-nav-account-panel"
                title="계정"
              >
                <UserRound size={16} aria-hidden="true" />
                <span className="sg-nav-button-label">계정</span>
              </button>
              <div className="sg-nav-account-panel" id="sg-nav-account-panel">
                <span className="sg-nav-nickname" title={profile.nickname}>
                  {profile.nickname}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    openFeedbackModal('bug');
                  }}
                  className="sg-btn sg-nav-menu-item sg-nav-feedback-mobile"
                  aria-haspopup="dialog"
                >
                  <MessageSquarePlus size={16} aria-hidden="true" />
                  버그 제보 · 건의
                </button>
                <button type="button" onClick={handleLogout} className="sg-btn sg-nav-logout">
                  <LogOut size={16} aria-hidden="true" />
                  로그아웃
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="sg-btn primary sg-nav-control"
              aria-label="로그인"
              title="로그인"
            >
              <UserRound className="sg-nav-account-icon" size={16} aria-hidden="true" />
              <span className="sg-nav-button-label">로그인</span>
            </button>
          )}
        </div>

        <nav
          className={`sg-nav-links${profile?.is_admin ? ' has-admin' : ''}`}
          aria-label="주요 메뉴"
        >
          {NAV_ITEMS.map(({ to, label }) => (
            <NavLink key={to} to={to} className="sg-nav-link">
              {label}
            </NavLink>
          ))}
          {profile?.is_admin && (
            <NavLink to="/admin/feedback" className="sg-nav-link">
              관리자
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}
