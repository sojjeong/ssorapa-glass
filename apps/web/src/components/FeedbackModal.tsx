import { MessageSquarePlus, X } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { feedbackApi } from '../services/api';
import { type FeedbackCategory, useAppStore } from '../store/useAppStore';

const CATEGORIES: { value: FeedbackCategory; label: string; placeholder: string }[] = [
  {
    value: 'bug',
    label: '버그 제보',
    placeholder: '어떤 상황에서 문제가 발생했는지 알려주세요. (예: 3단계에서 빛을 비췄는데 결과가 이상해요)',
  },
  {
    value: 'idea',
    label: '기능 건의',
    placeholder: '추가되었으면 하는 기능이나 개선 아이디어를 편하게 적어주세요.',
  },
  {
    value: 'etc',
    label: '기타 의견',
    placeholder: '쏘라파 글라스에 대한 자유로운 의견을 남겨주세요.',
  },
];

const MAX_MESSAGE_LENGTH = 2000;

function formatRouteLabel(pathname: string): string {
  if (pathname === '/') return '/ (오늘의 챌린지)';
  if (pathname === '/multi') return '/multi (멀티플레이 로비)';
  if (pathname.startsWith('/multi/')) return `${pathname} (멀티플레이 방)`;
  if (pathname === '/stats') return '/stats (통계)';
  if (pathname.startsWith('/s/')) return `${pathname} (공유 스냅샷)`;
  return pathname;
}

export function FeedbackModal() {
  const {
    feedbackModalOpen,
    feedbackPresetCategory,
    setFeedbackModalOpen,
    themeMode,
    profile,
    showToast,
  } = useAppStore();
  const location = useLocation();

  const [category, setCategory] = useState<FeedbackCategory>('bug');
  const [message, setMessage] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (feedbackModalOpen) {
      setCategory(feedbackPresetCategory);
      setError(null);
    }
  }, [feedbackModalOpen, feedbackPresetCategory]);

  useEffect(() => {
    if (!feedbackModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) setFeedbackModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [feedbackModalOpen, submitting, setFeedbackModalOpen]);

  const contextSummary = useMemo(() => {
    if (!feedbackModalOpen) return null;
    const viewport =
      typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : 'unknown';
    return {
      path: `${location.pathname}${location.search}`,
      routeLabel: formatRouteLabel(location.pathname),
      viewport,
      theme: themeMode,
      account: profile ? profile.nickname : '게스트',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    };
  }, [feedbackModalOpen, location.pathname, location.search, themeMode, profile]);

  if (!feedbackModalOpen || !contextSummary) return null;

  const activeMeta = CATEGORIES.find((c) => c.value === category) ?? CATEGORIES[0];

  const handleClose = () => {
    if (submitting) return;
    setFeedbackModalOpen(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 2) {
      setError('내용을 2자 이상 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await feedbackApi.submit({
        category,
        message: trimmed,
        contactEmail: contactEmail.trim() || undefined,
        context: includeContext
          ? {
              path: contextSummary.path,
              viewport: contextSummary.viewport,
              theme: contextSummary.theme,
              userAgent: contextSummary.userAgent,
            }
          : undefined,
      });
      setMessage('');
      setContactEmail('');
      setFeedbackModalOpen(false);
      showToast('소중한 의견 감사합니다. 접수되었어요.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : '전송에 실패했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="sg-feedback-backdrop"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sg-feedback-title"
        className="sg-panel sg-feedback-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sg-sheet-handle" aria-hidden="true">
          <span />
        </div>

        <div className="sg-feedback-header">
          <div>
            <h2 id="sg-feedback-title" className="sg-feedback-title">
              <MessageSquarePlus size={18} aria-hidden="true" />
              <span>버그 제보 · 건의하기</span>
            </h2>
            <p className="sg-feedback-subtitle">진행 중인 게임은 그대로 유지돼요.</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="sg-btn"
            style={{ padding: '6px 10px', minHeight: 36 }}
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="sg-feedback-form">
          <div className="sg-feedback-body">
            <div>
              <span className="sg-feedback-label">유형</span>
              <div className="sg-feedback-cats" role="radiogroup" aria-label="제보 유형">
                {CATEGORIES.map((item) => {
                  const selected = category === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setCategory(item.value)}
                      className={`sg-btn sg-feedback-cat ${selected ? 'primary' : ''}`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="sg-feedback-label-row">
                <label htmlFor="sg-feedback-message" className="sg-feedback-label">
                  내용 <span style={{ color: 'var(--danger)' }}>*</span>
                </label>
                <span className="sg-feedback-count tabular-nums">
                  {message.length} / {MAX_MESSAGE_LENGTH}
                </span>
              </div>
              <textarea
                id="sg-feedback-message"
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (error) setError(null);
                }}
                maxLength={MAX_MESSAGE_LENGTH}
                rows={4}
                required
                placeholder={activeMeta.placeholder}
                className="sg-feedback-input sg-feedback-textarea"
              />
            </div>

            <div>
              <label htmlFor="sg-feedback-email" className="sg-feedback-label">
                회신 이메일 <span style={{ color: 'var(--muted)', fontWeight: 500 }}>(선택)</span>
              </label>
              <input
                id="sg-feedback-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                maxLength={120}
                placeholder="답변이 필요할 때만 입력해 주세요"
                className="sg-feedback-input"
              />
            </div>

            <div className="sg-feedback-context">
              <label className="sg-feedback-context-toggle">
                <span>현재 화면 정보 자동 첨부</span>
                <input
                  type="checkbox"
                  checked={includeContext}
                  onChange={(e) => setIncludeContext(e.target.checked)}
                />
              </label>
              <div
                className="sg-feedback-context-meta tabular-nums"
                style={{ opacity: includeContext ? 1 : 0.45 }}
              >
                경로: {contextSummary.routeLabel} · 화면: {contextSummary.viewport} · 테마:{' '}
                {contextSummary.theme} · 계정: {contextSummary.account}
              </div>
            </div>

            {error && (
              <p className="sg-feedback-error" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="sg-feedback-actions">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="sg-btn"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting || message.trim().length < 2}
              className="sg-btn primary"
            >
              {submitting ? '전송 중...' : '제보 보내기'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
