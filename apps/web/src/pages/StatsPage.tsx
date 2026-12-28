import { useEffect, useState } from 'react';
import { DIFFICULTY_KO } from '@ssorapa/game-engine';
import { singleplayApi, type StageStatRow } from '../services/api';
import { useAppStore } from '../store/useAppStore';

export function StatsPage() {
  const { showToast } = useAppStore();
  const [stats, setStats] = useState<StageStatRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    singleplayApi
      .fetchStats()
      .then((rows) => setStats(rows))
      .catch((err) => showToast(err.message, 'danger'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div className="app-shell space-y-3">
      <div>
        <h1 className="app-title">
          <span className="sub">SSORAPA GLASS</span>
          단계별 복원 통계
        </h1>
        <p className="intro">각 단계를 완료한 사람 수와 평균·최단 트라이 기록을 확인할 수 있어요.</p>
      </div>

      <div className="sg-panel" style={{ padding: 0, overflowX: 'auto' }}>
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--muted)' }}>
            통계를 불러오는 중...
          </div>
        ) : (
          <table className="w-full text-left" style={{ borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--line)', color: 'var(--gold)' }}>
                <th style={{ padding: '10px 12px' }}>단계</th>
                <th style={{ padding: '10px 8px' }}>난이도</th>
                <th style={{ padding: '10px 8px', textAlign: 'right' }}>완료</th>
                <th style={{ padding: '10px 8px', textAlign: 'right' }}>평균</th>
                <th style={{ padding: '10px 12px', textAlign: 'right' }}>최단</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((row) => (
                <tr key={row.stage_id} style={{ borderBottom: '1px solid var(--line)' }}>
                  <td style={{ padding: '9px 12px', fontWeight: 600 }}>
                    {row.stage_id}단계
                  </td>
                  <td style={{ padding: '9px 8px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                    {DIFFICULTY_KO[row.difficulty]}
                  </td>
                  <td style={{ padding: '9px 8px', textAlign: 'right' }} className="tabular-nums">
                    {row.clear_count}명
                  </td>
                  <td style={{ padding: '9px 8px', textAlign: 'right' }} className="tabular-nums">
                    {row.avg_best_tries !== null ? `${row.avg_best_tries}회` : '-'}
                  </td>
                  <td
                    style={{
                      padding: '9px 12px',
                      textAlign: 'right',
                      color: 'var(--accent)',
                      fontWeight: 700,
                    }}
                    className="tabular-nums"
                  >
                    {row.min_best_tries !== null ? `${row.min_best_tries}회` : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
