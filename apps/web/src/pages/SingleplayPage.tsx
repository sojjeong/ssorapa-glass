import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BEAM_COLOR_KO,
  DIFFICULTY_KO,
  MAX_WRONG_GUESSES,
  MODE_KO,
  MODE_PIECE_IDS,
  STATIC_STAGES,
  checkPlacement,
  type PieceId,
  type PiecePlacement,
  type QuestionKind,
  type Rotation,
} from '@ssorapa/game-engine';
import { buildKakaoShareText, type ShareStageSummary } from '@ssorapa/shared';
import { Flashlight, Grid, Heart, PencilRuler, RotateCcw, Share2 } from 'lucide-react';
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
  RESTORATION_GOAL,
} from '../gameCopy';
import { useDailyChallenge } from '../hooks/useDailyChallenge';
import { EdgeFunctionError } from '../lib/supabase';
import {
  shareApi,
  singleplayApi,
  type StageProgressRow,
  type StageQuestionRow,
  type StageRow,
} from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { BEAM_FILL } from '../styles/gameColors';

const FALLBACK_STAGES: StageRow[] = STATIC_STAGES.map((st) => ({
  id: st.id,
  title: st.title,
  difficulty: st.difficulty,
  mode: st.mode,
  piece_ids: [...MODE_PIECE_IDS[st.mode]],
  max_wrong_guesses: MAX_WRONG_GUESSES,
}));

export function SingleplayPage() {
  const { date, error, refresh } = useDailyChallenge();
  if (!date) {
    return (
      <div className="app-shell space-y-3">
        <h1 className="app-title">오늘의 챌린지</h1>
        <p role="status">{error ? '오늘의 문제를 불러오지 못했어요.' : '오늘의 문제 10개를 불러오는 중이에요.'}</p>
        {error && <button type="button" className="sg-btn" onClick={refresh}>다시 불러오기</button>}
      </div>
    );
  }
  return <DailyChallengeGame key={date} date={date} onExpired={refresh} />;
}

