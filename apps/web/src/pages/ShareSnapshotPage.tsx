import { useEffect, useState } from 'react';
import { DIFFICULTY_KO } from '@ssorapa/game-engine';
import { Check, Compass, XCircle } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { shareApi, type ShareSnapshotRow } from '../services/api';

export function ShareSnapshotPage() {
  const { shortCode = '' } = useParams();
  const [snapshot, setSnapshot] = useState<ShareSnapshotRow | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    shareApi
      .fetchSnapshot(shortCode)
      .then((row) => setSnapshot(row))
      .catch(() => setSnapshot(null))
      .finally(() => setLoading(false));
  }, [shortCode]);

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        공유 기록을 불러오는 중...
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 text-center space-y-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          공유된 복원 기록을 찾을 수 없습니다.
        </p>
        <Link to="/" className="btn-primary inline-block px-5 py-2.5 rounded-xl text-sm font-bold">
          쏘라파 글라스 시작하기
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-3 sm:px-5 py-6 space-y-4">
      <div className="surface-card p-5 space-y-4">
        <div className="text-center space-y-1">
          <div className="text-xs tracking-[0.14em] uppercase" style={{ color: 'var(--accent-gold)' }}>
            SSORAPA GLASS
          </div>
          <h1 className="font-display text-xl font-bold">
            {snapshot.nickname}님의 복원 기록
          </h1>
          <p className="text-sm font-semibold tabular-nums" style={{ color: 'var(--accent-primary)' }}>
            {snapshot.solved_count} / 10 단계 완료
          </p>
        </div>

        <ul className="space-y-1.5">
          {(snapshot.summary?.stages ?? []).map((s) => (
            <li
              key={s.stage}
              className="flex items-center justify-between px-3 py-2 rounded-lg text-xs sm:text-sm"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <span className="font-semibold">
                {s.stage}단계 ({DIFFICULTY_KO[s.difficulty]})
              </span>
              {s.status === 'solved' ? (
                <span className="inline-flex items-center gap-1 font-bold tabular-nums" style={{ color: 'var(--status-success)' }}>
                  <Check className="w-3.5 h-3.5" /> {s.tries}트라이 성공
                </span>
              ) : s.status === 'failed' ? (
                <span className="inline-flex items-center gap-1 font-bold tabular-nums" style={{ color: 'var(--status-danger)' }}>
                  <XCircle className="w-3.5 h-3.5" /> {s.tries}트라이 실패
                </span>
              ) : (
                <span style={{ color: 'var(--text-muted)' }}>도전 전</span>
              )}
            </li>
          ))}
        </ul>

        <Link
          to="/"
          className="btn-primary w-full py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
        >
          <Compass className="w-4 h-4" /> 나도 스테인드글라스 복원 도전하기
        </Link>
      </div>
    </div>
  );
}
