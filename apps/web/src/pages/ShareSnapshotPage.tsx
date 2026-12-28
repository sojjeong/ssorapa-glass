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
      <div className="app-shell text-center" style={{ paddingTop: 48, color: 'var(--muted)', fontSize: 15 }}>
        공유된 복원 기록을 불러오는 중...
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="app-shell text-center space-y-4" style={{ paddingTop: 48 }}>
        <p style={{ color: 'var(--muted)', fontSize: 15 }}>
          공유된 복원 기록을 찾을 수 없어요.
        </p>
        <Link to="/" className="sg-btn primary inline-flex" style={{ textDecoration: 'none' }}>
          빛 단서로 창 복원하기
        </Link>
      </div>
    );
  }

  return (
    <div className="app-shell space-y-4">
      <div className="sg-panel space-y-4">
        <div className="text-center space-y-1">
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', letterSpacing: '0.16em' }}>
            쏘라파 글라스
          </span>
          <h1 style={{ margin: 0, fontSize: 23, fontWeight: 800 }}>
            🔮 {snapshot.nickname}님의 복원 기록
          </h1>
          {snapshot.summary?.challengeDate && (
            <p className="hint"><time dateTime={snapshot.summary.challengeDate}>{snapshot.summary.challengeDate}</time> 챌린지</p>
          )}
          <p className="tabular-nums" style={{ margin: 0, fontSize: 16, color: 'var(--accent)', fontWeight: 800 }}>
            {snapshot.solved_count} / 10 완료
          </p>
        </div>

        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} className="space-y-2">
          {(snapshot.summary?.stages ?? []).map((s) => (
            <li
              key={s.stage}
              className="flex items-center justify-between"
              style={{
                background: 'var(--panel2)',
                border: '1px solid var(--line)',
                borderRadius: 10,
                padding: '11px 14px',
                fontSize: 14.5,
              }}
            >
              <span>
                <b>{s.stage}단계</b>{' '}
                <span style={{ color: 'var(--muted)' }}>({DIFFICULTY_KO[s.difficulty]})</span>
              </span>
              {s.status === 'solved' ? (
                <span className="tabular-nums" style={{ color: 'var(--ok)', fontWeight: 700 }}>
                  ✓ 성공 · 행동 {s.tries}회
                </span>
              ) : s.status === 'failed' ? (
                <span className="tabular-nums" style={{ color: 'var(--danger)', fontWeight: 700 }}>
                  ✗ 실패 · 행동 {s.tries}회
                </span>
              ) : (
                <span style={{ color: 'var(--muted)' }}>도전 전</span>
              )}
            </li>
          ))}
        </ul>

        <Link to="/" className="submit block text-center" style={{ textDecoration: 'none' }}>
          👉 빛 단서로 창 복원하기
        </Link>
      </div>
    </div>
  );
}
