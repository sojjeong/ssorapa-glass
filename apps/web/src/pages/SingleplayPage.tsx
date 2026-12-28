import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BEAM_COLOR_HEX,
  BEAM_COLOR_KO,
  DIFFICULTY_KO,
  MODE_KO,
  checkPlacement,
  type PieceId,
  type PiecePlacement,
  type QuestionKind,
  type Rotation,
} from '@ssorapa/game-engine';
import { buildKakaoShareText, type ShareStageSummary } from '@ssorapa/shared';
import {
  Check,
  Eye,
  Flashlight,
  Grid,
  Heart,
  Lock,
  PencilRuler,
  RotateCcw,
  Share2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { BoardCanvas, type PortMarkerInfo } from '../components/BoardCanvas';
import { LightLogPanel, type LightLogEntry } from '../components/LightLogPanel';
import { PieceTray } from '../components/PieceTray';
import {
  shareApi,
  singleplayApi,
  type StageProgressRow,
  type StageQuestionRow,
  type StageRow,
} from '../services/api';
import { useAppStore } from '../store/useAppStore';

export function SingleplayPage() {
  const { profile, authLoading, setAuthModalOpen, showToast } = useAppStore();

  const [stages, setStages] = useState<StageRow[]>([]);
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

  const [lastBanner, setLastBanner] = useState<{
    text: string;
    tone: 'info' | 'success' | 'danger';
  } | null>(null);
  const [lastInPort, setLastInPort] = useState<string | null>(null);
  const [lastOutPort, setLastOutPort] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 스테이지 메타 로드
  useEffect(() => {
    singleplayApi
      .fetchStages()
      .then((rows) => setStages(rows))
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
    singleplayApi
      .fetchProgressMap(profile.id)
      .then((map) => {
        setProgressMap(map);
        const startStage =
          profile.current_stage >= 1 &&
          profile.current_stage <= 10 &&
          (profile.current_stage === 1 || map[profile.current_stage]?.status !== 'locked')
            ? profile.current_stage
            : 1;
        setCurrentStageId(startStage);
      })
      .catch((err) => showToast(err.message, 'danger'));
  }, [profile, showToast]);

  const currentStage = useMemo(
    () => stages.find((s) => s.id === currentStageId) ?? null,
    [stages, currentStageId],
  );
  const currentProgress = progressMap[currentStageId] ?? null;

  // 스테이지 변경 시 질문 기록, 임시저장, 종료된 경우 정답 로드
  useEffect(() => {
    setLastBanner(null);
    setLastInPort(null);
    setLastOutPort(null);
    setSolution(null);
    setMode('beam');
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

    singleplayApi
      .fetchQuestions(currentProgress.id, currentProgress.attempt_no)
      .then((qs) => {
        setQuestions(qs);
        const last = qs[qs.length - 1];
        if (last) {
          setLastInPort(last.port_id);
          setLastOutPort(last.kind === 'beam-exit' ? last.exit_id : null);
        }
      })
      .catch((err) => showToast(err.message, 'danger'));

    if (currentProgress.status === 'solved' || currentProgress.status === 'failed') {
      singleplayApi
        .revealSolution(currentStageId)
        .then((res) => setSolution(res.solution))
        .catch(() => {});
    }
  }, [profile, currentProgress?.id, currentProgress?.attempt_no, currentStageId, currentStage]);

  const isLocked = (stageId: number): boolean => {
    if (!profile) return stageId > 1;
    if (stageId === 1) return false;
    const p = progressMap[stageId];
    if (p && p.status !== 'locked') return false;
    const prev = progressMap[stageId - 1];
    return !(prev && (prev.status === 'solved' || prev.best_tries !== null));
  };

  const stageStatus = currentProgress?.status ?? (currentStageId === 1 ? 'playing' : 'locked');
  const maxWrong = currentStage?.max_wrong_guesses ?? 3;
  const wrongUsed = currentProgress?.attempt_wrong_guesses ?? 0;
  const remainingAttempts = Math.max(0, maxWrong - wrongUsed);
  const isOver = stageStatus === 'solved' || stageStatus === 'failed';

  // 임시저장 디바운스
  const scheduleDraftSave = (nextMap: Map<PieceId, PiecePlacement>) => {
    if (!profile || !currentProgress || isOver) return;
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    const list = [...nextMap.values()];
    setSavingDraft(true);
    draftTimerRef.current = setTimeout(async () => {
      try {
        await singleplayApi.saveDraft(profile.id, currentStageId, list);
        setProgressMap((prev) => ({
          ...prev,
          [currentStageId]: { ...prev[currentStageId], draft_guess: list },
        }));
      } catch {
        // silent fail
      } finally {
        setSavingDraft(false);
      }
    }, 500);
  };

  const handlePortClick = async (portId: string) => {
    if (!profile) {
      setAuthModalOpen(true);
      return;
    }
    if (isOver || busy) return;
    if (mode !== 'beam') setMode('beam');

    setBusy(true);
    try {
      const res = await singleplayApi.askQuestion(currentStageId, beamKind, portId);
      setProgressMap((prev) => ({ ...prev, [currentStageId]: res.progress }));
      if (res.recorded) {
        setQuestions((prev) => [...prev, res.question]);
      }
      setLastInPort(portId);
      setLastOutPort(res.question.kind === 'beam-exit' ? res.question.exit_id : null);

      const q = res.question;
      const suffix = res.recorded ? '' : ' (재질문 — 트라이 미증가)';
      if (q.absorbed) {
        setLastBanner({
          text: `${q.port_id}번에서 비춘 빛은 흑요석에 흡수되어 소멸되었습니다.${suffix}`,
          tone: 'info',
        });
      } else if (q.kind === 'beam-exit' && q.beam_color) {
        setLastBanner({
          text: `${q.port_id} → ${q.exit_id} 출구 · ${BEAM_COLOR_KO[q.beam_color]} 빛${suffix}`,
          tone: 'info',
        });
      } else {
        setLastBanner({
          text: `${q.port_id}번에서 비춘 빛은 총 ${q.bounces}번 반사되었습니다.${suffix}`,
          tone: 'info',
        });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '질문 처리에 실패했습니다.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const placeSelected = (col: number, row: number, rot = selRot, flip = selFlip): boolean => {
    if (!profile) {
      setAuthModalOpen(true);
      return false;
    }
    if (isOver) return false;

    const cand: PiecePlacement = { pieceId: selectedPieceId, x: col, y: row, rot, flip };
    const others = [...guessMap.values()].filter((p) => p.pieceId !== selectedPieceId);
    const err = checkPlacement(cand, others);
    if (err) {
      setLastBanner({ text: err, tone: 'danger' });
      return false;
    }

    const next = new Map(guessMap);
    next.set(selectedPieceId, cand);
    setGuessMap(next);
    setLastBanner(null);
    scheduleDraftSave(next);
    return true;
  };

  const handleSelectPiece = (id: PieceId) => {
    setSelectedPieceId(id);
    const cur = guessMap.get(id);
    setSelRot(cur?.rot ?? 0);
    setSelFlip(cur?.flip ?? false);
  };

  const handleRotate = () => {
    const nextRot = ((selRot + 1) % 4) as Rotation;
    const cur = guessMap.get(selectedPieceId);
    if (cur) {
      if (placeSelected(cur.x, cur.y, nextRot, selFlip)) setSelRot(nextRot);
    } else {
      setSelRot(nextRot);
    }
  };

  const handleFlip = () => {
    const nextFlip = !selFlip;
    const cur = guessMap.get(selectedPieceId);
    if (cur) {
      if (placeSelected(cur.x, cur.y, selRot, nextFlip)) setSelFlip(nextFlip);
    } else {
      setSelFlip(nextFlip);
    }
  };

  const handleRemove = () => {
    const next = new Map(guessMap);
    next.delete(selectedPieceId);
    setGuessMap(next);
    scheduleDraftSave(next);
  };

  const handleNudge = (dx: number, dy: number) => {
    const cur = guessMap.get(selectedPieceId);
    if (!cur) return;
    placeSelected(cur.x + dx, cur.y + dy);
  };

  const handleSubmit = async () => {
    if (!profile) {
      setAuthModalOpen(true);
      return;
    }
    if (!currentStage || isOver || busy) return;
    if (guessMap.size < currentStage.piece_ids.length) {
      setLastBanner({
        text: `아직 ${currentStage.piece_ids.length - guessMap.size}조각이 배치되지 않았습니다.`,
        tone: 'danger',
      });
      return;
    }

    setBusy(true);
    try {
      const res = await singleplayApi.submitGuess(currentStageId, [...guessMap.values()]);
      const updatedMap = await singleplayApi.fetchProgressMap(profile.id);
      setProgressMap(updatedMap);

      if (res.isCorrect) {
        setSolution(res.solution ?? null);
        setLastBanner({
          text: `🎉 ${currentStageId}단계 복원 성공! (${res.progress.tries}트라이)`,
          tone: 'success',
        });
        showToast(`${currentStageId}단계를 복원했습니다!`, 'success');
      } else if (res.status === 'failed') {
        setSolution(res.solution ?? null);
        setLastBanner({
          text: `3회 제출 기회를 모두 사용했습니다. 보드 위 점선이 정답 배치입니다.`,
          tone: 'danger',
        });
      } else {
        setLastBanner({
          text: `오답입니다! 남은 제출 기회: ${res.remainingAttempts}회 (추리를 계속할 수 있습니다)`,
          tone: 'danger',
        });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '제출 처리에 실패했습니다.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleRestart = async () => {
    if (!profile || busy) return;
    if (!confirm('이 단계를 새 시도로 다시 시작할까요? 현재 질문 기록과 오답 횟수가 초기화됩니다.')) {
      return;
    }
    setBusy(true);
    try {
      const res = await singleplayApi.restartStage(currentStageId);
      setProgressMap((prev) => ({ ...prev, [currentStageId]: res.progress }));
      setQuestions([]);
      setGuessMap(new Map());
      setSolution(null);
      setLastBanner(null);
      setLastInPort(null);
      setLastOutPort(null);
      showToast(`${currentStageId}단계 새 시도를 시작했습니다.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '다시 시작에 실패했습니다.', 'danger');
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
      const shortCode = await shareApi.createSnapshot(profile.id, profile.nickname, summaries);
      const shareUrl = `${window.location.origin}/s/${shortCode}`;
      const text = buildKakaoShareText(summaries, shareUrl, profile.nickname);

      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          await navigator.share({ title: '쏘라파 글라스 — 나의 복원 기록', text });
          showToast('기록을 공유했습니다!', 'success');
          return;
        } catch {
          // fallback to clipboard
        }
      }
      await navigator.clipboard.writeText(text);
      showToast('복원 기록과 공유 링크가 복사되었습니다! 카카오톡에 붙여넣어 보세요.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '공유 생성에 실패했습니다.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  // 포트 마커 계산
  const portMarkers = useMemo(() => {
    const map: Record<string, PortMarkerInfo> = {};
    for (const q of questions) {
      const prev = map[q.port_id] ?? {};
      map[q.port_id] = {
        ...prev,
        askedExit: prev.askedExit || q.kind === 'beam-exit',
        askedBounce: prev.askedBounce || q.kind === 'beam-bounce',
        color: q.kind === 'beam-exit' ? q.beam_color : prev.color,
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

  const solvedCount = useMemo(
    () => Object.values(progressMap).filter((p) => p.status === 'solved' || p.best_tries !== null).length,
    [progressMap],
  );

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-5 py-4 space-y-4">
      {/* 비로그인 안내 배너 */}
      {!authLoading && !profile && (
        <div
          className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ borderColor: 'var(--accent-gold)' }}
        >
          <div>
            <h2 className="font-display font-bold text-base">
              대성당 스테인드글라스 복원을 시작하세요
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              아이디와 닉네임만으로 간편 가입하면 10단계 진행 기록, 추리 시트 임시저장, 실시간 멀티플레이가 계정에 저장됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="btn-primary px-4 py-2 rounded-xl text-sm font-bold shrink-0"
          >
            로그인 / 간편 가입
          </button>
        </div>
      )}

      {/* 10단계 스테이지 선택 바 */}
      <section className="surface-card p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
            싱글플레이 10단계 복원 ({solvedCount}/10 완료)
          </span>
          <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" /> 쉬움
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500" /> 중간
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-600" /> 어려움
            </span>
          </div>
        </div>
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {stages.map((st) => {
            const locked = isLocked(st.id);
            const rec = progressMap[st.id];
            const active = st.id === currentStageId;
            const status = locked ? 'locked' : rec?.status ?? 'playing';
            const diffDot =
              st.difficulty === 'easy'
                ? '#2E7D5B'
                : st.difficulty === 'medium'
                  ? '#B88B36'
                  : '#B93838';

            return (
              <button
                key={st.id}
                type="button"
                disabled={locked}
                onClick={() => setCurrentStageId(st.id)}
                className="relative flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-xs transition-all disabled:opacity-45"
                style={{
                  backgroundColor: active ? 'var(--bg-board-hover)' : 'var(--bg-subtle)',
                  borderColor: active
                    ? 'var(--accent-primary)'
                    : status === 'failed'
                      ? 'var(--status-danger)'
                      : status === 'solved'
                        ? 'var(--status-success)'
                        : 'var(--border-subtle)',
                  boxShadow: active ? '0 0 0 1px var(--accent-primary)' : undefined,
                }}
              >
                <span
                  className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: diffDot }}
                />
                {st.mode !== 'basic' && (
                  <Sparkles
                    className="absolute top-1 right-1 w-2.5 h-2.5"
                    style={{ color: 'var(--accent-gold)' }}
                  />
                )}
                <span className="font-bold tabular-nums">{st.id}단계</span>
                <span className="text-[10px] mt-0.5 tabular-nums flex items-center gap-0.5" style={{ color: 'var(--text-muted)' }}>
                  {locked ? (
                    <Lock className="w-2.5 h-2.5" />
                  ) : status === 'solved' ? (
                    <span className="inline-flex items-center gap-0.5 font-semibold" style={{ color: 'var(--status-success)' }}>
                      <Check className="w-2.5 h-2.5" />
                      {rec?.best_tries ?? rec?.tries}회
                    </span>
                  ) : status === 'failed' ? (
                    <span className="inline-flex items-center gap-0.5 font-semibold" style={{ color: 'var(--status-danger)' }}>
                      <XCircle className="w-2.5 h-2.5" /> 실패
                    </span>
                  ) : (
                    `${rec?.tries ?? 0}트라이`
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 메인 2열(데스크톱 60:40) / 단일 스택(모바일) 레이아웃 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* 좌측(60% → 7cols): 헤더 메타 + 10x8 창틀 보드 + 조각 팔레트 */}
        <div className="lg:col-span-7 space-y-3">
          {currentStage && (
            <div className="surface-card px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-base sm:text-lg font-bold">
                    {currentStage.id}단계 · {currentStage.title}
                  </h1>
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent-gold)' }}
                  >
                    {DIFFICULTY_KO[currentStage.difficulty]} · {MODE_KO[currentStage.mode]}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  <span className="tabular-nums">
                    트라이 <strong style={{ color: 'var(--text-primary)' }}>{currentProgress?.tries ?? 0}</strong>회
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    제출 기회
                    {Array.from({ length: maxWrong }, (_, i) => (
                      <Heart
                        key={i}
                        className="w-3.5 h-3.5"
                        fill={i < remainingAttempts ? 'var(--status-danger)' : 'transparent'}
                        style={{
                          color:
                            i < remainingAttempts ? 'var(--status-danger)' : 'var(--border-strong)',
                        }}
                      />
                    ))}
                  </span>
                  {savingDraft && <span>임시저장 중...</span>}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGuides((v) => !v)}
                  className="btn-subtle px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1"
                  title="45° 대각선 가이드 토글"
                >
                  <Grid className="w-3.5 h-3.5" /> 45° 가이드
                </button>
                <button
                  type="button"
                  disabled={!profile || busy}
                  onClick={handleRestart}
                  className="btn-subtle px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> 다시 시작
                </button>
              </div>
            </div>
          )}

          {/* 모드 전환 세그먼트 */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl surface-card">
            <button
              type="button"
              onClick={() => setMode('beam')}
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors"
              style={{
                backgroundColor: mode === 'beam' ? 'var(--accent-primary)' : 'transparent',
                color: mode === 'beam' ? 'var(--text-inverse)' : 'var(--text-secondary)',
              }}
            >
              <Flashlight className="w-4 h-4" /> 랜턴 비추기
            </button>
            <button
              type="button"
              onClick={() => setMode('design')}
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors"
              style={{
                backgroundColor: mode === 'design' ? 'var(--accent-primary)' : 'transparent',
                color: mode === 'design' ? 'var(--text-inverse)' : 'var(--text-secondary)',
              }}
            >
              <PencilRuler className="w-4 h-4" /> 복원 설계도 ({guessMap.size}/{currentStage?.piece_ids.length ?? 5})
            </button>
          </div>

          {mode === 'beam' && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setBeamKind('beam-exit')}
                className="py-2 px-3 rounded-xl text-xs font-semibold border transition-colors"
                style={{
                  backgroundColor: beamKind === 'beam-exit' ? 'var(--bg-board-hover)' : 'var(--bg-surface)',
                  borderColor: beamKind === 'beam-exit' ? 'var(--accent-gold)' : 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                ① 나가는 위치·색 묻기
              </button>
              <button
                type="button"
                onClick={() => setBeamKind('beam-bounce')}
                className="py-2 px-3 rounded-xl text-xs font-semibold border transition-colors"
                style={{
                  backgroundColor: beamKind === 'beam-bounce' ? 'var(--bg-board-hover)' : 'var(--bg-surface)',
                  borderColor: beamKind === 'beam-bounce' ? 'var(--accent-gold)' : 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                ② 반사 횟수 묻기
              </button>
            </div>
          )}

          {/* 결과/피드백 배너 */}
          {lastBanner && (
            <div
              className="px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border"
              style={{
                backgroundColor:
                  lastBanner.tone === 'success'
                    ? 'var(--status-success-bg)'
                    : lastBanner.tone === 'danger'
                      ? 'var(--status-danger-bg)'
                      : 'var(--bg-surface)',
                borderColor:
                  lastBanner.tone === 'success'
                    ? 'var(--status-success)'
                    : lastBanner.tone === 'danger'
                      ? 'var(--status-danger)'
                      : 'var(--accent-gold)',
                color:
                  lastBanner.tone === 'success'
                    ? 'var(--status-success)'
                    : lastBanner.tone === 'danger'
                      ? 'var(--status-danger)'
                      : 'var(--text-primary)',
              }}
            >
              {lastBanner.text}
            </div>
          )}

          {/* 10x8 창틀 보드 */}
          <BoardCanvas
            guessPieces={[...guessMap.values()]}
            solutionPieces={solution}
            selectedPieceId={selectedPieceId}
            mode={mode}
            showGuides={showGuides}
            portMarkers={portMarkers}
            lastInPort={lastInPort}
            lastOutPort={lastOutPort}
            disabledPorts={isOver || busy}
            disabledCells={mode !== 'design' || isOver || busy}
            onPortClick={handlePortClick}
            onCellClick={(c, r) => placeSelected(c, r)}
          />

          {/* 설계도 배치 팔레트 및 제출 */}
          {currentStage && (mode === 'design' || isOver) && (
            <div className="space-y-2.5">
              {!isOver && (
                <>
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
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSubmit}
                    className="btn-primary w-full py-3 rounded-xl text-sm font-bold disabled:opacity-50"
                  >
                    {busy
                      ? '채점 중...'
                      : `복원 설계도 제출 (남은 기회 ${remainingAttempts}/${maxWrong})`}
                  </button>
                </>
              )}

              {isOver && (
                <div className="surface-card p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-base flex items-center gap-1.5">
                      <Eye className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                      {stageStatus === 'solved'
                        ? `${currentStageId}단계 복원 완료!`
                        : `${currentStageId}단계 도전 실패 — 정답 공개됨`}
                    </span>
                    <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      최소 트라이: {currentProgress?.best_tries ?? '-'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {stageStatus === 'solved' && currentStageId < 10 && (
                      <button
                        type="button"
                        onClick={() => setCurrentStageId(currentStageId + 1)}
                        className="btn-primary flex-1 py-2.5 px-4 rounded-xl text-sm font-bold"
                      >
                        다음 단계로 ({currentStageId + 1}단계) →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="btn-subtle flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold"
                    >
                      다시 도전하기
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 우측(40% → 5cols): 채광 기록표 + 미니 혼합표 + 카카오톡 공유 */}
        <div className="lg:col-span-5 space-y-3">
          <LightLogPanel entries={logEntries} />

          <div className="surface-card p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                나의 복원 기록 공유
              </span>
              <span className="text-xs tabular-nums" style={{ color: 'var(--accent-gold)' }}>
                {solvedCount}/10 완료
              </span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleShare}
              className="btn-kakao w-full py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition-transform active:scale-98"
            >
              <Share2 className="w-4 h-4" />
              카카오톡으로 기록 공유
            </button>
          </div>

          {/* 최근 출구 색 시각 요약 (색각 보조) */}
          {questions.length > 0 && (
            <div className="surface-card p-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                포트 색상 표시 안내:{' '}
              </span>
              이미 질문한 포트 우상단에 결과 색 점(
              <span
                className="inline-block w-2.5 h-2.5 rounded-full align-middle mx-0.5"
                style={{ backgroundColor: BEAM_COLOR_HEX.purple }}
              />
              ) 또는 흑요석 소멸(✕)이 표시됩니다.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
