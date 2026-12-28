import { useCallback, useEffect, useRef, useState } from 'react';
import { DIFFICULTY_KO } from '@ssorapa/game-engine';
import { X } from 'lucide-react';
import { useDailyChallenge } from '../hooks/useDailyChallenge';
import { singleplayApi, type StageStatRow } from '../services/api';
import { useAppStore } from '../store/useAppStore';

interface PopoverState {
  stageId: number;
  minTries: number | null;
  nicknames: string[];
  pinned: boolean;
  top: number;
  right: number;
  openUpward: boolean;
}

export function StatsPage() {
  const { date, error, refresh } = useDailyChallenge();
  if (!date) {
    return (
      <div className="app-shell space-y-3">
        <h1 className="app-title">단계별 복원 통계</h1>
        <p role="status">{error ? '오늘의 챌린지 정보를 불러오지 못했어요.' : '오늘의 통계를 불러오는 중이에요.'}</p>
        {error && <button type="button" className="sg-btn" onClick={refresh}>다시 불러오기</button>}
      </div>
    );
  }
  return <DailyStats key={date} date={date} />;
}

function DailyStats({ date }: { date: string }) {
  const { showToast } = useAppStore();
  const [stats, setStats] = useState<StageStatRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [popover, setPopover] = useState<PopoverState | null>(null);

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    singleplayApi
      .fetchStats(date)
      .then((rows) => { if (active) setStats(rows); })
      .catch((err) => { if (active) showToast(err.message, 'danger'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [date, showToast]);

  const cancelCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleHoverClose = useCallback(() => {
    cancelCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setPopover((cur) => (cur && !cur.pinned ? null : cur));
    }, 150);
  }, [cancelCloseTimer]);

  const computePosition = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 200 && rect.top > 200;
    return {
      top: openUpward ? rect.top - 8 : rect.bottom + 8,
      right: Math.max(12, window.innerWidth - rect.right),
      openUpward,
    };
  };

  const openPopover = (row: StageStatRow, el: HTMLElement, pinned: boolean) => {
    cancelCloseTimer();
    const nicknames = row.top_nicknames ?? [];
    if (nicknames.length < 2) return;
    const pos = computePosition(el);
    setPopover({
      stageId: row.stage_id,
      minTries: row.min_best_tries,
      nicknames,
      pinned,
      ...pos,
    });
  };

  // 바깥 클릭, ESC, 리사이즈 시 닫기
  useEffect(() => {
    if (!popover) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (popoverRef.current?.contains(target)) return;
      if (target?.closest('[data-tied-winner-trigger]')) return;
      setPopover(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopover(null);
    };
    const onResize = () => setPopover(null);

    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [popover]);

  useEffect(() => () => cancelCloseTimer(), [cancelCloseTimer]);

  return (
    <div className="app-shell space-y-4">
      <div>
        <h1 className="app-title">
          <span className="sub">쏘라파 글라스</span>
          단계별 복원 통계
        </h1>
        <p className="intro" style={{ marginBottom: 0 }}>
          <time dateTime={date}>{date}</time> 챌린지의 단계별 복원 인원과 평균·최소 행동 횟수, 1등을 확인할 수 있어요.
        </p>
      </div>

      <div className="sg-panel" style={{ padding: 0, overflowX: 'auto' }}>
        {loading ? (
          <div style={{ padding: 28, textAlign: 'center', fontSize: 15, color: 'var(--muted)' }}>
            통계를 불러오는 중...
          </div>
        ) : (
          <table className="w-full text-left" style={{ borderCollapse: 'collapse', fontSize: 14.5 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--line)', color: 'var(--accent)' }}>
                <th style={{ padding: '12px 10px 12px 16px', whiteSpace: 'nowrap' }}>단계</th>
                <th style={{ padding: '12px 8px', whiteSpace: 'nowrap' }}>난이도</th>
                <th style={{ padding: '12px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>완료</th>
                <th style={{ padding: '12px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>평균</th>
                <th style={{ padding: '12px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>최소</th>
                <th style={{ padding: '12px 16px 12px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                  1등
                </th>
              </tr>
            </thead>
            <tbody>
              {stats.map((row) => {
                const winners = row.top_nicknames ?? [];
                const isOpen = popover?.stageId === row.stage_id;

                return (
                  <tr key={row.stage_id} style={{ borderBottom: '1px solid var(--line)' }}>
                    <td style={{ padding: '12px 10px 12px 16px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {row.stage_id}단계
                    </td>
                    <td style={{ padding: '12px 8px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                      {DIFFICULTY_KO[row.difficulty]}
                    </td>
                    <td
                      style={{ padding: '12px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}
                      className="tabular-nums"
                    >
                      {row.clear_count}명
                    </td>
                    <td
                      style={{ padding: '12px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}
                      className="tabular-nums"
                    >
                      {row.avg_best_tries !== null ? `${row.avg_best_tries}회` : '-'}
                    </td>
                    <td
                      style={{
                        padding: '12px 8px',
                        textAlign: 'right',
                        color: 'var(--accent)',
                        fontWeight: 800,
                        whiteSpace: 'nowrap',
                      }}
                      className="tabular-nums"
                    >
                      {row.min_best_tries !== null ? `${row.min_best_tries}회` : '-'}
                    </td>
                    <td
                      style={{
                        padding: '12px 16px 12px 8px',
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {winners.length === 0 ? (
                        <span style={{ color: 'var(--muted)' }}>-</span>
                      ) : winners.length === 1 ? (
                        <span
                          style={{
                            color: 'var(--ink)',
                            fontWeight: 700,
                            display: 'inline-block',
                            maxWidth: 130,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            verticalAlign: 'bottom',
                          }}
                          title={winners[0]}
                        >
                          {winners[0]}
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-tied-winner-trigger={row.stage_id}
                          aria-expanded={isOpen}
                          onPointerEnter={(e) => {
                            if (e.pointerType === 'mouse' && !popover?.pinned) {
                              openPopover(row, e.currentTarget, false);
                            }
                          }}
                          onPointerLeave={(e) => {
                            if (e.pointerType === 'mouse') {
                              scheduleHoverClose();
                            }
                          }}
                          onClick={(e) => {
                            if (isOpen && popover?.pinned) {
                              setPopover(null);
                            } else {
                              openPopover(row, e.currentTarget, true);
                            }
                          }}
                          style={{
                            font: 'inherit',
                            fontSize: 13.5,
                            fontWeight: 700,
                            color: isOpen ? 'var(--accent-ink)' : 'var(--accent)',
                            background: isOpen ? 'var(--accent)' : 'var(--accent-soft)',
                            border: '1px solid var(--accent)',
                            borderRadius: 999,
                            padding: '3px 10px',
                            cursor: 'pointer',
                            touchAction: 'manipulation',
                          }}
                        >
                          공동 1등 ({winners.length})
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* 공동 1등 목록 팝오버 (데스크톱 호버 / 모바일 탭) */}
      {popover && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={`${popover.stageId}단계 공동 1등 목록`}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') cancelCloseTimer();
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') scheduleHoverClose();
          }}
          style={{
            position: 'fixed',
            top: popover.top,
            right: popover.right,
            transform: popover.openUpward ? 'translateY(-100%)' : undefined,
            zIndex: 60,
            minWidth: 210,
            maxWidth: 'min(280px, calc(100vw - 24px))',
            background: 'var(--panel)',
            border: '1px solid var(--accent)',
            borderRadius: 12,
            padding: '12px 14px',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              marginBottom: 10,
              paddingBottom: 8,
              borderBottom: '1px solid var(--line)',
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--accent)' }}>
              🏆 {popover.stageId}단계 공동 1등
              {popover.minTries !== null
                ? ` (${popover.minTries}회 · ${popover.nicknames.length}명)`
                : ''}
            </span>
            {popover.pinned && (
              <button
                type="button"
                onClick={() => setPopover(null)}
                aria-label="닫기"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--muted)',
                  cursor: 'pointer',
                  padding: 2,
                  display: 'inline-flex',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              maxHeight: 210,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            {popover.nicknames.map((nick, idx) => (
              <li
                key={`${nick}-${idx}`}
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: 'var(--ink)',
                  background: 'var(--panel2)',
                  border: '1px solid var(--line)',
                  borderRadius: 8,
                  padding: '6px 10px',
                }}
              >
                {nick}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
