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
import { useNavigate, useParams } from 'react-router-dom';
import { BoardCanvas, type PortMarkerInfo } from '../components/BoardCanvas';
import { LightLogPanel, type LightLogEntry } from '../components/LightLogPanel';
import { PieceTray } from '../components/PieceTray';
import { RulesDetails } from '../components/RulesDetails';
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
  const nickByUserId = useMemo(
    () => Object.fromEntries(players.map((p) => [p.user_id, p.nickname ?? '참가자'])),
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
      showToast(err instanceof Error ? err.message : '질문 처리에 실패했어요.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async () => {
    if (!room || !isMyTurn || busy) return;
    if (guessMap.size < pieceIds.length) {
      setFeedback(
        `아직 ${pieceIds.length - guessMap.size}조각이 배치되지 않았어요. ${pieceIds.length}조각을 모두 놓아야 제출할 수 있어요.`,
      );
      return;
    }
    if (!confirm('설계도를 제출할까요? 내 차례가 소모됩니다.')) return;
    setBusy(true);
    try {
      const res = await multiplayerApi.submit(room.id, [...guessMap.values()]);
      if (res.isCorrect) {
        showToast('🎉 정답을 맞혀 승리했어요!', 'success');
      } else if (res.remainingAttempts === 0) {
        showToast('제출 기회를 모두 써서 관전 모드로 전환됐어요.', 'danger');
      } else {
        showToast(`오답이에요! 남은 제출 기회: ${res.remainingAttempts}회`, 'danger');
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

  if (!profile) {
    return (
      <div className="app-shell text-center space-y-3" style={{ paddingTop: 40 }}>
        <p style={{ color: 'var(--muted)', fontSize: 14 }}>
          멀티플레이 방에 참가하려면 로그인이 필요해요.
        </p>
        <button type="button" onClick={() => setAuthModalOpen(true)} className="sg-btn gold">
          로그인 / 가입
        </button>
      </div>
    );
  }

  if (loading || !room) {
    return (
      <div className="app-shell text-center" style={{ paddingTop: 40, color: 'var(--muted)' }}>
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
      <div className="app-shell space-y-4">
        <div className="sg-panel space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <span style={{ fontSize: 12, color: 'var(--gold)', letterSpacing: 1.5 }}>
                멀티플레이 대기실
              </span>
              <h1 style={{ margin: '2px 0 0', fontSize: 20, fontWeight: 700 }}>
                초대 코드: <span style={{ fontFamily: 'monospace', color: 'var(--accent)' }}>{room.code}</span>
              </h1>
            </div>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(room.code);
                showToast('초대 코드가 복사됐어요!', 'success');
              }}
              className="sg-btn"
              style={{ fontSize: 13, padding: '7px 12px' }}
            >
              📋 코드 복사
            </button>
          </div>

          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
            {DIFFICULTY_KO[room.difficulty]} · {MODE_KO[room.mode]} · {players.length}/
            {room.max_players}명 · 제출 기회 {room.max_wrong_guesses}회
          </p>

          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} className="space-y-2">
            {players.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between"
                style={{
                  background: 'var(--panel2)',
                  border: '1px solid var(--line)',
                  borderRadius: 10,
                  padding: '10px 12px',
                  fontSize: 14,
                }}
              >
                <span>
                  <b style={{ color: 'var(--gold)', marginRight: 6 }}>{p.seat_no}.</b>
                  {p.nickname}
                  {p.user_id === room.host_id && ' 👑'}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: p.is_ready || p.user_id === room.host_id ? 'var(--ok)' : 'var(--muted)',
                  }}
                >
                  {p.user_id === room.host_id ? '방장' : p.is_ready ? '✓ 준비 완료' : '대기 중'}
                </span>
              </li>
            ))}
          </ul>

          <div className="controls">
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
                style={{
                  background: 'var(--gold)',
                  color: '#241a08',
                  borderColor: 'var(--gold)',
                  fontWeight: 700,
                }}
              >
                {myPlayer.is_ready ? '준비 취소' : '✓ 준비 완료'}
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
                    showToast(err instanceof Error ? err.message : '시작에 실패했어요.', 'danger');
                  } finally {
                    setBusy(false);
                  }
                }}
                style={{
                  background: 'var(--gold)',
                  color: '#241a08',
                  borderColor: 'var(--gold)',
                  fontWeight: 700,
                }}
              >
                {busy ? '문제 생성 중...' : '▶ 게임 시작'}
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
            >
              나가기
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 게임 진행 및 종료 뷰
  const currentTurnPlayer = players.find((p) => p.seat_no === room.current_turn_seat);
  const hintText =
    mode === 'beam'
      ? beamKind === 'beam-exit'
        ? '가장자리 숫자·알파벳을 탭하면 빛이 나가는 위치와 색을 알려줍니다.'
        : '가장자리 숫자·알파벳을 탭하면 빛이 반사된 횟수만 알려줍니다.'
      : '조각을 고르고 회전·뒤집은 뒤, 보드 칸을 탭해 배치하세요. 조각의 왼쪽 위가 탭한 칸에 맞춰집니다.';

  return (
    <div className="app-shell">
      <h1 className="app-title">
        <span className="sub">
          MULTIPLAY · #{room.code} · ROUND {room.round_no}
        </span>
        실시간 복원 대결
      </h1>
      <p className="stage-title">
        {MODE_KO[room.mode]} <span className="diff">{DIFFICULTY_KO[room.difficulty]}</span>
      </p>

      {/* 참가자 & 차례 상태 */}
      <div className="sg-panel mb-3 space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span style={{ color: 'var(--gold)', fontWeight: 700 }}>
            {room.status === 'finished'
              ? room.winner_id
                ? `🎉 승자: ${nickByUserId[room.winner_id]}`
                : '전원 기회 소진 — 무승부 종료'
              : isMyTurn
                ? '✨ 내 차례예요!'
                : isSpectator
                  ? '👀 관전 모드 (제출 기회 소진)'
                  : `${currentTurnPlayer?.nickname ?? ''}님의 차례...`}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {players.map((p) => {
            const rem = Math.max(0, room.max_wrong_guesses - p.wrong_guesses);
            const activeTurn = room.status === 'playing' && room.current_turn_seat === p.seat_no;
            return (
              <div
                key={p.id}
                style={{
                  flex: '1 1 95px',
                  background: activeTurn ? '#3d2f14' : 'var(--panel2)',
                  border: `1px solid ${activeTurn ? 'var(--gold)' : 'var(--line)'}`,
                  borderRadius: 10,
                  padding: '6px 8px',
                  fontSize: 12,
                  opacity: rem === 0 ? 0.55 : 1,
                }}
              >
                <div style={{ fontWeight: 700 }} className="truncate">
                  {p.seat_no}. {p.nickname} {room.winner_id === p.user_id ? '👑' : ''}
                </div>
                <div style={{ color: 'var(--muted)', fontSize: 11 }}>
                  {rem === 0 ? '관전' : `기회 ${rem}/${room.max_wrong_guesses}`}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {room.status === 'playing' && (
        <>
          <div className="tabs" role="tablist">
            <button
              type="button"
              className={mode === 'beam' ? 'on' : ''}
              onClick={() => setMode('beam')}
            >
              🔦 랜턴 비추기 {isMyTurn ? '(내 차례)' : ''}
            </button>
            <button
              type="button"
              className={mode === 'design' ? 'on' : ''}
              onClick={() => setMode('design')}
            >
              ✏️ 설계도
            </button>
          </div>

          {mode === 'beam' && (
            <div className="subtabs">
              <button
                type="button"
                className={beamKind === 'beam-exit' ? 'on' : ''}
                onClick={() => setBeamKind('beam-exit')}
              >
                나가는 위치·색 묻기
              </button>
              <button
                type="button"
                className={beamKind === 'beam-bounce' ? 'on' : ''}
                onClick={() => setBeamKind('beam-bounce')}
              >
                반사 횟수 묻기
              </button>
            </div>
          )}

          <p className="hint">{hintText}</p>
        </>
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

      {feedback && <div className="answer">{feedback}</div>}

      {room.status === 'playing' && mode === 'design' && (
        <section>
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
            className="submit"
          >
            {!isMyTurn
              ? isSpectator
                ? '관전 모드 — 제출 불가'
                : '내 차례가 되면 제출할 수 있어요'
              : busy
                ? '채점 중...'
                : '복원 설계도 제출'}
          </button>
        </section>
      )}

      {room.status === 'finished' && (
        <div className={`result ${room.winner_id === profile.id ? 'win' : 'lose'}`}>
          <div>
            <b>라운드 {room.round_no} 종료!</b> 점선으로 표시된 조각이 정답 배치예요.
          </div>
          {submissions.length > 0 && (
            <div style={{ fontSize: 13, marginTop: 8, color: 'var(--ink)' }}>
              {submissions.map((s) => (
                <div key={s.id} className="flex justify-between">
                  <span>
                    {nickByUserId[s.user_id] ?? '참가자'} ({s.attempt_index}번째 제출)
                  </span>
                  <span style={{ color: s.is_correct ? 'var(--ok)' : 'var(--danger)', fontWeight: 700 }}>
                    {s.is_correct ? '정답!' : '오답'}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="controls" style={{ marginTop: 10 }}>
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
                style={{
                  background: 'var(--gold)',
                  color: '#241a08',
                  borderColor: 'var(--gold)',
                  fontWeight: 700,
                }}
              >
                ↻ 새 라운드 시작
              </button>
            )}
            <button type="button" onClick={() => navigate('/multi')}>
              로비로 돌아가기
            </button>
          </div>
        </div>
      )}

      <LightLogPanel entries={logEntries} title="기록" />
      <RulesDetails />
    </div>
  );
}