function DailyChallengeGame({ date, onExpired }: { date: string; onExpired: () => void }) {
  const { profile, authLoading, setAuthModalOpen, showToast } = useAppStore();

  const [stages, setStages] = useState<StageRow[]>(FALLBACK_STAGES);
  const [progressMap, setProgressMap] = useState<Record<number, StageProgressRow>>({});
  const [currentStageId, setCurrentStageId] = useState<number>(1);
  const [questions, setQuestions] = useState<StageQuestionRow[]>([]);
  const [solution, setSolution] = useState<PiecePlacement[] | null>(null);

  const [mode, setMode] = useState<'beam' | 'design'>('beam');
  const [beamKind, setBeamKind] = useState<QuestionKind>('beam-exit');
  const [showGuides, setShowGuides] = useState(true);

  const [guessMap, setGuessMap] = useState<Map<PieceId, PiecePlacement>>(new Map());
  const [selectedPieceId, setSelectedPieceId] = useState<PieceId>('ruby');
  const [selRot, setSelRot] = useState<Rotation>(0);
  const [selFlip, setSelFlip] = useState(false);

  const [answerContent, setAnswerContent] = useState<ReactNode | null>(null);
  const [lastInPort, setLastInPort] = useState<string | null>(null);
  const [lastOutPort, setLastOutPort] = useState<string | null>(null);
  const [hoveredEntry, setHoveredEntry] = useState<LightLogEntry | null>(null);
  const [pinnedEntry, setPinnedEntry] = useState<LightLogEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [confirmKind, setConfirmKind] = useState<'submit' | 'restart' | null>(null);

  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
  }, []);

  const handleActionError = (err: unknown, fallback: string) => {
    if (err instanceof EdgeFunctionError && err.status === 409) {
      onExpired();
      return;
    }
    showToast(err instanceof Error ? err.message : fallback, 'danger');
  };

  // 단계 메타 로드
  useEffect(() => {
    singleplayApi
      .fetchStages()
      .then((rows) => {
        if (rows.length > 0) setStages(rows);
      })
      .catch((err) => showToast(err.message, 'danger'));
  }, [showToast]);

  // 로그인 시 유저 진행도 로드
  useEffect(() => {
    if (!profile) {
      setProgressMap({});
      setQuestions([]);
      setSolution(null);
      setGuessMap(new Map());
      return;
    }
    let active = true;
    singleplayApi
      .fetchProgressMap(profile.id, date)
      .then((map) => {
        if (!active) return;
        setProgressMap(map);
        const unlocked = Object.values(map).filter((row) => row.status !== 'locked');
        setCurrentStageId(Math.max(1, ...unlocked.map((row) => row.stage_id)));
      })
      .catch((err) => { if (active) showToast(err.message, 'danger'); });
    return () => { active = false; };
  }, [date, profile, showToast]);

  const currentStage = useMemo(
    () => stages.find((s) => s.id === currentStageId) ?? stages[0],
    [stages, currentStageId],
  );
  const currentProgress = progressMap[currentStageId] ?? null;
  const hasCompleteDraft = currentStage?.piece_ids.every((pieceId) => guessMap.has(pieceId)) ?? false;

  // 단계 변경 시 질문 기록, 임시저장, 종료된 경우 정답 로드
  useEffect(() => {
    setAnswerContent(null);
    setLastInPort(null);
    setLastOutPort(null);
    setHoveredEntry(null);
    setPinnedEntry(null);
    setSolution(null);
    setMode('beam');
    setBeamKind('beam-exit');
    setSelectedPieceId(currentStage?.piece_ids[0] ?? 'ruby');
    setSelRot(0);
    setSelFlip(false);

    if (!profile || !currentProgress) {
      setQuestions([]);
      setGuessMap(new Map());
      return;
    }

    const nextMap = new Map<PieceId, PiecePlacement>();
    for (const pl of currentProgress.draft_guess ?? []) {
      nextMap.set(pl.pieceId, pl);
    }
    setGuessMap(nextMap);

    let active = true;
    singleplayApi
      .fetchQuestions(currentProgress.id, currentProgress.attempt_no)
      .then((qs) => {
        if (!active) return;
        setQuestions(qs);
        const last = qs[qs.length - 1];
        if (last) {
          setLastInPort(last.port_id);
          setLastOutPort(last.kind === 'beam-exit' ? last.exit_id : null);
        }
      })
      .catch((err) => { if (active) showToast(err.message, 'danger'); });

    if (currentProgress.status === 'solved' || currentProgress.status === 'failed') {
      singleplayApi
        .revealSolution(date, currentStageId)
        .then((res) => { if (active) setSolution(res.solution); })
        .catch((err) => {
          if (active && err instanceof EdgeFunctionError && err.status === 409) onExpired();
        });
    }
    return () => { active = false; };
  }, [profile, currentProgress?.id, currentProgress?.attempt_no, currentStageId, currentStage, date, onExpired]);

  const isLocked = (stageId: number): boolean => {
    if (!profile) return stageId > 1;
    if (stageId === 1) return false;
    const p = progressMap[stageId];
    if (p && p.status !== 'locked') return false;
    const prev = progressMap[stageId - 1];
    return !(prev && (prev.status === 'solved' || prev.best_tries !== null));
  };

  const stageStatus = currentProgress?.status ?? (currentStageId === 1 ? 'playing' : 'locked');
  const maxWrong = currentStage?.max_wrong_guesses ?? MAX_WRONG_GUESSES;
  const wrongUsed = currentProgress?.attempt_wrong_guesses ?? 0;
  const remainingAttempts = Math.max(0, maxWrong - wrongUsed);
  const isOver = stageStatus === 'solved' || stageStatus === 'failed';
  const tries = currentProgress?.tries ?? 0;

  const solvedCount = useMemo(
    () =>
      Object.values(progressMap).filter((p) => p.status === 'solved' || p.best_tries !== null)
        .length,
    [progressMap],
  );

  // 임시저장 디바운스
  const scheduleDraftSave = useCallback(
    (nextMap: Map<PieceId, PiecePlacement>) => {
      if (!profile || !currentProgress || isOver) return;
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
      const list = [...nextMap.values()];
      setSavingDraft(true);
      draftTimerRef.current = setTimeout(async () => {
        try {
          await singleplayApi.saveDraft(currentProgress.id, currentProgress.attempt_no, list);
          setProgressMap((prev) => {
            const row = prev[currentStageId];
            if (row?.id !== currentProgress.id || row.attempt_no !== currentProgress.attempt_no) return prev;
            return { ...prev, [currentStageId]: { ...row, draft_guess: list } };
          });
        } catch {
          // silent fail
        } finally {
          setSavingDraft(false);
        }
      }, 450);
    },
    [profile, currentProgress, isOver, currentStageId],
  );

  const handlePortClick = async (portId: string) => {
    if (!profile) {
      setAuthModalOpen(true);
      return;
    }
    if (isOver || busy || mode !== 'beam') return;

    setBusy(true);
    setPinnedEntry(null);
    try {
      const res = await singleplayApi.askQuestion(date, currentStageId, beamKind, portId);
      setProgressMap((prev) => ({ ...prev, [currentStageId]: res.progress }));
      if (res.recorded) {
        setQuestions((prev) => [...prev, res.question]);
      }
      setLastInPort(portId);
      setLastOutPort(res.question.kind === 'beam-exit' ? res.question.exit_id : null);

      const q = res.question;
      const suffix = res.recorded ? '' : ' (이미 확인한 빛 단서예요. 행동 횟수는 늘지 않아요.)';
      if (q.absorbed) {
        setAnswerContent(
          <>
            <b>{q.port_id}</b>에서 비춘 빛은 흑요석에 흡수돼 <b style={{ color: 'var(--danger)' }}>사라졌어요.</b>
            {suffix}
          </>,
        );
      } else if (q.kind === 'beam-exit' && q.beam_color) {
        setAnswerContent(
          <>
            <span className="swatch" style={{ background: BEAM_FILL[q.beam_color] }} />
            <b>{q.port_id}</b>에 비춘 빛은 <b>{q.exit_id}</b>로 나왔어요. 빛의 색깔은{' '}
            <b>{BEAM_COLOR_KO[q.beam_color]}</b>이에요.{suffix}
          </>,
        );
      } else {
        setAnswerContent(
          <>
            <b>{q.port_id}</b>에 비춘 빛은 <b>{q.bounces}번</b> 반사됐어요.{suffix}
          </>,
        );
      }
    } catch (err) {
      handleActionError(err, '빛 단서를 확인하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const placeSelected = useCallback(
    (col: number, row: number, rot = selRot, flip = selFlip): boolean => {
      if (!profile) {
        setAuthModalOpen(true);
        return false;
      }
      if (isOver) return false;

      const cand: PiecePlacement = { pieceId: selectedPieceId, x: col, y: row, rot, flip };
      const others = [...guessMap.values()].filter((p) => p.pieceId !== selectedPieceId);
      const err = checkPlacement(cand, others);
      if (err) {
        setAnswerContent(err);
        return false;
      }

      const next = new Map(guessMap);
      next.set(selectedPieceId, cand);
      setGuessMap(next);
      setAnswerContent(null);
      scheduleDraftSave(next);
      return true;
    },
    [profile, setAuthModalOpen, isOver, selectedPieceId, selRot, selFlip, guessMap, scheduleDraftSave],
  );

  const handleSelectPiece = (id: PieceId) => {
    setSelectedPieceId(id);
    const cur = guessMap.get(id);
    setSelRot(cur?.rot ?? 0);
    setSelFlip(cur?.flip ?? false);
  };

  const handleRotate = useCallback(() => {
    const nextRot = ((selRot + 1) % 4) as Rotation;
    const cur = guessMap.get(selectedPieceId);
    if (cur) {
      if (placeSelected(cur.x, cur.y, nextRot, selFlip)) setSelRot(nextRot);
    } else {
      setSelRot(nextRot);
    }
  }, [selRot, guessMap, selectedPieceId, placeSelected, selFlip]);

  const handleFlip = useCallback(() => {
    const nextFlip = !selFlip;
    const cur = guessMap.get(selectedPieceId);
    if (cur) {
      if (placeSelected(cur.x, cur.y, selRot, nextFlip)) setSelFlip(nextFlip);
    } else {
      setSelFlip(nextFlip);
    }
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
      if (!cur) return;
      placeSelected(cur.x + dx, cur.y + dy);
    },
    [guessMap, selectedPieceId, placeSelected],
  );

  // 복원 설계도 모드 키보드 단축키
  useEffect(() => {
    if (mode !== 'design' || isOver || confirmKind) return;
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
      } else if (e.key === 'ArrowUp') {
        if (guessMap.has(selectedPieceId)) {
          e.preventDefault();
          handleNudge(0, -1);
        }
      } else if (e.key === 'ArrowDown') {
        if (guessMap.has(selectedPieceId)) {
          e.preventDefault();
          handleNudge(0, 1);
        }
      } else if (e.key === 'ArrowLeft') {
        if (guessMap.has(selectedPieceId)) {
          e.preventDefault();
          handleNudge(-1, 0);
        }
      } else if (e.key === 'ArrowRight') {
        if (guessMap.has(selectedPieceId)) {
          e.preventDefault();
          handleNudge(1, 0);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, isOver, confirmKind, guessMap, selectedPieceId, handleRotate, handleFlip, handleRemove, handleNudge]);

  const requestSubmit = () => {
    if (!profile) {
      setAuthModalOpen(true);
      return;
    }
    if (!hasCompleteDraft || isOver || busy) return;
    setConfirmKind('submit');
  };

  const executeSubmit = async () => {
    setConfirmKind(null);
    if (!profile || !hasCompleteDraft || isOver || busy) return;

    setBusy(true);
    try {
      const res = await singleplayApi.submitGuess(date, currentStageId, [...guessMap.values()]);
      const updatedMap = await singleplayApi.fetchProgressMap(profile.id, date);
      setProgressMap(updatedMap);

      if (res.isCorrect) {
        setSolution(res.solution ?? null);
        setAnswerContent(null);
        showToast(`🎉 ${currentStageId}단계 복원 성공!`, 'success');
      } else if (res.status === 'failed') {
        setSolution(res.solution ?? null);
        setAnswerContent(null);
        showToast('제출 기회를 모두 사용해 정답 배치가 공개됐어요.', 'danger');
      } else {
        setAnswerContent(
          `조각 배치가 달라요. 남은 제출 기회는 ${res.remainingAttempts}회예요. 빛 단서를 더 모아 설계도를 수정해 보세요.`,
        );
      }
    } catch (err) {
      handleActionError(err, '제출 처리에 실패했어요.');
    } finally {
      setBusy(false);
    }
  };

  const requestRestart = () => {
    if (!profile || busy) return;
    if (questions.length > 0 || guessMap.size > 0 || isOver) {
      setConfirmKind('restart');
    } else {
      executeRestart();
    }
  };

  const executeRestart = async () => {
    setConfirmKind(null);
    if (!profile || busy) return;
    setBusy(true);
    try {
      const res = await singleplayApi.restartStage(date, currentStageId);
      setProgressMap((prev) => ({ ...prev, [currentStageId]: res.progress }));
      setQuestions([]);
      setGuessMap(new Map());
      setSolution(null);
      setAnswerContent(null);
      setLastInPort(null);
      setLastOutPort(null);
      setHoveredEntry(null);
      setPinnedEntry(null);
      showToast(`${currentStageId}단계를 새로 시작했어요.`);
    } catch (err) {
      handleActionError(err, '다시 시작에 실패했어요.');
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    if (!profile) {
      setAuthModalOpen(true);
      return;
    }
    setBusy(true);
    try {
      const summaries: ShareStageSummary[] = stages.map((st) => {
        const rec = progressMap[st.id];
        return {
          stage: st.id,
          difficulty: st.difficulty,
          status: rec?.status ?? (st.id === 1 ? 'playing' : 'locked'),
          tries: rec?.best_tries ?? rec?.tries ?? 0,
        };
      });
      const shortCode = await shareApi.createSnapshot(profile.id, profile.nickname, summaries, date);
      const shareUrl = `${window.location.origin}/s/${shortCode}`;
      const text = buildKakaoShareText(summaries, shareUrl, profile.nickname, date);

      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          await navigator.share({ title: '쏘라파 글라스 - 나의 복원 기록', text });
          showToast('복원 기록을 공유했어요!', 'success');
          return;
        } catch {
          // 클립보드 복사로 폴백
        }
      }
      await navigator.clipboard.writeText(text);
      showToast('복원 기록이 복사됐어요. 카카오톡에 붙여넣어 공유하세요!', 'success');
    } catch {
      showToast('공유에 실패했어요. 다시 시도해 주세요.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const portMarkers = useMemo(() => {
    const map: Record<string, PortMarkerInfo> = {};
    for (const q of questions) {
      const prev = map[q.port_id] ?? {};
      map[q.port_id] = {
        ...prev,
        askedExit: prev.askedExit || q.kind === 'beam-exit',
        askedBounce: prev.askedBounce || q.kind === 'beam-bounce',
        color: q.kind === 'beam-exit' ? q.beam_color : prev.color,
        exitId: q.kind === 'beam-exit' ? q.exit_id : prev.exitId,
        bounces: q.kind === 'beam-bounce' ? q.bounces : prev.bounces,
        absorbed: prev.absorbed || q.absorbed,
      };
    }
    return map;
  }, [questions]);

  const logEntries: LightLogEntry[] = useMemo(
    () =>
      questions.map((q, idx) => ({
        id: q.id,
        index: idx + 1,
        kind: q.kind,
        portId: q.port_id,
        exitId: q.exit_id,
        beamColor: q.beam_color,
        bounces: q.bounces,
        absorbed: q.absorbed,
      })),
    [questions],
  );

  const activeHighlight = hoveredEntry ?? pinnedEntry;

  const hintText = mode === 'beam' ? BEAM_QUESTION_HINTS[beamKind] : RESTORATION_DESIGN_HINT;

  return (
    <div className="app-shell-wide space-y-4">
      {/* 상단 타이틀 & 소개 */}
      <div>
        <h1 className="app-title">
          <span className="sub">쏘라파 글라스</span>
          오늘의 챌린지
        </h1>
        <p className="intro" style={{ marginBottom: 0 }}>
          {RESTORATION_GOAL}
        </p>
        <p className="hint"><time dateTime={date}>{date}</time> · 한국 시간 자정에 새 문제 10개가 열려요.</p>
      </div>

      {/* 비로그인 안내 배너 */}
      {!authLoading && !profile && (
        <div
          className="answer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span>
            로그인하면 10단계 진행 기록과 복원 설계도가 계정에 저장돼요.
          </span>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="sg-btn primary shrink-0"
          >
            로그인 / 간편 가입
          </button>
        </div>
      )}

      {/* 10단계 선택 패널 */}
      <section className="sg-panel space-y-3" aria-label="단계 선택">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>
            단계 선택{' '}
            <span className="tabular-nums" style={{ color: 'var(--accent)' }}>
              ({solvedCount}/10 완료)
            </span>
          </span>
          <div className="flex items-center gap-3 flex-wrap" style={{ fontSize: 13, color: 'var(--muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: 'var(--ok)' }} />
              {DIFFICULTY_KO.easy}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: 'var(--warn)' }} />
              {DIFFICULTY_KO.medium}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: 'var(--danger)' }} />
              {DIFFICULTY_KO.hard}
            </span>
            <span className="inline-flex items-center gap-1">
              <span style={{ color: 'var(--accent)' }}>✦</span> 확장 조각
            </span>
          </div>
        </div>

        <div className="stages">
          {stages.map((st) => {
            const locked = isLocked(st.id);
            const rec = progressMap[st.id];
            const isCurrent = st.id === currentStageId;
            const statusClass =
              !locked && rec?.status === 'solved'
                ? ' solved'
                : !locked && rec?.status === 'failed'
                  ? ' failed'
                  : '';
            const diffColor =
              st.difficulty === 'easy'
                ? 'var(--ok)'
                : st.difficulty === 'medium'
                  ? 'var(--warn)'
                  : 'var(--danger)';
            const mark = locked
              ? '🔒'
              : rec?.status === 'solved'
                ? `✓ ${rec.best_tries ?? rec.tries}회`
                : rec?.status === 'failed'
                  ? '✗ 실패'
                  : rec?.tries
                    ? `${rec.tries}회`
                    : '도전';

            return (
              <button
                key={st.id}
                type="button"
                className={`${isCurrent ? 'on' : ''}${statusClass}`}
                disabled={locked}
                onClick={() => setCurrentStageId(st.id)}
              >
                <span
                  className="stage-diff-dot"
                  style={{ background: isCurrent ? 'var(--accent-ink)' : diffColor }}
                />
                {st.mode !== 'basic' && (
                  <span
                    className="stage-exp-dot"
                    style={{ color: isCurrent ? 'var(--accent-ink)' : 'var(--accent)' }}
                    title={MODE_KO[st.mode]}
                  >
                    ✦
                  </span>
                )}
                <span>{st.id}단계</span>
                <span className="st tabular-nums">{mark}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 메인 2열 워크스페이스 (데스크톱: 좌 보드/팔레트, 우 기록/공유) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* 좌측(7cols): 상태바 + 탭 + 보드 + 설계도 트레이 */}
        <div className="lg:col-span-7 space-y-3.5">
          {/* 현재 단계 상태 바 */}
          <div className="sg-panel stage-status">
            <div className="stage-status-content">
              <p className="stage-title">
                <span>{currentStage.id}단계</span>
                <span className="diff">{DIFFICULTY_KO[currentStage.difficulty]}</span>
                <span className="stage-status-mode">{MODE_KO[currentStage.mode]}</span>
              </p>

              <div className="stage-status-metrics tabular-nums">
                <span className="stage-status-metric">
                  행동 횟수 <b>{tries}회</b>
                </span>
                <span
                  className="stage-status-metric"
                  title={`남은 제출 기회 ${remainingAttempts}/${maxWrong}회`}
                >
                  제출 기회
                  <span className="sr-only">{remainingAttempts}/{maxWrong}회 남음</span>
                  <span className="stage-status-hearts" aria-hidden="true">
                    {Array.from({ length: maxWrong }, (_, i) => (
                      <Heart
                        key={i}
                        size={14}
                        fill={i < remainingAttempts ? 'var(--danger)' : 'transparent'}
                        style={{
                          color: i < remainingAttempts ? 'var(--danger)' : 'var(--line-strong)',
                        }}
                      />
                    ))}
                  </span>
                </span>
                {savingDraft && <span role="status">임시저장 중...</span>}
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
              <button
                type="button"
                className="sg-btn"
                disabled={!profile || busy}
                onClick={requestRestart}
                aria-label="다시 시작"
                title="다시 시작"
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>다시 시작</span>
              </button>
            </div>
          </div>

          {/* 메인 탭 */}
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
              <PencilRuler className="w-4 h-4" /> {RESTORATION_DESIGN} ({guessMap.size}/
              {currentStage.piece_ids.length})
            </button>
          </div>

          {!isOver && (
            <button type="button" className="submit" disabled={busy || !hasCompleteDraft} onClick={requestSubmit}>
              {busy
                ? '채점 중...'
                : `복원 설계도 제출 (남은 제출 기회 ${remainingAttempts}/${maxWrong}회)`}
            </button>
          )}

          {/* 빛 단서 선택 */}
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

          {/* 안내 문구 */}
          <p className="hint">{hintText}</p>

          {/* 답변 박스 */}
          {answerContent && <div className="answer">{answerContent}</div>}

          {/* 창틀 보드 */}
          <BoardCanvas
            guessPieces={[...guessMap.values()]}
            solutionPieces={solution}
            selectedPieceId={selectedPieceId}
            selRot={selRot}
            selFlip={selFlip}
            mode={mode}
            showGuides={showGuides}
            portMarkers={portMarkers}
            lastInPort={lastInPort}
            lastOutPort={lastOutPort}
            highlightedInPort={activeHighlight?.portId ?? null}
            highlightedOutPort={
              activeHighlight?.kind === 'beam-exit' ? (activeHighlight.exitId ?? null) : null
            }
            disabledPorts={isOver || busy}
            disabledCells={mode !== 'design' || isOver || busy}
            onPortClick={handlePortClick}
            onCellClick={(c, r) => placeSelected(c, r)}
          />

          {/* 결과 박스 */}
          {isOver && (
            <div className={`result ${stageStatus === 'solved' ? 'win' : 'lose'} space-y-3`}>
              <div>
                {stageStatus === 'solved' ? (
                  <>
                    🎉 <b>{currentStageId}단계 복원 성공!</b> 행동 횟수는 {tries}회예요.{' '}
                    {currentStageId < 10 ? '다음 단계가 열렸어요.' : '모든 단계를 완료했어요!'}
                  </>
                ) : (
                  <>
                    💔 <b>{currentStageId}단계 복원 실패…</b> 행동 횟수는 {tries}회예요. 점선으로 표시된
                    조각이 정답 배치예요. 다시 시작할 수 있어요.
                  </>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {stageStatus === 'solved' && currentStageId < 10 && (
                  <button
                    type="button"
                    className="sg-btn primary flex-1"
                    onClick={() => setCurrentStageId(currentStageId + 1)}
                  >
                    다음 단계로 ({currentStageId + 1}단계) →
                  </button>
                )}
                <button
                  type="button"
                  className="sg-btn flex-1"
                  disabled={busy}
                  onClick={requestRestart}
                >
                  <RotateCcw className="w-4 h-4" /> 다시 시작
                </button>
              </div>
            </div>
          )}

          {/* 설계도 팔레트 */}
          {mode === 'design' && !isOver && (
            <PieceTray
              pieceIds={currentStage.piece_ids}
              guessMap={guessMap}
              selectedPieceId={selectedPieceId}
              selRot={selRot}
              selFlip={selFlip}
              disabled={busy}
              onSelectPiece={handleSelectPiece}
              onRotate={handleRotate}
              onFlip={handleFlip}
              onRemove={handleRemove}
              onNudge={handleNudge}
            />
          )}
        </div>

        {/* 우측(5cols): 빛 단서 + 창틀 표시 안내 + 기록 공유 */}
        <div className="lg:col-span-5 space-y-3.5">
          <LightLogPanel
            entries={logEntries}
            activeEntryId={activeHighlight?.id ?? null}
            onHoverEntry={setHoveredEntry}
            onSelectEntry={(entry) =>
              setPinnedEntry((cur) => (cur?.id === entry.id ? null : entry))
            }
          />

          {/* 빛 단서 표시 안내 */}
          <div className="sg-panel" style={{ padding: '12px 14px', fontSize: 13.5, color: 'var(--muted)' }}>
            <b style={{ color: 'var(--ink)' }}>빛 단서 표시</b>{' '}
            빛을 비춘 위치에는{' '}
            <span
              className="swatch"
              style={{
                background: BEAM_FILL.purple,
                width: 12,
                height: 12,
                borderRadius: 999,
                margin: '0 3px',
                verticalAlign: -1,
              }}
            />
            색깔 점, 반사 횟수, 또는 빛이 흑요석에 흡수됐음을 알리는{' '}
            <b style={{ color: 'var(--danger)' }}>✕</b> 표시가 남아요.
          </div>

          {/* 기록 공유 카드 */}
          <div className="sg-panel space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>
                나의 복원 기록 공유
              </span>
              <span className="tabular-nums" style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--accent)' }}>
                {solvedCount}/10 완료
              </span>
            </div>
            <button
              type="button"
              className="sg-btn kakao w-full"
              style={{ padding: '11px 14px', fontSize: 15 }}
              disabled={busy}
              onClick={handleShare}
            >
              <Share2 className="w-4 h-4" /> 카카오톡 / 링크로 기록 공유
            </button>
          </div>
        </div>
      </div>

      {/* 확인 모달 (제출 / 다시 시작) */}
      <ConfirmDialog
        open={confirmKind === 'submit'}
        title="복원 설계도를 제출할까요?"
        description={
          remainingAttempts <= 1
            ? '마지막 제출 기회예요. 조각 배치가 다르면 복원에 실패하고 정답 배치가 공개돼요.'
            : `남은 제출 기회는 ${remainingAttempts}/${maxWrong}회예요. 조각 배치가 다르면 빛 단서를 더 모아 다시 제출할 수 있어요.`
        }
        confirmLabel="제출하기"
        onConfirm={executeSubmit}
        onCancel={() => setConfirmKind(null)}
      />

      <ConfirmDialog
        open={confirmKind === 'restart'}
        title={`${currentStageId}단계를 다시 시작할까요?`}
        description="현재 도전에서 확인한 빛 단서와 복원 설계도가 초기화돼요. 최소 행동 횟수 기록은 유지돼요."
        confirmLabel="다시 시작"
        danger
        onConfirm={executeRestart}
        onCancel={() => setConfirmKind(null)}
      />
    </div>
  );
}
