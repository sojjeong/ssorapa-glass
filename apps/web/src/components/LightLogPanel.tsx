import { BEAM_COLOR_HEX, BEAM_COLOR_KO, type BeamColor } from '@ssorapa/game-engine';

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
  title = '기록',
}: {
  entries: LightLogEntry[];
  title?: string;
}) {
  return (
    <section className="log">
      <h2>{title}</h2>
      <ul>
        {entries.length === 0 ? (
          <li className="empty">아직 질문이 없어요.</li>
        ) : (
          [...entries].reverse().map((item) => (
            <li key={item.id}>
              {item.actorName && (
                <span style={{ color: 'var(--gold)', fontWeight: 700, marginRight: 6 }}>
                  [{item.actorName}]
                </span>
              )}

              {item.kind === 'submit' ? (
                <span style={{ color: item.isCorrect ? 'var(--ok)' : 'var(--danger)' }}>
                  {item.isCorrect
                    ? '🎉 복원 설계도 정답!'
                    : `💔 복원 설계도 오답 (남은 기회 ${item.remainingAttempts ?? 0}회)`}
                </span>
              ) : item.absorbed ? (
                <>
                  🔦 [{item.kind === 'beam-exit' ? '위치·색' : '반사 횟수'}]{' '}
                  <b>{item.portId}</b>에서 비춘 빛은 <b>소멸되었습니다.</b>
                </>
              ) : item.kind === 'beam-exit' && item.beamColor ? (
                <>
                  🔦 [위치·색]{' '}
                  <span
                    className="swatch"
                    style={{ background: BEAM_COLOR_HEX[item.beamColor] }}
                  />
                  <b>{item.portId}</b>에서 비추면 <b>{item.exitId}</b>로{' '}
                  <b>{BEAM_COLOR_KO[item.beamColor]}</b> 빛이 나옵니다.
                </>
              ) : (
                <>
                  ↩️ [반사 횟수] <b>{item.portId}</b>에서 비추면 빛이{' '}
                  <b>{item.bounces}번</b> 반사됩니다.
                </>
              )}
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
