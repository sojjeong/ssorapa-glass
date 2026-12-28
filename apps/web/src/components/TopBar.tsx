import { Link, useLocation } from 'react-router-dom';
import { authApi } from '../services/api';
import { useAppStore } from '../store/useAppStore';

export function TopBar() {
  const location = useLocation();
  const { profile, setAuth, setAuthModalOpen, showToast } = useAppStore();

  const handleLogout = async () => {
    await authApi.logout();
    setAuth(null, false);
    showToast('로그아웃됐어요.');
  };

  const navItems = [
    { to: '/', label: '10단계 복원' },
    { to: '/multi', label: '멀티플레이' },
    { to: '/stats', label: '통계' },
  ];

  return (
    <header className="sg-nav">
      <div className="sg-nav-inner">
        <nav className="sg-nav-links" aria-label="메뉴">
          {navItems.map(({ to, label }) => {
            const active =
              to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={`sg-nav-link${active ? ' on' : ''}`}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5">
          {profile ? (
            <>
              <span
                style={{
                  fontSize: 13,
                  color: 'var(--gold)',
                  fontWeight: 600,
                  maxWidth: 110,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {profile.nickname}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="sg-btn"
                style={{ padding: '5px 10px', fontSize: 12 }}
              >
                로그아웃
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="sg-btn gold"
              style={{ padding: '5px 12px', fontSize: 12 }}
            >
              로그인
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
