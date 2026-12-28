import { useEffect, useState } from 'react';
import {
  DIFFICULTY_KO,
  MODE_KO,
  type Difficulty,
  type GameMode,
} from '@ssorapa/game-engine';
import { ArrowRight, PlusCircle, RefreshCw, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { multiplayerApi, type RoomRow } from '../services/api';
import { useAppStore } from '../store/useAppStore';

export function MultiplayerLobbyPage() {
  const navigate = useNavigate();
  const { profile, setAuthModalOpen, showToast } = useAppStore();

  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [mode, setMode] = useState<GameMode>('basic');
  const [maxPlayers, setMaxPlayers] = useState<number>(4);
  const [joinCode, setJoinCode] = useState('');
  const [rooms, setRooms] = useState<(RoomRow & { playerCount: number; hostNickname: string })[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadRooms = async () => {
    setLoading(true);
    try {
      const list = await multiplayerApi.listWaitingRooms();
      setRooms(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '방 목록을 불러오지 못했습니다.', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRooms();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      setAuthModalOpen(true);
      return;
    }
    setBusy(true);
    try {
      const room = await multiplayerApi.createRoom(difficulty, mode, maxPlayers);
      navigate(`/multi/${room.code}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '방 생성에 실패했습니다.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (code: string) => {
    if (!profile) {
      setAuthModalOpen(true);
      return;
    }
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) {
      showToast('초대 코드를 입력해 주세요.', 'danger');
      return;
    }
    setBusy(true);
    try {
      const room = await multiplayerApi.joinRoom(cleaned);
      navigate(`/multi/${room.code}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '방 입장에 실패했습니다.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-5 py-5 space-y-5">
      <div className="space-y-1">
        <h1 className="font-display text-xl sm:text-2xl font-bold">
          실시간 멀티플레이 (2~5명)
        </h1>
        <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          시스템이 공통 문제를 자동 출제합니다. 모든 참가자는 차례대로 랜턴 질문을 공유하며 추리하고, 각자 3번의 설계도 제출 기회를 가집니다.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 방 만들기 */}
        <form onSubmit={handleCreate} className="surface-card p-4 space-y-3.5">
          <h2 className="font-bold text-sm sm:text-base flex items-center gap-1.5">
            <PlusCircle className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            새 방 만들기
          </h2>

          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              문제 난이도
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className="py-2 rounded-lg text-xs font-bold border"
                  style={{
                    backgroundColor: difficulty === d ? 'var(--accent-primary)' : 'var(--bg-subtle)',
                    borderColor: difficulty === d ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    color: difficulty === d ? 'var(--text-inverse)' : 'var(--text-primary)',
                  }}
                >
                  {DIFFICULTY_KO[d]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              조각 세트 모드
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as GameMode)}
              className="w-full px-3 py-2 rounded-lg text-sm border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {(['basic', 'crystal', 'obsidian', 'both'] as GameMode[]).map((m) => (
                <option key={m} value={m}>
                  {MODE_KO[m]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              최대 인원 ({maxPlayers}명)
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMaxPlayers(n)}
                  className="py-1.5 rounded-lg text-xs font-bold border tabular-nums"
                  style={{
                    backgroundColor: maxPlayers === n ? 'var(--accent-primary)' : 'var(--bg-subtle)',
                    borderColor: maxPlayers === n ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    color: maxPlayers === n ? 'var(--text-inverse)' : 'var(--text-primary)',
                  }}
                >
                  {n}명
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="btn-primary w-full py-2.5 rounded-xl text-sm font-bold disabled:opacity-50"
          >
            {busy ? '생성 중...' : '방 만들고 초대 코드 받기'}
          </button>
        </form>

        {/* 초대 코드 입장 + 대기 방 목록 */}
        <div className="space-y-4">
          <div className="surface-card p-4 space-y-2.5">
            <h2 className="font-bold text-sm sm:text-base flex items-center gap-1.5">
              <ArrowRight className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
              초대 코드로 입장
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="6자리 코드 (예: K8M4QX)"
                maxLength={8}
                className="flex-1 px-3 py-2 rounded-lg text-sm uppercase tracking-wider font-bold border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => handleJoin(joinCode)}
                className="btn-primary px-4 py-2 rounded-lg text-sm font-bold shrink-0"
              >
                입장
              </button>
            </div>
          </div>

          <div className="surface-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm flex items-center gap-1.5">
                <Users className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                대기 중인 방 ({rooms.length})
              </h2>
              <button
                type="button"
                onClick={loadRooms}
                disabled={loading}
                className="btn-subtle p-1.5 rounded-lg"
                title="새로고침"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {rooms.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                현재 대기 중인 방이 없습니다. 새 방을 만들어 보세요!
              </p>
            ) : (
              <ul className="space-y-2 max-h-64 overflow-y-auto">
                {rooms.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold truncate">
                        {r.hostNickname}님의 방{' '}
                        <span className="font-mono text-xs" style={{ color: 'var(--accent-gold)' }}>
                          #{r.code}
                        </span>
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {DIFFICULTY_KO[r.difficulty]} · {MODE_KO[r.mode]} · {r.playerCount}/{r.max_players}명
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || r.playerCount >= r.max_players}
                      onClick={() => handleJoin(r.code)}
                      className="btn-primary px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 disabled:opacity-40"
                    >
                      참가
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
