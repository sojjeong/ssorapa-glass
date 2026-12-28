import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DIFFICULTY_KO,
  MODE_KO,
  MODE_PIECE_IDS,
  checkPlacement,
  type PieceId,
  type PiecePlacement,
  type QuestionKind,
  type Rotation,
} from '@ssorapa/game-engine';
import {
  Check,
  Copy,
  Crown,
  Eye,
  Flashlight,
  Heart,
  LogOut,
  PencilRuler,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { BoardCanvas, type PortMarkerInfo } from '../components/BoardCanvas';
import { LightLogPanel, type LightLogEntry } from '../components/LightLogPanel';
import { PieceTray } from '../components/PieceTray';
import { supabase } from '../lib/supabase';
import {
  multiplayerApi,
  type RoomActionRow,
  type RoomPlayerRow,
  type RoomRow,
  type RoomSubmissionRow,
} from '../services/api';
import { useAppStore } from '../store/useAppStore';

export function MultiplayerRoomPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { profile, setAuthModalOpen, showToast } = useAppStore();

  const [room, setRoom] = useState<RoomRow | null>(null);
  const [players, setPlayers] = useState<RoomPlayerRow[]>([]);
  const [actions, setActions] = useState<RoomActionRow[]>([]);
  const [solution, setSolution] = useState<PiecePlacement[] | null>(null);
  const [submissions, setSubmissions] = useState<RoomSubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [mode, setMode] = useState<'beam' | 'design'>('beam');
  const [beamKind, setBeamKind] = useState<QuestionKind>('beam-exit');
  const [guessMap, setGuessMap] = useState<Map<PieceId, PiecePlacement>>(new Map());
  const [selectedPieceId, setSelectedPieceId] = useState<PieceId>('ruby');
  const [selRot, setSelRot] = useState<Rotation>(0);
  const [selFlip, setSelFlip] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedRoundRef = useRef<number | null>(null);

  const refreshBundle = useCallback(async () => {
    if (!profile || !code) return;
    try {
      const bundle = await multiplayerApi.fetchRoomBundle(code, profile.id);
      if (!bundle) {
        showToast('존재하지 않는 방입니다.', 'danger');
        navigate('/multi');
        return;
      }
      setRoom(bundle.room);
      setPlayers(bundle.players);
      setActions(bundle.actions);
      setSolution(bundle.solution);
      setSubmissions(bundle.submissions);

      if (loadedRoundRef.current !== bundle.room.round_no) {
        loadedRoundRef.current = bundle.room.round_no;
        const map = new Map<PieceId, PiecePlacement>();
        for (const pl of bundle.myDraft) map.set(pl.pieceId, pl);
        setGuessMap(map);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '방 상태를 불러오지 못했습니다.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [code, navigate, profile, showToast]);

  useEffect(() => {
    if (!profile) {
      setLoading(false);
      return;
    }
    refreshBundle();
  }, [profile, refreshBundle]);

  // Supabase Realtime 구독 (rooms, room_players, room_actions)
  useEffect(() => {
    if (!room?.id) return;
    const channel = supabase
      .channel(`room:${room.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` },
        () => refreshBundle(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_players', filter: `room_id=eq.${room.id}` },
        () => refreshBundle(),
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'room_actions', filter: `room_id=eq.${room.id}` },
        () => refreshBundle(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room?.id, refreshBundle]);

  const myPlayer = useMemo(
    () => players.find((p) => p.user_id === profile?.id) ?? null,
    [players, profile?.id],
  );
  const isHost = Boolean(room && profile && room.host_id === profile.id);
  const isMyTurn = Boolean(
    room &&
      myPlayer &&
      room.status === 'playing' &&
      room.current_turn_seat === myPlayer.seat_no &&
      myPlayer.wrong_guesses < room.max_wrong_guesses,
  );
  const isSpectator = Boolean(
    room && myPlayer && myPlayer.wrong_guesses >= room.max_wrong_guesses,
  );
  const pieceIds: PieceId[] = useMemo(
    () => (room ? [...MODE_PIECE_IDS[room.mode]] : [...MODE_PIECE_IDS.basic]),
    [room],
  );
  const nickByUserId = useMemo(
    () => Object.fromEntries(players.map((p) => [p.user_id, p.nickname ?? '장인'])),
    [players],
  );

  const scheduleDraftSave = (nextMap: Map<PieceId, PiecePlacement>) => {
    if (!profile || !myPlayer || !room) return;
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    const list = [...nextMap.values()];
    draftTimerRef.current = setTimeout(() => {
      multiplayerApi.saveRoomDraft(myPlayer.id, profile.id, room.round_no, list).catch(() => {});
    }, 450);
  };

  const placeSelected = (c: number, r: number, rot = selRot, flip = selFlip): boolean => {
    const cand: PiecePlacement = { pieceId: selectedPieceId, x: c, y: r, rot, flip };
    const others = [...guessMap.values()].filter((p) => p.pieceId !== selectedPieceId);
    const err = checkPlacement(cand, others);
    if (err) {
      setFeedback(err);
      return false;
    }
    const next = new Map(guessMap);
    next.set(selectedPieceId, cand);
    setGuessMap(next);
    setFeedback(null);
    scheduleDraftSave(next);
    return true;
  };

  const handlePortClick = async (portId: string) => {
    if (!room || !isMyTurn || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await multiplayerApi.ask(room.id, beamKind, portId);
      await refreshBundle();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '질문 처리에 실패했습니다.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async () => {
    if (!room || !isMyTurn || busy) return;
    if (guessMap.size < pieceIds.length) {
      setFeedback(`모든 조각(${pieceIds.length}개)을 배치한 뒤 제출해 주세요.`);
      return;
    }
    setBusy(true);
    try {
      const res = await multiplayerApi.submit(room.id, [...guessMap.values()]);
      if (res.isCorrect) {
        showToast('🎉 정답을 맞혀 승리했습니다!', 'success');
      } else if (res.remainingAttempts === 0) {
        showToast('제출 기회를 모두 소진해 관전 모드로 전환되었습니다.', 'danger');
      } else {
        showToast(`오답입니다! 남은 제출 기회: ${res.remainingAttempts}회`, 'danger');
      }
      await refreshBundle();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '제출에 실패했습니다.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const portMarkers = useMemo(() => {
    const map: Record<string, PortMarkerInfo> = {};
    for (const a of actions) {
      if (!a.port_id || a.kind === 'submit') continue;
      const prev = map[a.port_id] ?? {};
      map[a.port_id] = {
        ...prev,
        askedExit: prev.askedExit || a.kind === 'beam-exit',
        askedBounce: prev.askedBounce || a.kind === 'beam-bounce',
        color: a.kind === 'beam-exit' ? a.beam_color : prev.color,
        absorbed: prev.absorbed || a.absorbed,
      };
    }
    return map;
  }, [actions]);

  const lastQuestion = useMemo(
    () => [...actions].reverse().find((a) => a.kind !== 'submit') ?? null,
    [actions],
  );

  const logEntries: LightLogEntry[] = useMemo(
    () =>
      actions.map((a, idx) => ({
        id: a.id,
        index: idx + 1,
        actorName: nickByUserId[a.actor_id] ?? '장인',
        kind: a.kind,
        portId: a.port_id,
        exitId: a.exit_id,
        beamColor: a.beam_color,
        bounces: a.bounces,
        absorbed: a.absorbed,
        isCorrect: a.is_correct,
        remainingAttempts: a.remaining_attempts,
      })),
    [actions, nickByUserId],
  );

  if (!profile) {
    return (
      <div className="max-w-lg mx-auto px-4 py-10 text-center space-y-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          멀티플레이 방에 참가하려면 로그인이 필요합니다.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="btn-primary px-5 py-2.5 rounded-xl text-sm font-bold"
        >
          로그인 / 간편 가입
        </button>
      </div>
    );
  }

  if (loading || !room) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        방 정보를 불러오는 중...
      </div>
    );
  }

  // 대기실 뷰
  if (room.status === 'waiting') {
    const canStart =
      isHost &&
      players.length >= 2 &&
      players.every((p) => p.user_id === room.host_id || p.is_ready);

    return (
      <div className="max-w-2xl mx-auto px-3 sm:px-5 py-6 space-y-4">
        <div className="surface-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
                실시간 멀티플레이 대기실
              </div>
              <h1 className="font-display text-xl font-bold flex items-center gap-2">
                초대 코드: <span className="font-mono tracking-wider">{room.code}</span>
              </h1>
            </div>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(room.code);
                showToast('초대 코드가 복사되었습니다!', 'success');
              }}
              className="btn-subtle px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" /> 코드 복사
            </button>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              난이도: <strong>{DIFFICULTY_KO[room.difficulty]}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-full" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              모드: <strong>{MODE_KO[room.mode]}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-full tabular-nums" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              인원: <strong>{players.length}/{room.max_players}명</strong>
            </span>
            <span className="px-2.5 py-1 rounded-full" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              제출 기회: <strong>1인당 {room.max_wrong_guesses}회</strong>
            </span>
          </div>

          <ul className="space-y-2">
            {players.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between p-3 rounded-xl border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center tabular-nums"
                    style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--accent-primary)' }}
                  >
                    {p.seat_no}
                  </span>
                  <span className="font-bold text-sm">{p.nickname}</span>
                  {p.user_id === room.host_id && (
                    <Crown className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                  )}
                </div>
                <span
                  className="text-xs font-bold px-2.5 py-1 rounded-full"
                  style={{
                    backgroundColor: p.is_ready ? 'var(--status-success-bg)' : 'var(--bg-surface)',
                    color: p.is_ready ? 'var(--status-success)' : 'var(--text-muted)',
                  }}
                >
                  {p.user_id === room.host_id ? '방장' : p.is_ready ? '준비 완료' : '대기 중'}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap gap-2 pt-2">
            {!isHost && myPlayer && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await multiplayerApi.toggleReady(room.id);
                    await refreshBundle();
                  } finally {
                    setBusy(false);
                  }
                }}
                className="btn-primary flex-1 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {myPlayer.is_ready ? '준비 취소' : '준비 완료'}
              </button>
            )}

            {isHost && (
              <button
                type="button"
                disabled={!canStart || busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await multiplayerApi.startRoom(room.id);
                    await refreshBundle();
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : '시작 실패', 'danger');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="btn-primary flex-1 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-45"
              >
                <Play className="w-4 h-4" />
                {busy ? '문제 생성 중...' : '게임 시작 (시스템 자동 출제)'}
              </button>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await multiplayerApi.leaveRoom(room.id);
                  navigate('/multi');
                } finally {
                  setBusy(false);
                }
              }}
              className="btn-subtle px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-1"
            >
              <LogOut className="w-4 h-4" /> 나가기
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 게임 진행 및 종료 뷰
  const currentTurnPlayer = players.find((p) => p.seat_no === room.current_turn_seat);

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-5 py-4 space-y-4">
      {/* 참가자 & 턴 순서 바 */}
      <section className="surface-card p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold">
            방 #{room.code} · 라운드 {room.round_no} ({DIFFICULTY_KO[room.difficulty]} · {MODE_KO[room.mode]})
          </span>
          <span className="font-semibold" style={{ color: 'var(--accent-primary)' }}>
            {room.status === 'finished'
              ? room.winner_id
                ? `🏆 승자: ${nickByUserId[room.winner_id]}`
                : '전원 기회 소진 — 무승부 종료'
              : isMyTurn
                ? '✨ 나의 차례입니다!'
                : isSpectator
                  ? '👀 관전 모드 (제출 기회 소진)'
                  : `${currentTurnPlayer?.nickname ?? ''}님의 차례...`}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {players.map((p) => {
            const rem = Math.max(0, room.max_wrong_guesses - p.wrong_guesses);
            const activeTurn = room.status === 'playing' && room.current_turn_seat === p.seat_no;
            const out = rem === 0;
            return (
              <div
                key={p.id}
                className="p-2 rounded-xl border flex flex-col gap-1"
                style={{
                  backgroundColor: activeTurn ? 'var(--bg-board-hover)' : 'var(--bg-subtle)',
                  borderColor: activeTurn ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  opacity: out ? 0.6 : 1,
                }}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="truncate">
                    {p.seat_no}. {p.nickname}
                  </span>
                  {room.winner_id === p.user_id && (
                    <Crown className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                  )}
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-0.5">
                    {Array.from({ length: room.max_wrong_guesses }, (_, i) => (
                      <Heart
                        key={i}
                        className="w-3 h-3"
                        fill={i < rem ? 'var(--status-danger)' : 'transparent'}
                        style={{ color: i < rem ? 'var(--status-danger)' : 'var(--border-strong)' }}
                      />
                    ))}
                  </span>
                  {out && (
                    <span className="inline-flex items-center gap-0.5 font-semibold" style={{ color: 'var(--text-muted)' }}>
                      <Eye className="w-3 h-3" /> 관전
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 space-y-3">
          {room.status === 'playing' && (
            <>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl surface-card">
                <button
                  type="button"
                  onClick={() => setMode('beam')}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs sm:text-sm font-bold"
                  style={{
                    backgroundColor: mode === 'beam' ? 'var(--accent-primary)' : 'transparent',
                    color: mode === 'beam' ? 'var(--text-inverse)' : 'var(--text-secondary)',
                  }}
                >
                  <Flashlight className="w-4 h-4" /> 랜턴 비추기 {isMyTurn ? '(내 차례)' : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('design')}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs sm:text-sm font-bold"
                  style={{
                    backgroundColor: mode === 'design' ? 'var(--accent-primary)' : 'transparent',
                    color: mode === 'design' ? 'var(--text-inverse)' : 'var(--text-secondary)',
                  }}
                >
                  <PencilRuler className="w-4 h-4" /> 개인 추리 시트 ({guessMap.size}/{pieceIds.length})
                </button>
              </div>

              {mode === 'beam' && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBeamKind('beam-exit')}
                    className="py-2 rounded-xl text-xs font-semibold border"
                    style={{
                      backgroundColor: beamKind === 'beam-exit' ? 'var(--bg-board-hover)' : 'var(--bg-surface)',
                      borderColor: beamKind === 'beam-exit' ? 'var(--accent-gold)' : 'var(--border-subtle)',
                    }}
                  >
                    ① 나가는 위치·색 묻기
                  </button>
                  <button
                    type="button"
                    onClick={() => setBeamKind('beam-bounce')}
                    className="py-2 rounded-xl text-xs font-semibold border"
                    style={{
                      backgroundColor: beamKind === 'beam-bounce' ? 'var(--bg-board-hover)' : 'var(--bg-surface)',
                      borderColor: beamKind === 'beam-bounce' ? 'var(--accent-gold)' : 'var(--border-subtle)',
                    }}
                  >
                    ② 반사 횟수 묻기
                  </button>
                </div>
              )}
            </>
          )}

          {feedback && (
            <div
              className="px-3.5 py-2 rounded-xl text-xs font-semibold"
              style={{ backgroundColor: 'var(--status-danger-bg)', color: 'var(--status-danger)' }}
            >
              {feedback}
            </div>
          )}

          <BoardCanvas
            guessPieces={[...guessMap.values()]}
            solutionPieces={solution}
            selectedPieceId={selectedPieceId}
            mode={mode}
            portMarkers={portMarkers}
            lastInPort={lastQuestion?.port_id ?? null}
            lastOutPort={lastQuestion?.kind === 'beam-exit' ? lastQuestion.exit_id : null}
            disabledPorts={!isMyTurn || busy || room.status !== 'playing'}
            disabledCells={mode !== 'design' || room.status !== 'playing'}
            onPortClick={handlePortClick}
            onCellClick={(c, r) => placeSelected(c, r)}
          />

          {room.status === 'playing' && mode === 'design' && (
            <div className="space-y-2.5">
              <PieceTray
                pieceIds={pieceIds}
                guessMap={guessMap}
                selectedPieceId={selectedPieceId}
                selRot={selRot}
                selFlip={selFlip}
                onSelectPiece={(id) => {
                  setSelectedPieceId(id);
                  const cur = guessMap.get(id);
                  setSelRot(cur?.rot ?? 0);
                  setSelFlip(cur?.flip ?? false);
                }}
                onRotate={() => {
                  const nextRot = ((selRot + 1) % 4) as Rotation;
                  const cur = guessMap.get(selectedPieceId);
                  if (cur) {
                    if (placeSelected(cur.x, cur.y, nextRot, selFlip)) setSelRot(nextRot);
                  } else setSelRot(nextRot);
                }}
                onFlip={() => {
                  const nextFlip = !selFlip;
                  const cur = guessMap.get(selectedPieceId);
                  if (cur) {
                    if (placeSelected(cur.x, cur.y, selRot, nextFlip)) setSelFlip(nextFlip);
                  } else setSelFlip(nextFlip);
                }}
                onRemove={() => {
                  const next = new Map(guessMap);
                  next.delete(selectedPieceId);
                  setGuessMap(next);
                  scheduleDraftSave(next);
                }}
                onNudge={(dx, dy) => {
                  const cur = guessMap.get(selectedPieceId);
                  if (cur) placeSelected(cur.x + dx, cur.y + dy);
                }}
              />
              <button
                type="button"
                disabled={!isMyTurn || busy}
                onClick={handleSubmit}
                className="btn-primary w-full py-3 rounded-xl text-sm font-bold disabled:opacity-45"
              >
                {!isMyTurn
                  ? isSpectator
                    ? '관전 모드 — 제출 불가'
                    : '내 차례가 되면 제출할 수 있습니다'
                  : busy
                    ? '채점 중...'
                    : '복원 설계도 제출 (내 차례 소모)'}
              </button>
            </div>
          )}

          {room.status === 'finished' && (
            <div className="surface-card p-4 space-y-3">
              <h2 className="font-display text-base font-bold">
                라운드 {room.round_no} 종료 — 정답 배치 공개
              </h2>
              {submissions.length > 0 && (
                <div className="space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <div className="font-bold">참가자 제출 이력</div>
                  {submissions.map((s) => (
                    <div key={s.id} className="flex justify-between">
                      <span>
                        {nickByUserId[s.user_id] ?? '장인'} ({s.attempt_index}번째 시도)
                      </span>
                      <span
                        className="font-bold"
                        style={{
                          color: s.is_correct ? 'var(--status-success)' : 'var(--status-danger)',
                        }}
                      >
                        {s.is_correct ? '정답!' : '오답'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                {isHost && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await multiplayerApi.rematchRoom(room.id);
                        await refreshBundle();
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : '재경기 시작 실패', 'danger');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="btn-primary flex-1 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" /> 새 라운드 재경기
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/multi')}
                  className="btn-subtle px-4 py-2.5 rounded-xl text-sm font-semibold"
                >
                  로비로
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <LightLogPanel entries={logEntries} title="실시간 공유 기록표" />
        </div>
      </div>
    </div>
  );
}
