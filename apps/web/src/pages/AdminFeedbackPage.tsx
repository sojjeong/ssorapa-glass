import { CheckCircle2, Mail, RefreshCw, RotateCcw, ShieldCheck, UserRound } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  adminFeedbackApi,
  type FeedbackReportRow,
  type FeedbackStatus,
} from '../services/api';
import { useAppStore, type FeedbackCategory } from '../store/useAppStore';

type StatusFilter = 'pending' | 'completed' | 'all';
type CategoryFilter = 'all' | FeedbackCategory;

const CATEGORY_LABEL: Record<FeedbackCategory, string> = {
  bug: '버그 제보',
  idea: '기능 건의',
  etc: '기타',
};

function isCompletedStatus(status: FeedbackStatus): boolean {
  return status === 'resolved' || status === 'closed';
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatContextEntries(ctx: Record<string, unknown>): Array<{ label: string; value: string }> {
  const entries: Array<{ label: string; value: string }> = [];
  if (typeof ctx.path === 'string' && ctx.path) {
    entries.push({ label: '경로', value: ctx.path });
  }
  if (typeof ctx.theme === 'string' && ctx.theme) {
    entries.push({ label: '테마', value: ctx.theme });
  }
  if (typeof ctx.viewport === 'string' && ctx.viewport) {
    entries.push({ label: '화면', value: ctx.viewport });
  }
  if (typeof ctx.userAgent === 'string' && ctx.userAgent) {
    entries.push({ label: '브라우저', value: ctx.userAgent });
  }
  return entries;
}

export function AdminFeedbackPage() {
  const { profile, authLoading, setAuthModalOpen, showToast } = useAppStore();
  const [reports, setReports] = useState<FeedbackReportRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await adminFeedbackApi.list();
      setReports(rows);
    } catch (err) {
      const message = err instanceof Error ? err.message : '피드백을 불러오지 못했어요.';
      setError(message);
      showToast(message, 'danger');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!authLoading && profile?.is_admin) {
      void loadReports();
    }
  }, [authLoading, profile?.is_admin, loadReports]);

  const statusCounts = useMemo(() => {
    let pending = 0;
    let completed = 0;
    for (const r of reports) {
      if (isCompletedStatus(r.status)) completed += 1;
      else pending += 1;
    }
    return { pending, completed, all: reports.length };
  }, [reports]);

  const statusMatched = useMemo(() => {
    if (statusFilter === 'pending') {
      return reports.filter((r) => !isCompletedStatus(r.status));
    }
    if (statusFilter === 'completed') {
      return reports.filter((r) => isCompletedStatus(r.status));
    }
    return reports;
  }, [reports, statusFilter]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: statusMatched.length,
      bug: 0,
      idea: 0,
      etc: 0,
    };
    for (const r of statusMatched) {
      counts[r.category] += 1;
    }
    return counts;
  }, [statusMatched]);

  const filteredReports = useMemo(() => {
    if (categoryFilter === 'all') return statusMatched;
    return statusMatched.filter((r) => r.category === categoryFilter);
  }, [statusMatched, categoryFilter]);

  const handleToggleComplete = async (report: FeedbackReportRow) => {
    if (updatingId) return;
    const nextStatus: FeedbackStatus = isCompletedStatus(report.status) ? 'open' : 'resolved';
    setUpdatingId(report.id);
    try {
      const updated = await adminFeedbackApi.updateStatus(report.id, nextStatus);
      setReports((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      showToast(
        nextStatus === 'resolved' ? '완료 처리했어요.' : '미완료 상태로 되돌렸어요.',
        'success',
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : '상태를 변경하지 못했어요.';
      showToast(message, 'danger');
    } finally {
      setUpdatingId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="app-shell">
        <div className="sg-panel sg-admin-empty">권한을 확인하는 중...</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="app-shell space-y-4">
        <h1 className="app-title">
          <span className="sub">관리자</span>
          버그 제보 · 건의 관리
        </h1>
        <div className="sg-panel sg-admin-empty">
          <p>관리자 계정으로 로그인해야 피드백을 확인할 수 있어요.</p>
          <button type="button" className="sg-btn primary" onClick={() => setAuthModalOpen(true)}>
            로그인하기
          </button>
        </div>
      </div>
    );
  }

  if (!profile.is_admin) {
    return (
      <div className="app-shell space-y-4">
        <h1 className="app-title">
          <span className="sub">관리자</span>
          접근 권한 없음
        </h1>
        <div className="sg-panel sg-admin-empty">
          <p>현재 로그인된 계정({profile.login_id})에는 관리자 권한이 없어요.</p>
          <Link to="/" className="sg-btn">
            오늘의 챌린지로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell space-y-4">
      <div className="sg-admin-header">
        <div>
          <h1 className="app-title">
            <span className="sub">
              <ShieldCheck size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />
              관리자 ({profile.login_id})
            </span>
            버그 제보 · 건의 관리
          </h1>
          <p className="intro" style={{ marginBottom: 0 }}>
            접수된 버그 제보와 기능 건의를 확인하고 완료 처리할 수 있어요.
          </p>
        </div>
        <button
          type="button"
          className="sg-btn"
          onClick={() => void loadReports()}
          disabled={loading}
        >
          <RefreshCw size={15} className={loading ? 'sg-spin' : undefined} aria-hidden="true" />
          새로고침
        </button>
      </div>

      <div className="sg-panel sg-admin-toolbar">
        <div className="sg-admin-filter-group" role="tablist" aria-label="처리 상태 필터">
          {(
            [
              { value: 'pending', label: '미완료', count: statusCounts.pending },
              { value: 'completed', label: '완료됨', count: statusCounts.completed },
              { value: 'all', label: '전체', count: statusCounts.all },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                className={`sg-btn sg-admin-tab${active ? ' primary' : ''}`}
                onClick={() => setStatusFilter(tab.value)}
              >
                <span>{tab.label}</span>
                <span className="sg-admin-count tabular-nums">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="sg-admin-filter-group" role="group" aria-label="제보 유형 필터">
          {(
            [
              { value: 'all', label: '전체 유형' },
              { value: 'bug', label: '버그 제보' },
              { value: 'idea', label: '기능 건의' },
              { value: 'etc', label: '기타' },
            ] as const
          ).map((chip) => {
            const active = categoryFilter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                aria-pressed={active}
                className={`sg-btn sg-admin-chip${active ? ' active' : ''}`}
                onClick={() => setCategoryFilter(chip.value)}
              >
                <span>{chip.label}</span>
                <span className="sg-admin-count tabular-nums">{categoryCounts[chip.value]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <div className="sg-panel sg-admin-empty">
          <p>{error}</p>
          <button type="button" className="sg-btn" onClick={() => void loadReports()}>
            다시 시도
          </button>
        </div>
      ) : loading && reports.length === 0 ? (
        <div className="sg-panel sg-admin-empty">피드백 목록을 불러오는 중...</div>
      ) : filteredReports.length === 0 ? (
        <div className="sg-panel sg-admin-empty">
          {statusFilter === 'pending'
            ? '미완료된 피드백이 없어요.'
            : statusFilter === 'completed'
              ? '완료 처리된 피드백이 아직 없어요.'
              : '접수된 피드백이 아직 없어요.'}
        </div>
      ) : (
        <ul className="sg-admin-list">
          {filteredReports.map((report) => {
            const completed = isCompletedStatus(report.status);
            const busy = updatingId === report.id;
            const contextEntries = formatContextEntries(report.context_json ?? {});

            return (
              <li
                key={report.id}
                className={`sg-panel sg-admin-card${completed ? ' is-completed' : ''}`}
              >
                <div className="sg-admin-card-top">
                  <div className="sg-admin-badges">
                    <span className={`sg-admin-badge cat-${report.category}`}>
                      {CATEGORY_LABEL[report.category]}
                    </span>
                    <span className={`sg-admin-badge ${completed ? 'status-done' : 'status-open'}`}>
                      {completed ? '완료됨' : '미완료'}
                    </span>
                  </div>
                  <time className="sg-admin-time tabular-nums" dateTime={report.created_at}>
                    {formatDateTime(report.created_at)}
                  </time>
                </div>

                <p className="sg-admin-message">{report.message}</p>

                <div className="sg-admin-meta">
                  <span className="sg-admin-meta-item">
                    <UserRound size={14} aria-hidden="true" />
                    {report.nickname ? report.nickname : '비회원'}
                  </span>
                  {report.contact_email && (
                    <a
                      href={`mailto:${report.contact_email}`}
                      className="sg-admin-meta-item sg-admin-email"
                    >
                      <Mail size={14} aria-hidden="true" />
                      {report.contact_email}
                    </a>
                  )}
                  {completed && report.resolved_at && (
                    <span className="sg-admin-meta-item tabular-nums">
                      완료: {formatDateTime(report.resolved_at)}
                    </span>
                  )}
                </div>

                {contextEntries.length > 0 && (
                  <details className="sg-admin-context">
                    <summary>환경 정보 보기</summary>
                    <dl className="sg-admin-context-list">
                      {contextEntries.map((entry) => (
                        <div key={entry.label} className="sg-admin-context-row">
                          <dt>{entry.label}</dt>
                          <dd className="tabular-nums">{entry.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}

                <div className="sg-admin-card-actions">
                  <button
                    type="button"
                    disabled={busy}
                    className={`sg-btn ${completed ? '' : 'primary'}`}
                    onClick={() => void handleToggleComplete(report)}
                  >
                    {completed ? (
                      <>
                        <RotateCcw size={15} aria-hidden="true" />
                        {busy ? '처리 중...' : '미완료로 되돌리기'}
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={15} aria-hidden="true" />
                        {busy ? '처리 중...' : '완료 처리'}
                      </>
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
