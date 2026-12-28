import { useEffect, useState } from 'react';
import {
  DIFFICULTY_KO,
  MODE_KO,
  type Difficulty,
  type GameMode,
} from '@ssorapa/game-engine';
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
    <div className="app-shell space-y-4">
      <div>
        <h1 className="app-title">
          <span className="sub">SSORAPA GLASS</span>
          실시간 멀티플레이 (2~5명)
        </h1>
        <p className="intro">
          시스템이 숨겨 둔 스테인드글라스를 여러 명이 함께 추리해요. 차례대로 랜턴을 비추며
          단서를 공유하고, 먼저 복원 설계도를 맞힌 사람이 승리합니다.
        </p>
      </div>

      {/* 새 방 만들기 */}
      <form onSubmit={handleCreate} className="sg-panel space-y-3">
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--gold)' }}>
          새 방 만들기
        </h2>

        <div>
          <label style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 6 }}>
            난이도
          </label>
          <div className="tabs" style={{ marginBottom: 0 }}>
            {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                className={difficulty === d ? 'on' : ''}
                style={{ padding: '8px 4px', fontSize: 13 }}
                onClick={() => setDifficulty(d)}
              >
                {DIFFICULTY_KO[d]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 6 }}>
            조각 세트
          </label>
          <select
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

        <div>
          <label style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 6 }}>
            최대 인원 ({maxPlayers}명)
          </label>
          <div className="tabs" style={{ marginBottom: 0 }}>
            {[2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={maxPlayers === n ? 'on' : ''}
                style={{ padding: '8px 4px', fontSize: 13 }}
                onClick={() => setMaxPlayers(n)}
              >
                {n}명
              </button>
            ))}
          </div>
        </div>

        <button type="submit" disabled={busy} className="submit" style={{ marginTop: 4 }}>
          {busy ? '생성 중...' : '방 만들고 초대 코드 받기'}
        </button>
      </form>

      {/* 초대 코드로 입장 */}
      <div className="sg-panel space-y-2">
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--gold)' }}>
          초대 코드로 입장
        </h2>
        <div className="flex gap-2">
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="6자리 코드 (예: K8M4QX)"
            maxLength={8}
            className="sg-input uppercase font-bold tracking-wider"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => handleJoin(joinCode)}
            className="sg-btn gold"
            style={{ flexShrink: 0, padding: '9px 18px' }}
          >
            입장
          </button>
        </div>
      </div>

      {/* 대기 중인 방 목록 */}
      <div className="sg-panel space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--gold)' }}>
            대기 중인 방 ({rooms.length})
          </h2>
          <button
            type="button"
            onClick={loadRooms}
            disabled={loading}
            className="sg-btn"
            style={{ padding: '5px 10px', fontSize: 12 }}
          >
            {loading ? '불러오는 중...' : '↻ 새로고침'}
          </button>
        </div>

        {rooms.length === 0 ? (
          <p style={{ margin: '10px 0 4px', fontSize: 13, color: 'var(--muted)' }}>
            현재 대기 중인 방이 없어요. 새 방을 만들어 보세요!
          </p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} className="space-y-2">
            {rooms.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-2"
                style={{
                  background: 'var(--panel2)',
                  border: '1px solid var(--line)',
                  borderRadius: 10,
                  padding: '10px 12px',
                }}
              >
                <div className="min-w-0">
                  <div style={{ fontSize: 14, fontWeight: 700 }} className="truncate">
                    {r.hostNickname}님의 방{' '}
                    <span style={{ color: 'var(--gold)', fontFamily: 'monospace' }}>#{r.code}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {DIFFICULTY_KO[r.difficulty]} · {MODE_KO[r.mode]} · {r.playerCount}/
                    {r.max_players}명
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || r.playerCount >= r.max_players}
                  onClick={() => handleJoin(r.code)}
                  className="sg-btn gold"
                  style={{ padding: '7px 12px', fontSize: 13, flexShrink: 0 }}
                >
                  참가
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
