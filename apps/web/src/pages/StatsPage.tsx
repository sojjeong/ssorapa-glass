import { useEffect, useState } from 'react';
import { DIFFICULTY_KO } from '@ssorapa/game-engine';
import { Trophy } from 'lucide-react';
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
    <div className="max-w-4xl mx-auto px-3 sm:px-5 py-5 space-y-4">
      <div className="flex items-center gap-2">
        <Trophy className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
        <h1 className="font-display text-xl sm:text-2xl font-bold">
          단계별 복원 통계
        </h1>
      </div>

      <div className="surface-card overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            통계를 불러오는 중...
          </div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr
                className="border-b"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <th className="py-3 px-3.5">단계</th>
                <th className="py-3 px-3.5">난이도</th>
                <th className="py-3 px-3.5 text-right">복원 완료</th>
                <th className="py-3 px-3.5 text-right">평균 최소 트라이</th>
                <th className="py-3 px-3.5 text-right">최단 기록</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((row) => (
                <tr
                  key={row.stage_id}
                  className="border-b last:border-b-0"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <td className="py-2.5 px-3.5 font-semibold">
                    {row.stage_id}단계 · {row.title}
                  </td>
                  <td className="py-2.5 px-3.5" style={{ color: 'var(--text-secondary)' }}>
                    {DIFFICULTY_KO[row.difficulty]}
                  </td>
                  <td className="py-2.5 px-3.5 text-right tabular-nums font-semibold">
                    {row.clear_count}명
                  </td>
                  <td className="py-2.5 px-3.5 text-right tabular-nums">
                    {row.avg_best_tries !== null ? `${row.avg_best_tries}회` : '-'}
                  </td>
                  <td
                    className="py-2.5 px-3.5 text-right tabular-nums font-bold"
                    style={{ color: 'var(--accent-gold)' }}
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
