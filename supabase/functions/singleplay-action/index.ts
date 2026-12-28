import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { corsHeaders, getAdminClient, jsonResponse, requireAuthUser } from '../_shared/supabase.ts';
import {
  isCorrectGuess,
  PORT_BY_ID,
  traceBeam,
  type PiecePlacement,
} from '../_shared/engine.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const { user, error: authError } = await requireAuthUser(req);
  if (!user) return jsonResponse({ error: authError }, 401);

  try {
    const body = await req.json();
    const action = String(body.action ?? '');
    const stageId = Number(body.stageId);
    if (!Number.isInteger(stageId) || stageId < 1 || stageId > 10) {
      return jsonResponse({ error: '올바른 단계 번호가 아닙니다.' }, 400);
    }

    const admin = getAdminClient();

    const { data: stage } = await admin
      .from('stages')
      .select('id, title, difficulty, mode, piece_ids, max_wrong_guesses')
      .eq('id', stageId)
      .single();
    if (!stage) return jsonResponse({ error: '단계를 찾을 수 없습니다.' }, 404);

    // 진행 상태 확보 (1단계는 자동 생성, 2~10단계는 이전 단계 해금 확인)
    let { data: progress } = await admin
      .from('stage_progress')
      .select('*')
      .eq('user_id', user.id)
      .eq('stage_id', stageId)
      .maybeSingle();

    if (!progress) {
      if (stageId === 1) {
        const { data: created } = await admin
          .from('stage_progress')
          .insert({ user_id: user.id, stage_id: 1, status: 'playing' })
          .select('*')
          .single();
        progress = created;
      } else {
        const { data: prev } = await admin
          .from('stage_progress')
          .select('status, best_tries')
          .eq('user_id', user.id)
          .eq('stage_id', stageId - 1)
          .maybeSingle();
        if (prev && (prev.status === 'solved' || prev.best_tries !== null)) {
          const { data: created } = await admin
            .from('stage_progress')
            .insert({ user_id: user.id, stage_id: stageId, status: 'playing' })
            .select('*')
            .single();
          progress = created;
        } else {
          return jsonResponse({ error: '아직 해금되지 않은 단계입니다.' }, 403);
        }
      }
    }

    if (progress.status === 'locked') {
      return jsonResponse({ error: '아직 해금되지 않은 단계입니다.' }, 403);
    }

    if (action === 'reveal') {
      if (progress.status !== 'solved' && progress.status !== 'failed') {
        return jsonResponse({ error: '진행 중인 단계의 정답은 볼 수 없습니다.' }, 403);
      }
      const { data: sol } = await admin
        .from('stage_solutions')
        .select('pieces')
        .eq('stage_id', stageId)
        .single();
      return jsonResponse({ solution: sol?.pieces ?? [] });
    }

    if (action === 'restart') {
      const nextAttemptNo = (progress.attempt_no ?? 1) + 1;
      const { data: updated, error: upErr } = await admin
        .from('stage_progress')
        .update({
          status: 'playing',
          attempt_no: nextAttemptNo,
          tries: 0,
          attempt_wrong_guesses: 0,
          draft_guess: [],
        })
        .eq('id', progress.id)
        .select('*')
        .single();
      if (upErr) return jsonResponse({ error: upErr.message }, 500);
      return jsonResponse({ progress: updated });
    }

    if (progress.status !== 'playing') {
      return jsonResponse({ error: '이미 종료된 시도입니다. 다시 시작해 주세요.' }, 400);
    }

    const { data: solRow } = await admin
      .from('stage_solutions')
      .select('pieces')
      .eq('stage_id', stageId)
      .single();
    if (!solRow) return jsonResponse({ error: '정답 데이터를 찾을 수 없습니다.' }, 500);
    const solution = solRow.pieces as PiecePlacement[];

    if (action === 'ask') {
      const kind = body.kind === 'beam-bounce' ? 'beam-bounce' : 'beam-exit';
      const portId = String(body.portId ?? '');
      if (!PORT_BY_ID[portId]) {
        return jsonResponse({ error: '빛을 비출 창틀 위치를 다시 선택해 주세요.' }, 400);
      }

      const questionKey = `${kind}:${portId}`;
      const { data: existing } = await admin
        .from('stage_questions')
        .select('*')
        .eq('progress_id', progress.id)
        .eq('attempt_no', progress.attempt_no)
        .eq('question_key', questionKey)
        .maybeSingle();

      if (existing) {
        return jsonResponse({
          recorded: false,
          question: existing,
          progress,
        });
      }

      const sim = traceBeam(solution, portId);
      const { data: inserted, error: qErr } = await admin
        .from('stage_questions')
        .insert({
          progress_id: progress.id,
          user_id: user.id,
          stage_id: stageId,
          attempt_no: progress.attempt_no,
          kind,
          question_key: questionKey,
          port_id: portId,
          exit_id: kind === 'beam-exit' ? sim.exitId : null,
          beam_color: kind === 'beam-exit' ? sim.color : null,
          bounces: kind === 'beam-bounce' ? sim.bounces : null,
          absorbed: sim.absorbed,
        })
        .select('*')
        .single();
      if (qErr) return jsonResponse({ error: qErr.message }, 500);

      const { data: updatedProgress } = await admin
        .from('stage_progress')
        .update({ tries: progress.tries + 1 })
        .eq('id', progress.id)
        .select('*')
        .single();

      return jsonResponse({
        recorded: true,
        question: inserted,
        progress: updatedProgress,
      });
    }

    if (action === 'submit') {
      const pieces = body.pieces as PiecePlacement[];
      if (!Array.isArray(pieces) || pieces.length !== stage.piece_ids.length) {
        return jsonResponse(
          { error: `복원 설계도에 조각 ${stage.piece_ids.length}개를 모두 배치한 뒤 제출해 주세요.` },
          400,
        );
      }

      const nextTries = progress.tries + 1;
      const attemptIndex = progress.attempt_wrong_guesses + 1;
      const correct = isCorrectGuess(pieces, solution);

      await admin.from('stage_submissions').insert({
        progress_id: progress.id,
        user_id: user.id,
        stage_id: stageId,
        attempt_no: progress.attempt_no,
        attempt_index: attemptIndex,
        guess_pieces: pieces,
        is_correct: correct,
        tries_at_submit: nextTries,
      });

      if (correct) {
        const bestTries =
          progress.best_tries === null ? nextTries : Math.min(progress.best_tries, nextTries);
        const { data: updatedProgress } = await admin
          .from('stage_progress')
          .update({
            status: 'solved',
            tries: nextTries,
            best_tries: bestTries,
            draft_guess: pieces,
            solved_at: new Date().toISOString(),
          })
          .eq('id', progress.id)
          .select('*')
          .single();

        // 다음 단계 자동 해금
        if (stageId < 10) {
          const { data: nextStage } = await admin
            .from('stage_progress')
            .select('id, status')
            .eq('user_id', user.id)
            .eq('stage_id', stageId + 1)
            .maybeSingle();
          if (!nextStage) {
            await admin.from('stage_progress').insert({
              user_id: user.id,
              stage_id: stageId + 1,
              status: 'playing',
            });
          } else if (nextStage.status === 'locked') {
            await admin
              .from('stage_progress')
              .update({ status: 'playing' })
              .eq('id', nextStage.id);
          }
          await admin
            .from('ssorapa_profiles')
            .update({ current_stage: stageId + 1 })
            .eq('id', user.id);
        }

        return jsonResponse({
          isCorrect: true,
          status: 'solved',
          remainingAttempts: stage.max_wrong_guesses - progress.attempt_wrong_guesses,
          progress: updatedProgress,
          solution,
        });
      }

      // 오답 처리 (3회 제출 기회)
      const nextAttemptWrong = progress.attempt_wrong_guesses + 1;
      const remainingAttempts = Math.max(0, stage.max_wrong_guesses - nextAttemptWrong);
      const isFailed = nextAttemptWrong >= stage.max_wrong_guesses;

      const { data: updatedProgress } = await admin
        .from('stage_progress')
        .update({
          status: isFailed ? 'failed' : 'playing',
          tries: nextTries,
          wrong_guesses: progress.wrong_guesses + 1,
          attempt_wrong_guesses: nextAttemptWrong,
          draft_guess: pieces,
        })
        .eq('id', progress.id)
        .select('*')
        .single();

      return jsonResponse({
        isCorrect: false,
        status: isFailed ? 'failed' : 'playing',
        remainingAttempts,
        progress: updatedProgress,
        ...(isFailed ? { solution } : {}),
      });
    }

    return jsonResponse({ error: '지원하지 않는 action입니다.' }, 400);
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
