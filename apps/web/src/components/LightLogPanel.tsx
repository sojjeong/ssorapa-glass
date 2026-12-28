import { BEAM_COLOR_KO, type BeamColor } from '@ssorapa/game-engine';
import { BEAM_QUESTION_LABELS } from '../gameCopy';
import { BEAM_FILL } from '../styles/gameColors';

export interface LightLogEntry {
  id: string | number;
  index: number;
  actorName?: string;
  kind: 'beam-exit' | 'beam-bounce' | 'submit';
  portId?: string | null;
  exitId?: string | null;
  beamColor?: BeamColor | null;
  bounces?: number | null;
  absorbed?: boolean;
  isCorrect?: boolean | null;
  remainingAttempts?: number | null;
}

export function LightLogPanel({
  entries,
  title = '빛 단서',
  activeEntryId,
  onHoverEntry,
  onSelectEntry,
}: {
  entries: LightLogEntry[];
  title?: string;
  activeEntryId?: string | number | null;
  onHoverEntry?: (entry: LightLogEntry | null) => void;
  onSelectEntry?: (entry: LightLogEntry) => void;
}) {
  return (
    <section className="log-panel">
      <div className="log-header">
        <h2>{title}</h2>
        <span className="log-badge tabular-nums">{entries.length}건</span>
      </div>

      {entries.length > 0 && (onHoverEntry || onSelectEntry) && (
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 8px' }}>
          빛 단서를 누르거나 마우스를 올리면 창틀에서 빛이 들어간 곳과 나온 곳이 강조돼요.
        </p>
      )}

      <ul className="log-list">
        {entries.length === 0 ? (
          <li className="log-item" style={{ color: 'var(--muted)', textAlign: 'center', padding: '20px 12px' }}>
            아직 빛 단서가 없어요. 창틀 가장자리에 빛을 비추면 여기에 단서가 쌓여요.
          </li>
        ) : (
          [...entries].reverse().map((item) => {
            const isInteractive = item.kind !== 'submit' && Boolean(onHoverEntry || onSelectEntry);
            const isHighlighted = activeEntryId === item.id;

            return (
              <li
                key={item.id}
                className={`log-item${isInteractive ? ' interactive' : ''}${isHighlighted ? ' highlighted' : ''}`}
                onMouseEnter={() => {
                  if (isInteractive) onHoverEntry?.(item);
                }}
                onMouseLeave={() => {
                  if (isInteractive) onHoverEntry?.(null);
                }}
                onClick={() => {
                  if (isInteractive) onSelectEntry?.(item);
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <span
                        className="tabular-nums"
                        style={{ fontSize: 13, fontWeight: 800, color: 'var(--accent)' }}
                      >
                        #{item.index}
                      </span>
                      {item.actorName && (
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>
                          {item.actorName}
                        </span>
                      )}
                      <span className="log-badge">
                        {item.kind === 'submit' ? '설계도 제출' : BEAM_QUESTION_LABELS[item.kind]}
                      </span>
                    </div>

                    {item.kind === 'submit' ? (
                      <div
                        style={{
                          fontWeight: 700,
                          color: item.isCorrect ? 'var(--ok)' : 'var(--danger)',
                        }}
                      >
                        {item.isCorrect
                          ? '🎉 스테인드 글라스 복원 성공!'
                          : `조각 배치가 달라요. 남은 제출 기회 ${item.remainingAttempts ?? 0}회`}
                      </div>
                    ) : item.absorbed ? (
                      <div>
                        <b className="tabular-nums">{item.portId}</b> →{' '}
                        <b style={{ color: 'var(--danger)' }}>✕ 빛 흡수</b> (흑요석)
                      </div>
                    ) : item.kind === 'beam-exit' && item.beamColor ? (
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="font-bold tabular-nums">
                          {item.portId} → {item.exitId}
                        </span>
                        <span className="inline-flex items-center font-bold">
                          <span
                            className="swatch"
                            style={{ background: BEAM_FILL[item.beamColor] }}
                          />
                          {BEAM_COLOR_KO[item.beamColor]}
                        </span>
                      </div>
                    ) : (
                      <div>
                        <b className="tabular-nums">{item.portId}</b>에서 비춘 빛이{' '}
                        <b className="tabular-nums">{item.bounces}번</b> 반사됨
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })
        )}
      </ul>
    </section>
  );
}
