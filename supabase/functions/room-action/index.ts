import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { corsHeaders, getAdminClient, jsonResponse, requireAuthUser } from '../_shared/supabase.ts';
import {
  isCorrectGuess,
  PORT_BY_ID,
  traceBeam,
  type PiecePlacement,
} from '../_shared/engine.ts';

function findNextActiveSeat(
  players: { seat_no: number; wrong_guesses: number }[],
  currentSeat: number,
  maxWrong: number,
): number | null {
  const sorted = [...players].sort((a, b) => a.seat_no - b.seat_no);
  const active = sorted.filter((p) => p.wrong_guesses < maxWrong);
  if (active.length === 0) return null;
  const after = active.find((p) => p.seat_no > currentSeat);
  return (after ?? active[0]).seat_no;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const { user, error: authError } = await requireAuthUser(req);
  if (!user) return jsonResponse({ error: authError }, 401);

  try {
    const body = await req.json();
    const roomId = String(body.roomId ?? '');
    const action = String(body.action ?? '');
    if (!roomId) return jsonResponse({ error: 'roomId가 필요합니다.' }, 400);

    const admin = getAdminClient();

    const { data: room } = await admin.from('rooms').select('*').eq('id', roomId).single();
    if (!room || room.status !== 'playing') {
      return jsonResponse({ error: '진행 중인 방이 아닙니다.' }, 400);
    }

    const { data: players } = await admin
      .from('room_players')
      .select('*')
      .eq('room_id', roomId)
      .order('seat_no', { ascending: true });
    if (!players) return jsonResponse({ error: '참가자 정보를 찾을 수 없습니다.' }, 500);

    const me = players.find((p) => p.user_id === user.id);
    if (!me) return jsonResponse({ error: '방 참가자가 아닙니다.' }, 403);
    if (me.wrong_guesses >= room.max_wrong_guesses) {
      return jsonResponse({ error: '제출 기회를 모두 소진하여 관전 모드입니다.' }, 403);
    }
    if (room.current_turn_seat !== me.seat_no) {
      return jsonResponse({ error: '현재 본인의 차례가 아닙니다.' }, 403);
    }

    const { data: puzzleRow } = await admin
      .from('room_puzzles')
      .select('*')
      .eq('room_id', roomId)
      .eq('round_no', room.round_no)
      .single();
    if (!puzzleRow) return jsonResponse({ error: '경기 문제를 찾을 수 없습니다.' }, 500);
    const solution = puzzleRow.pieces as PiecePlacement[];

    if (action === 'ask') {
      const kind = body.kind === 'beam-bounce' ? 'beam-bounce' : 'beam-exit';
      const portId = String(body.portId ?? '');
      if (!PORT_BY_ID[portId]) {
        return jsonResponse({ error: '빛을 비출 창틀 위치를 다시 선택해 주세요.' }, 400);
      }
      const questionKey = `${kind}:${portId}`;

      const { data: dup } = await admin
        .from('room_actions')
        .select('id')
        .eq('room_id', roomId)
        .eq('round_no', room.round_no)
        .eq('question_key', questionKey)
        .maybeSingle();

      if (dup) {
        return jsonResponse(
          { error: '이미 공유된 빛 단서예요. 창틀의 다른 위치를 누르거나 다른 단서 유형을 선택해 주세요.' },
          409,
        );
      }

      const sim = traceBeam(solution, portId);
      const { data: logged, error: aErr } = await admin
        .from('room_actions')
        .insert({
          room_id: roomId,
          round_no: room.round_no,
          turn_no: room.turn_no,
          actor_id: user.id,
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
      if (aErr) return jsonResponse({ error: aErr.message }, 500);

      const nextSeat = findNextActiveSeat(players, me.seat_no, room.max_wrong_guesses);
      await admin
        .from('rooms')
        .update({
          current_turn_seat: nextSeat,
          turn_no: room.turn_no + 1,
        })
        .eq('id', roomId);

      return jsonResponse({ action: logged, nextSeat });
    }

    if (action === 'submit') {
      const pieces = body.pieces as PiecePlacement[];
      if (!Array.isArray(pieces) || pieces.length !== puzzleRow.piece_ids.length) {
        return jsonResponse(
          { error: `복원 설계도에 조각 ${puzzleRow.piece_ids.length}개를 모두 배치한 뒤 제출해 주세요.` },
          400,
        );
      }

      const correct = isCorrectGuess(pieces, solution);
      const attemptIndex = me.wrong_guesses + 1;
      const nextWrong = correct ? me.wrong_guesses : me.wrong_guesses + 1;
      const remainingAttempts = Math.max(0, room.max_wrong_guesses - nextWrong);

      const { data: logged, error: aErr } = await admin
        .from('room_actions')
        .insert({
          room_id: roomId,
          round_no: room.round_no,
          turn_no: room.turn_no,
          actor_id: user.id,
          kind: 'submit',
          is_correct: correct,
          remaining_attempts: remainingAttempts,
        })
        .select('*')
        .single();
      if (aErr) return jsonResponse({ error: aErr.message }, 500);

      await admin.from('room_submissions').insert({
        room_id: roomId,
        round_no: room.round_no,
        action_id: logged.id,
        user_id: user.id,
        attempt_index: attemptIndex,
        guess_pieces: pieces,
        is_correct: correct,
      });

      if (correct) {
        await admin
          .from('rooms')
          .update({
            status: 'finished',
            winner_id: user.id,
            finished_at: new Date().toISOString(),
          })
          .eq('id', roomId);
        return jsonResponse({ isCorrect: true, finished: true, action: logged });
      }

      await admin
        .from('room_players')
        .update({ wrong_guesses: nextWrong })
        .eq('id', me.id);

      const updatedPlayers = players.map((p) =>
        p.id === me.id ? { ...p, wrong_guesses: nextWrong } : p,
      );
      const nextSeat = findNextActiveSeat(updatedPlayers, me.seat_no, room.max_wrong_guesses);

      if (nextSeat === null) {
        await admin
          .from('rooms')
          .update({
            status: 'finished',
            winner_id: null,
            current_turn_seat: null,
            finished_at: new Date().toISOString(),
          })
          .eq('id', roomId);
        return jsonResponse({
          isCorrect: false,
          remainingAttempts: 0,
          finished: true,
          action: logged,
        });
      }

      await admin
        .from('rooms')
        .update({
          current_turn_seat: nextSeat,
          turn_no: room.turn_no + 1,
        })
        .eq('id', roomId);

      return jsonResponse({
        isCorrect: false,
        remainingAttempts,
        finished: false,
        nextSeat,
        action: logged,
      });
    }

    return jsonResponse({ error: '지원하지 않는 action입니다.' }, 400);
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
