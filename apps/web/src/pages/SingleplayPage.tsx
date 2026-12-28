import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BEAM_COLOR_HEX,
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
import { BoardCanvas, type PortMarkerInfo } from '../components/BoardCanvas';
import { LightLogPanel, type LightLogEntry } from '../components/LightLogPanel';
import { PieceTray } from '../components/PieceTray';
import { RulesDetails } from '../components/RulesDetails';
import {
  shareApi,
  singleplayApi,
  type StageProgressRow,
  type StageQuestionRow,
  type StageRow,
} from '../services/api';
import { useAppStore } from '../store/useAppStore';

const FALLBACK_STAGES: StageRow[] = STATIC_STAGES.map((st) => ({
  id: st.id,
  title: st.title,
  difficulty: st.difficulty,
  mode: st.mode,
  piece_ids: [...MODE_PIECE_IDS[st.mode]],
  max_wrong_guesses: MAX_WRONG_GUESSES,
}));

export function SingleplayPage() {
  const { profile, authLoading, setAuthModalOpen, showToast } = useAppStore();

  const [stages, setStages] = useState<StageRow[]>(FALLBACK_STAGES);
  const [progressMap, setProgressMap] = useState<Record<number, StageProgressRow>>({});
  const [currentStageId, setCurrentStageId] = useState<number>(1);
  const [questions, setQuestions] = useState<StageQuestionRow[]>([]);
  const [solution, setSolution] = useState<PiecePlacement[] | null>(null);

  const [mode, setMode] = useState<'beam' | 'design'>('beam');
  const [beamKind, setBeamKind] = useState<QuestionKind>('beam-exit');

  const [guessMap, setGuessMap] = useState<Map<PieceId, PiecePlacement>>(new Map());
  const [selectedPieceId, setSelectedPieceId] = useState<PieceId>('ruby');
  const [selRot, setSelRot] = useState<Rotation>(0);
  const [selFlip, setSelFlip] = useState(false);

  const [answerContent, setAnswerContent] = useState<ReactNode | null>(null);
  const [lastInPort, setLastInPort] = useState<string | null>(null);
  const [lastOutPort, setLastOutPort] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 스테이지 메타 로드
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
    () => stages.find((s) => s.id === currentStageId) ?? stages[0],
    [stages, currentStageId],
  );
  const currentProgress = progressMap[currentStageId] ?? null;

  // 스테이지 변경 시 질문 기록, 임시저장, 종료된 경우 정답 로드
  useEffect(() => {
    setAnswerContent(null);
    setLastInPort(null);
    setLastOutPort(null);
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
  const maxWrong = currentStage?.max_wrong_guesses ?? MAX_WRONG_GUESSES;
  const wrongUsed = currentProgress?.attempt_wrong_guesses ?? 0;
  const remainingAttempts = Math.max(0, maxWrong - wrongUsed);
  const isOver = stageStatus === 'solved' || stageStatus === 'failed';
  const tries = currentProgress?.tries ?? 0;

  // 임시저장 디바운스
  const scheduleDraftSave = (nextMap: Map<PieceId, PiecePlacement>) => {
    if (!profile || !currentProgress || isOver) return;
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    const list = [...nextMap.values()];
    draftTimerRef.current = setTimeout(async () => {
      try {
        await singleplayApi.saveDraft(profile.id, currentStageId, list);
        setProgressMap((prev) => ({
          ...prev,
          [currentStageId]: { ...prev[currentStageId], draft_guess: list },
        }));
      } catch {
        // silent fail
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
      const suffix = res.recorded ? '' : ' (재질문이라 횟수 제외)';
      if (q.absorbed) {
        setAnswerContent(
          <>
            <b>{q.port_id}</b>에서 비춘 빛은 <b>소멸되었습니다.</b>
            {suffix}
          </>,
        );
      } else if (q.kind === 'beam-exit' && q.beam_color) {
        setAnswerContent(
          <>
            <span className="swatch" style={{ background: BEAM_COLOR_HEX[q.beam_color] }} />
            <b>{q.port_id}</b>에서 비추면 <b>{q.exit_id}</b>로{' '}
            <b>{BEAM_COLOR_KO[q.beam_color]}</b> 빛이 나옵니다.{suffix}
          </>,
        );
      } else {
        setAnswerContent(
          <>
            <b>{q.port_id}</b>에서 비추면 빛이 <b>{q.bounces}번</b> 반사됩니다.{suffix}
          </>,
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '질문 처리에 실패했어요.', 'danger');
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
      setAnswerContent(err);
      return false;
    }

    const next = new Map(guessMap);
    next.set(selectedPieceId, cand);
    setGuessMap(next);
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
      setAnswerContent(
        `아직 ${currentStage.piece_ids.length - guessMap.size}조각이 배치되지 않았어요. ${currentStage.piece_ids.length}조각을 모두 놓아야 제출할 수 있어요.`,
      );
      return;
    }
    const confirmMsg =
      remainingAttempts <= 1
        ? '설계도를 제출할까요? 틀리면 실패로 기록되고 정답이 공개됩니다.'
        : `설계도를 제출할까요? (남은 기회 ${remainingAttempts}/${maxWrong}회)`;
    if (!confirm(confirmMsg)) return;

    setBusy(true);
    try {
      const res = await singleplayApi.submitGuess(currentStageId, [...guessMap.values()]);
      const updatedMap = await singleplayApi.fetchProgressMap(profile.id);
      setProgressMap(updatedMap);

      if (res.isCorrect) {
        setSolution(res.solution ?? null);
        setAnswerContent(null);
      } else if (res.status === 'failed') {
        setSolution(res.solution ?? null);
        setAnswerContent(null);
      } else {
        setAnswerContent(
          `오답이에요! 남은 제출 기회는 ${res.remainingAttempts}회예요. 계속 추리해서 다시 제출할 수 있어요.`,
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '제출 처리에 실패했어요.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleRestart = async () => {
    if (!profile || busy) return;
    if (
      questions.length > 0 &&
      !confirm('다시 시작할까요? 이 단계의 질문 기록이 지워집니다.')
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await singleplayApi.restartStage(currentStageId);
      setProgressMap((prev) => ({ ...prev, [currentStageId]: res.progress }));
      setQuestions([]);
      setGuessMap(new Map());
      setSolution(null);
      setAnswerContent(null);
      setLastInPort(null);
      setLastOutPort(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '다시 시작에 실패했어요.', 'danger');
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
          await navigator.share({ title: '쏘라파 글라스 - 나의 복원 기록', text });
          setAnswerContent('📤 공유했어요.');
          return;
        } catch {
          // 사용자가 공유창을 닫음 -> 클립보드 복사로 폴백
        }
      }
      await navigator.clipboard.writeText(text);
      setAnswerContent('📋 복원 기록이 복사됐어요. 카카오톡에 붙여넣어 공유하세요.');
    } catch {
      setAnswerContent('공유에 실패했어요. 다시 시도해 주세요.');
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

  const hintText =
    mode === 'beam'
      ? beamKind === 'beam-exit'
        ? '가장자리 숫자·알파벳을 탭하면 빛이 나가는 위치와 색을 알려줍니다.'
        : '가장자리 숫자·알파벳을 탭하면 빛이 반사된 횟수만 알려줍니다.'
      : '조각을 고르고 회전·뒤집은 뒤, 보드 칸을 탭해 배치하세요. 조각의 왼쪽 위가 탭한 칸에 맞춰집니다.';

  return (
    <div className="app-shell">
      <h1 className="app-title">
        <span className="sub">SSORAPA GLASS</span>
        쏘라파 글라스
      </h1>

      <p className="intro">
        복원해야 할 스테인드글라스({MODE_KO[currentStage.mode]})의 위치와 모양을 맞혀 보세요.
        가장자리에서 랜턴을 비추며 단서를 모으고, 설계도를 완성해 제출하면 됩니다. 오답이면 실패로
        기록돼요. 단계를 클리어하면 다음 단계가 열립니다.
      </p>

      {!authLoading && !profile && (
        <div
          className="answer"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 13,
            marginTop: 0,
            marginBottom: 10,
          }}
        >
          <span>아이디·닉네임으로 로그인하면 오늘의 챌린지 기록이 저장돼요.</span>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="sg-btn gold"
            style={{ padding: '6px 12px', fontSize: 13, flexShrink: 0 }}
          >
            로그인
          </button>
        </div>
      )}

      {/* 10단계 선택 그리드 */}
      <div className="stages" aria-label="단계 선택">
        {stages.map((st) => {
          const locked = isLocked(st.id);
          const rec = progressMap[st.id];
          const mark = locked
            ? '🔒'
            : rec?.status === 'solved'
              ? '✓ 완료'
              : rec?.status === 'failed'
                ? '✗ 실패'
                : rec?.tries
                  ? `${rec.tries}트라이`
                  : '도전';

          return (
            <button
              key={st.id}
              type="button"
              className={st.id === currentStageId ? 'on' : ''}
              disabled={locked}
              onClick={() => setCurrentStageId(st.id)}
            >
              {st.id}단계
              <span className="st">{mark}</span>
            </button>
          );
        })}
      </div>

      {/* 현재 단계 표시 */}
      <p className="stage-title">
        {currentStage.id}단계{' '}
        <span className="diff">{DIFFICULTY_KO[currentStage.difficulty]}</span>
      </p>

      {/* 트라이 카운트 + 공유/다시 시작 */}
      <div className="bar">
        <span className="count">
          트라이 <b>{tries}</b>회
        </span>
        <span style={{ display: 'inline-flex', gap: 6 }}>
          <button type="button" className="sg-btn" disabled={busy} onClick={handleShare}>
            📤 기록 공유
          </button>
          <button
            type="button"
            className="sg-btn"
            disabled={!profile || busy}
            onClick={handleRestart}
          >
            다시 시작
          </button>
        </span>
      </div>

      {/* 메인 탭 */}
      <div className="tabs" role="tablist">
        <button
          type="button"
          className={mode === 'beam' ? 'on' : ''}
          onClick={() => setMode('beam')}
        >
          🔦 랜턴 비추기
        </button>
        <button
          type="button"
          className={mode === 'design' ? 'on' : ''}
          onClick={() => setMode('design')}
        >
          ✏️ 설계도
        </button>
      </div>

      {/* 랜턴 서브탭 */}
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

      {/* 힌트 */}
      <p className="hint">{hintText}</p>

      {/* 창틀 보드 */}
      <BoardCanvas
        guessPieces={[...guessMap.values()]}
        solutionPieces={solution}
        selectedPieceId={selectedPieceId}
        mode={mode}
        portMarkers={portMarkers}
        lastInPort={lastInPort}
        lastOutPort={lastOutPort}
        disabledPorts={isOver || busy}
        disabledCells={mode !== 'design' || isOver || busy}
        onPortClick={handlePortClick}
        onCellClick={(c, r) => placeSelected(c, r)}
      />

      {/* 답변 박스 */}
      {answerContent && <div className="answer">{answerContent}</div>}

      {/* 결과 박스 */}
      {isOver && (
        <div className={`result ${stageStatus === 'solved' ? 'win' : 'lose'}`}>
          {stageStatus === 'solved' ? (
            <>
              🎉 <b>{currentStageId}단계 복원 성공!</b> {tries}트라이 만에 스테인드글라스를
              완성했어요.{' '}
              {currentStageId < 10 ? '다음 단계가 열렸어요.' : '모든 단계를 완료했어요!'}
            </>
          ) : (
            <>
              💔 <b>{currentStageId}단계 복원 실패…</b> {tries}트라이. 점선으로 표시된 조각이 정답
              배치예요. 다시 시작해서 재도전할 수 있어요.
            </>
          )}
        </div>
      )}

      {/* 다음 단계 버튼 */}
      {stageStatus === 'solved' && currentStageId < 10 && (
        <button
          type="button"
          className="submit"
          onClick={() => setCurrentStageId(currentStageId + 1)}
        >
          다음 단계로 →
        </button>
      )}

      {/* 설계도 팔레트 & 제출 */}
      {mode === 'design' && !isOver && (
        <section>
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
          <button type="button" className="submit" disabled={busy} onClick={handleSubmit}>
            복원 설계도 제출
          </button>
        </section>
      )}

      {/* 기록 */}
      <LightLogPanel entries={logEntries} />

      {/* 배치 규칙 & 빛 색상 규칙 */}
      <RulesDetails />
    </div>
  );
}
