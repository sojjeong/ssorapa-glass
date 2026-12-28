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
import { Copy, Flashlight, Grid, Heart, PencilRuler, Play, RotateCcw } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { BoardCanvas, type PortMarkerInfo } from '../components/BoardCanvas';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LightLogPanel, type LightLogEntry } from '../components/LightLogPanel';
import { PieceTray } from '../components/PieceTray';
import {
  BEAM_ACTION,
  BEAM_QUESTION_HINTS,
  BEAM_QUESTION_LABELS,
  RESTORATION_DESIGN,
  RESTORATION_DESIGN_HINT,
} from '../gameCopy';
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
  const [showGuides, setShowGuides] = useState(true);
  const [guessMap, setGuessMap] = useState<Map<PieceId, PiecePlacement>>(new Map());
  const [selectedPieceId, setSelectedPieceId] = useState<PieceId>('ruby');
  const [selRot, setSelRot] = useState<Rotation>(0);
  const [selFlip, setSelFlip] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [hoveredEntry, setHoveredEntry] = useState<LightLogEntry | null>(null);
  const [pinnedEntry, setPinnedEntry] = useState<LightLogEntry | null>(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedRoundRef = useRef<number | null>(null);

  const refreshBundle = useCallback(async () => {
    if (!profile || !code) return;
    try {
      const bundle = await multiplayerApi.fetchRoomBundle(code, profile.id);
      if (!bundle) {
        showToast('존재하지 않는 방이에요.', 'danger');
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
        setHoveredEntry(null);
        setPinnedEntry(null);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '방 상태를 불러오지 못했어요.', 'danger');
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

  // Supabase Realtime 구독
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
  const hasCompleteDraft = pieceIds.every((pieceId) => guessMap.has(pieceId));
  const nickByUserId = useMemo(
    () => Object.fromEntries(players.map((p) => [p.user_id, p.nickname ?? '참가자'])),
    [players],
  );

  const scheduleDraftSave = useCallback(
    (nextMap: Map<PieceId, PiecePlacement>) => {
      if (!profile || !myPlayer || !room) return;
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
      const list = [...nextMap.values()];
      draftTimerRef.current = setTimeout(() => {
        multiplayerApi.saveRoomDraft(myPlayer.id, profile.id, room.round_no, list).catch(() => {});
      }, 450);
    },
    [profile, myPlayer, room],
  );

  const placeSelected = useCallback(
    (c: number, r: number, rot = selRot, flip = selFlip): boolean => {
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
    },
    [selectedPieceId, selRot, selFlip, guessMap, scheduleDraftSave],
  );

  const handleRotate = useCallback(() => {
    const nextRot = ((selRot + 1) % 4) as Rotation;
    const cur = guessMap.get(selectedPieceId);
    if (cur) {
      if (placeSelected(cur.x, cur.y, nextRot, selFlip)) setSelRot(nextRot);
    } else setSelRot(nextRot);
  }, [selRot, guessMap, selectedPieceId, placeSelected, selFlip]);

  const handleFlip = useCallback(() => {
    const nextFlip = !selFlip;
    const cur = guessMap.get(selectedPieceId);
    if (cur) {
      if (placeSelected(cur.x, cur.y, selRot, nextFlip)) setSelFlip(nextFlip);
    } else setSelFlip(nextFlip);
  }, [selFlip, guessMap, selectedPieceId, placeSelected, selRot]);

  const handleRemove = useCallback(() => {
    if (!guessMap.has(selectedPieceId)) return;
    const next = new Map(guessMap);
    next.delete(selectedPieceId);
    setGuessMap(next);
    scheduleDraftSave(next);
  }, [guessMap, selectedPieceId, scheduleDraftSave]);

  const handleNudge = useCallback(
    (dx: number, dy: number) => {
      const cur = guessMap.get(selectedPieceId);
      if (cur) placeSelected(cur.x + dx, cur.y + dy);
    },
    [guessMap, selectedPieceId, placeSelected],
  );

  // 복원 설계도 모드 키보드 단축키
  useEffect(() => {
    if (room?.status !== 'playing' || mode !== 'design' || confirmSubmitOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRotate();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleFlip();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (guessMap.has(selectedPieceId)) {
          e.preventDefault();
          handleRemove();
        }
      } else if (e.key === 'ArrowUp' && guessMap.has(selectedPieceId)) {
        e.preventDefault();
        handleNudge(0, -1);
      } else if (e.key === 'ArrowDown' && guessMap.has(selectedPieceId)) {
        e.preventDefault();
        handleNudge(0, 1);
      } else if (e.key === 'ArrowLeft' && guessMap.has(selectedPieceId)) {
        e.preventDefault();
        handleNudge(-1, 0);
      } else if (e.key === 'ArrowRight' && guessMap.has(selectedPieceId)) {
        e.preventDefault();
        handleNudge(1, 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [room?.status, mode, confirmSubmitOpen, guessMap, selectedPieceId, handleRotate, handleFlip, handleRemove, handleNudge]);

  const handlePortClick = async (portId: string) => {
    if (!room || !isMyTurn || busy || mode !== 'beam') return;
    setBusy(true);
    setFeedback(null);
    setPinnedEntry(null);
    try {
      await multiplayerApi.ask(room.id, beamKind, portId);
      await refreshBundle();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '빛 단서를 확인하지 못했어요.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const requestSubmit = () => {
    if (!room || !isMyTurn || busy || !hasCompleteDraft) return;
    setConfirmSubmitOpen(true);
  };

  const executeSubmit = async () => {
    setConfirmSubmitOpen(false);
    if (!room || !isMyTurn || busy || !hasCompleteDraft) return;
    setBusy(true);
    try {
      const res = await multiplayerApi.submit(room.id, [...guessMap.values()]);
      if (res.isCorrect) {
        showToast('🎉 스테인드 글라스 창을 복원해 이겼어요!', 'success');
      } else if (res.remainingAttempts === 0) {
        showToast('제출 기회를 모두 써서 관전 모드로 전환됐어요.', 'danger');
      } else {
        showToast(`오답이에요! 남은 제출 기회 ${res.remainingAttempts}회`, 'danger');
      }
      await refreshBundle();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '제출에 실패했어요.', 'danger');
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
        exitId: a.kind === 'beam-exit' ? a.exit_id : prev.exitId,
        bounces: a.kind === 'beam-bounce' ? a.bounces : prev.bounces,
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
        actorName: nickByUserId[a.actor_id] ?? '참가자',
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

  const activeHighlight = hoveredEntry ?? pinnedEntry;

  if (!profile) {
    return (
      <div className="app-shell text-center space-y-4" style={{ paddingTop: 48 }}>
        <p style={{ color: 'var(--muted)', fontSize: 15 }}>
          멀티플레이 방에 입장하려면 로그인이 필요해요.
        </p>
        <button type="button" onClick={() => setAuthModalOpen(true)} className="sg-btn primary">
          로그인 / 가입
        </button>
      </div>
    );
  }

  if (loading || !room) {
    return (
      <div className="app-shell text-center" style={{ paddingTop: 48, color: 'var(--muted)', fontSize: 15 }}>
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
      <div className="app-shell">
        <section className="sg-panel stage-status">
          <div className="stage-status-content">
            <h1 className="stage-title">
              멀티플레이 대기실 <span className="diff">{DIFFICULTY_KO[room.difficulty]}</span>
            </h1>
            <div className="stage-status-metrics tabular-nums">
              <span>초대 코드 <b className="room-code">{room.code}</b></span>
              <span className="stage-status-mode">{MODE_KO[room.mode]}</span>
              <span>{players.length}/{room.max_players}명</span>
              <span>제출 기회 {room.max_wrong_guesses}회</span>
            </div>
          </div>

          <div className="stage-status-actions">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(room.code);
                showToast('초대 코드가 복사됐어요!', 'success');
              }}
              className="sg-btn"
              aria-label="초대 코드 복사"
              title="초대 코드 복사"
            >
              <Copy size={16} aria-hidden="true" />
              <span>초대 코드 복사</span>
            </button>
          </div>

          <div className="room-waiting-footer">
            <ul className="room-players" aria-label="참가자">
              {players.map((p) => (
                <li key={p.id} className="room-player">
                  <b className="room-player-seat">{p.seat_no}.</b>
                  <span className="room-player-name" title={p.nickname}>{p.nickname}</span>
                  <span
                    className="room-player-state"
                    data-ready={p.is_ready || p.user_id === room.host_id}
                  >
                    {p.user_id === room.host_id ? '방장' : p.is_ready ? '✓ 준비 완료' : '대기 중'}
                  </span>
                </li>
              ))}
            </ul>

            <div className="room-waiting-actions">
              {!isHost && myPlayer && (
                <button
                  type="button"
                  className="sg-btn primary"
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
                >
                  {myPlayer.is_ready ? '준비 취소' : '✓ 준비 완료'}
                </button>
              )}

              {isHost && (
                <button
                  type="button"
                  className="sg-btn primary"
                  disabled={!canStart || busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await multiplayerApi.startRoom(room.id);
                      await refreshBundle();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : '시작에 실패했어요.', 'danger');
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Play className="w-4 h-4" />
                  {busy ? '문제 만드는 중...' : '경기 시작'}
                </button>
              )}

              <button
                type="button"
                className="sg-btn"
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
              >
                나가기
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // 게임 진행 및 종료 뷰
  const currentTurnPlayer = players.find((p) => p.seat_no === room.current_turn_seat);
  const turnStatus = room.status === 'finished'
    ? room.winner_id
      ? `승자: ${nickByUserId[room.winner_id] ?? '참가자'}`
      : '무승부 · 전원 제출 기회 소진'
    : room.status === 'cancelled'
      ? '취소된 경기'
      : isMyTurn
        ? '내 차례'
        : isSpectator
          ? '관전 중 · 제출 기회 소진'
          : currentTurnPlayer ? `${currentTurnPlayer.nickname}님의 차례` : '차례 대기 중';
  const hintText =
    mode === 'beam'
      ? isMyTurn
        ? BEAM_QUESTION_HINTS[beamKind]
        : '다른 참가자가 비춘 빛에서 얻은 단서도 함께 볼 수 있어요.'
      : RESTORATION_DESIGN_HINT;

  return (
    <div className="app-shell-wide space-y-4">
      <section className="sg-panel stage-status">
        <div className="stage-status-content">
          <h1 className="stage-title">
            멀티플레이 <span className="diff">{DIFFICULTY_KO[room.difficulty]}</span>
          </h1>
          <div className="stage-status-metrics tabular-nums">
            <span>초대 코드 <b className="room-code">{room.code}</b></span>
            <span>{room.round_no}번째 경기</span>
            <span className="stage-status-mode">{MODE_KO[room.mode]}</span>
            <span
              className="room-turn-status"
              data-state={room.status === 'finished' ? 'finished' : isMyTurn ? 'active' : undefined}
              role="status"
            >
              {turnStatus}
            </span>
          </div>
        </div>

        <div className="stage-status-actions">
          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            className={`sg-btn${showGuides ? ' active-outline' : ''}`}
            aria-pressed={showGuides}
            aria-label="45° 보조선"
            title="45° 보조선"
          >
            <Grid size={16} aria-hidden="true" />
            <span>45° 보조선</span>
          </button>
        </div>

        <ul className="room-players" aria-label="참가자">
          {players.map((p) => {
            const rem = Math.max(0, room.max_wrong_guesses - p.wrong_guesses);
            const activeTurn = room.status === 'playing' && room.current_turn_seat === p.seat_no;
            return (
              <li key={p.id} className="room-player" data-active={activeTurn}>
                <b className="room-player-seat">{p.seat_no}.</b>
                <span className="room-player-name" title={p.nickname}>{p.nickname}</span>
                {room.winner_id === p.user_id && <span aria-hidden="true">👑</span>}
                {rem === 0 ? (
                  <span className="room-player-state">관전 중</span>
                ) : (
                  <span className="room-player-state tabular-nums" title={`남은 제출 기회 ${rem}/${room.max_wrong_guesses}회`}>
                    <Heart size={12} aria-hidden="true" />
                    <span className="sr-only">남은 제출 기회 </span>
                    {rem}/{room.max_wrong_guesses}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* 2열 게임 워크스페이스 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3.5">
          {room.status === 'playing' && (
            <>
              <div className="tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'beam'}
                  className={mode === 'beam' ? 'on' : ''}
                  onClick={() => setMode('beam')}
                >
                  <Flashlight className="w-4 h-4" /> {BEAM_ACTION}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'design'}
                  className={mode === 'design' ? 'on' : ''}
                  onClick={() => setMode('design')}
                >
                  <PencilRuler className="w-4 h-4" /> {RESTORATION_DESIGN} ({guessMap.size}/{pieceIds.length})
                </button>
              </div>

              <button
                type="button"
                className="submit"
                disabled={!isMyTurn || busy || !hasCompleteDraft}
                onClick={requestSubmit}
              >
                {!isMyTurn
                  ? isSpectator
                    ? '관전 모드 — 제출 불가'
                    : '내 차례가 되면 제출할 수 있어요'
                  : busy
                    ? '채점 중...'
                    : '복원 설계도 제출 (내 차례 소모)'}
              </button>

              {mode === 'beam' && (
                <div className="subtabs">
                  <button
                    type="button"
                    className={beamKind === 'beam-exit' ? 'on' : ''}
                    onClick={() => setBeamKind('beam-exit')}
                  >
                    {BEAM_QUESTION_LABELS['beam-exit']} 확인
                  </button>
                  <button
                    type="button"
                    className={beamKind === 'beam-bounce' ? 'on' : ''}
                    onClick={() => setBeamKind('beam-bounce')}
                  >
                    {BEAM_QUESTION_LABELS['beam-bounce']} 확인
                  </button>
                </div>
              )}

              <p className="hint">{hintText}</p>
            </>
          )}

          {feedback && <div className="answer">{feedback}</div>}

          <BoardCanvas
            guessPieces={[...guessMap.values()]}
            solutionPieces={solution}
            selectedPieceId={selectedPieceId}
            selRot={selRot}
            selFlip={selFlip}
            mode={mode}
            showGuides={showGuides}
            portMarkers={portMarkers}
            lastInPort={lastQuestion?.port_id ?? null}
            lastOutPort={lastQuestion?.kind === 'beam-exit' ? lastQuestion.exit_id : null}
            highlightedInPort={activeHighlight?.portId ?? null}
            highlightedOutPort={
              activeHighlight?.kind === 'beam-exit' ? (activeHighlight.exitId ?? null) : null
            }
            disabledPorts={!isMyTurn || busy || room.status !== 'playing'}
            disabledCells={mode !== 'design' || room.status !== 'playing'}
            onPortClick={handlePortClick}
            onCellClick={(c, r) => placeSelected(c, r)}
          />

          {room.status === 'playing' && mode === 'design' && (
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
              onRotate={handleRotate}
              onFlip={handleFlip}
              onRemove={handleRemove}
              onNudge={handleNudge}
            />
          )}

          {room.status === 'finished' && (
            <div className={`result ${room.winner_id === profile.id ? 'win' : 'lose'} space-y-3`}>
              <div>
                <b>{room.round_no}번째 경기 종료!</b> 점선으로 표시된 조각이 정답 배치예요.
              </div>
              {submissions.length > 0 && (
                <div style={{ fontSize: 14, color: 'var(--ink)' }} className="space-y-1">
                  {submissions.map((s) => (
                    <div key={s.id} className="flex justify-between">
                      <span>
                        {nickByUserId[s.user_id] ?? '참가자'} ({s.attempt_index}번째 제출)
                      </span>
                      <span
                        style={{
                          color: s.is_correct ? 'var(--ok)' : 'var(--danger)',
                          fontWeight: 700,
                        }}
                      >
                        {s.is_correct ? '정답!' : '오답'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="controls" style={{ marginTop: 4 }}>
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
                        showToast(err instanceof Error ? err.message : '새 경기를 시작하지 못했어요.', 'danger');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    style={{
                      background: 'var(--accent)',
                      color: 'var(--accent-ink)',
                      borderColor: 'var(--accent)',
                      fontWeight: 700,
                    }}
                  >
                    <RotateCcw className="w-4 h-4" /> 새 경기 시작
                  </button>
                )}
                <button type="button" onClick={() => navigate('/multi')}>
                  멀티플레이로 돌아가기
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-3.5">
          <LightLogPanel
            entries={logEntries}
            title="빛 단서·제출 기록"
            activeEntryId={activeHighlight?.id ?? null}
            onHoverEntry={setHoveredEntry}
            onSelectEntry={(entry) =>
              setPinnedEntry((cur) => (cur?.id === entry.id ? null : entry))
            }
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirmSubmitOpen}
        title="복원 설계도를 제출할까요?"
        description="복원 설계도를 제출하면 이번 차례가 끝나요. 조각 배치가 다르면 남은 제출 기회가 1회 줄어요."
        confirmLabel="제출하기"
        onConfirm={executeSubmit}
        onCancel={() => setConfirmSubmitOpen(false)}
      />
    </div>
  );
}
