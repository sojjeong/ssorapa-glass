import { useEffect, useState } from 'react';
import { DIFFICULTY_KO } from '@ssorapa/game-engine';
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
      <div className="app-shell text-center" style={{ paddingTop: 40, color: 'var(--muted)' }}>
        공유 기록을 불러오는 중...
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="app-shell text-center space-y-3" style={{ paddingTop: 40 }}>
        <p style={{ color: 'var(--muted)', fontSize: 14 }}>
          공유된 복원 기록을 찾을 수 없어요.
        </p>
        <Link to="/" className="sg-btn gold inline-block" style={{ textDecoration: 'none' }}>
          쏘라파 글라스 도전하기
        </Link>
      </div>
    );
  }

  return (
    <div className="app-shell space-y-4">
      <div className="sg-panel space-y-3">
        <div className="text-center">
          <span style={{ fontSize: 12, color: 'var(--gold)', letterSpacing: 2 }}>
            SSORAPA GLASS
          </span>
          <h1 style={{ margin: '4px 0', fontSize: 20, fontWeight: 700 }}>
            🔮 {snapshot.nickname}님의 복원 기록
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--accent)', fontWeight: 700 }}>
            {snapshot.solved_count} / 10 완료
          </p>
        </div>

        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} className="space-y-1.5">
          {(snapshot.summary?.stages ?? []).map((s) => (
            <li
              key={s.stage}
              className="flex items-center justify-between"
              style={{
                background: 'var(--panel2)',
                border: '1px solid var(--line)',
                borderRadius: 10,
                padding: '9px 12px',
                fontSize: 13,
              }}
            >
              <span>
                <b>{s.stage}단계</b>{' '}
                <span style={{ color: 'var(--muted)' }}>({DIFFICULTY_KO[s.difficulty]})</span>
              </span>
              {s.status === 'solved' ? (
                <span style={{ color: 'var(--ok)', fontWeight: 700 }}>
                  ✓ {s.tries}트라이 성공
                </span>
              ) : s.status === 'failed' ? (
                <span style={{ color: 'var(--danger)', fontWeight: 700 }}>
                  ✗ {s.tries}트라이 실패
                </span>
              ) : (
                <span style={{ color: 'var(--muted)' }}>도전 전</span>
              )}
            </li>
          ))}
        </ul>

        <Link
          to="/"
          className="submit block text-center"
          style={{ textDecoration: 'none' }}
        >
          👉 나도 도전하기
        </Link>
      </div>
    </div>
  );
}
