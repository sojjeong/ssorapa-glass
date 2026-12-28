import { useEffect, useState } from 'react';
import {
  DIFFICULTY_KO,
  MODE_KO,
  type Difficulty,
  type GameMode,
} from '@ssorapa/game-engine';
import { RefreshCw } from 'lucide-react';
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
      showToast(err instanceof Error ? err.message : '방 목록을 불러오지 못했어요.', 'danger');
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
      showToast(err instanceof Error ? err.message : '방 생성에 실패했어요.', 'danger');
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
      showToast(err instanceof Error ? err.message : '방 입장에 실패했어요.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app-shell multiplayer-lobby space-y-3 sm:space-y-4">
      <div>
        <h1 className="app-title">
          <span className="sub">쏘라파 글라스</span>
          멀티플레이 (2~5명)
        </h1>
        <p className="intro" style={{ marginBottom: 0 }}>
          같은 창틀에 차례대로 빛을 비추고, 빛의 출구와 색깔을 단서로 공유해요.
          스테인드 글라스 조각의 위치와 방향을 찾아 먼저 창을 복원하면 이겨요.
        </p>
      </div>

      {/* 새 방 만들기 */}
      <form onSubmit={handleCreate} className="sg-panel space-y-2.5">
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--accent)' }}>
          새 방 만들기
        </h2>

        <div className="room-create-fields">
          <div className="room-create-field">
            <span className="room-field-label" id="room-difficulty">난이도</span>
            <div className="tabs" role="group" aria-labelledby="room-difficulty">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  className={difficulty === d ? 'on' : ''}
                  aria-pressed={difficulty === d}
                  onClick={() => setDifficulty(d)}
                >
                  {DIFFICULTY_KO[d]}
                </button>
              ))}
            </div>
          </div>

          <div className="room-create-field">
            <span className="room-field-label" id="room-max-players">최대 인원</span>
            <div className="tabs" role="group" aria-labelledby="room-max-players">
              {[2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={maxPlayers === n ? 'on' : ''}
                  aria-pressed={maxPlayers === n}
                  onClick={() => setMaxPlayers(n)}
                >
                  {n}명
                </button>
              ))}
            </div>
          </div>

          <div className="room-create-field">
            <label className="room-field-label" htmlFor="room-piece-set">조각 세트</label>
            <select
              id="room-piece-set"
              value={mode}
              onChange={(e) => setMode(e.target.value as GameMode)}
              className="sg-input"
            >
              {(['basic', 'crystal', 'obsidian', 'both'] as GameMode[]).map((m) => (
                <option key={m} value={m}>
                  {MODE_KO[m]}
                </option>
              ))}
            </select>
          </div>

          <button type="submit" disabled={busy} className="sg-btn primary">
            {busy ? '생성 중...' : '방 만들고 초대 코드 받기'}
          </button>
        </div>
      </form>

      {/* 초대 코드로 입장 */}
      <div className="sg-panel room-join">
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--accent)' }}>
          초대 코드로 입장
        </h2>
        <div className="room-join-controls">
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="6자리 코드 (예: K8M4QX)"
            maxLength={8}
            aria-label="초대 코드"
            className="sg-input uppercase font-bold tracking-wider"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => handleJoin(joinCode)}
            className="sg-btn primary shrink-0"
            style={{ padding: '10px 20px' }}
          >
            입장
          </button>
        </div>
      </div>

      {/* 대기 중인 방 목록 */}
      <div className="sg-panel space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--accent)' }}>
            대기 중인 방 ({rooms.length})
          </h2>
          <button
            type="button"
            onClick={loadRooms}
            disabled={loading}
            className="sg-btn"
            style={{ padding: '6px 12px', minHeight: 36, fontSize: 13.5 }}
          >
            <RefreshCw className={`w-4 h-4${loading ? ' animate-spin' : ''}`} />
            {loading ? '불러오는 중...' : '새로고침'}
          </button>
        </div>

        {rooms.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>
            현재 대기 중인 방이 없어요. 새 방을 만들어 보세요!
          </p>
        ) : (
          <ul className="m-0 list-none space-y-1.5 p-0">
            {rooms.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3"
                style={{
                  background: 'var(--panel2)',
                  border: '1px solid var(--line)',
                  borderRadius: 10,
                  padding: '6px 8px',
                }}
              >
                <div className="min-w-0">
                  <div style={{ fontSize: 15.5, fontWeight: 700 }} className="truncate">
                    {r.hostNickname}님의 방{' '}
                    <span style={{ color: 'var(--accent)', fontFamily: 'monospace' }}>
                      #{r.code}
                    </span>
                  </div>
                  <div style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 2 }}>
                    {DIFFICULTY_KO[r.difficulty]} · {MODE_KO[r.mode]} · {r.playerCount}/
                    {r.max_players}명
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || r.playerCount >= r.max_players}
                  onClick={() => handleJoin(r.code)}
                  className="sg-btn primary shrink-0"
                >
                  입장
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
