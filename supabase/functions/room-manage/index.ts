import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { corsHeaders, getAdminClient, jsonResponse, requireAuthUser } from '../_shared/supabase.ts';
import { generatePuzzle, type Difficulty, type GameMode } from '../_shared/engine.ts';

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const { user, error: authError } = await requireAuthUser(req);
  if (!user) return jsonResponse({ error: authError }, 401);

  try {
    const body = await req.json();
    const action = String(body.action ?? '');
    const admin = getAdminClient();

    if (action === 'create') {
      const difficulty = (['easy', 'medium', 'hard'].includes(body.difficulty)
        ? body.difficulty
        : 'medium') as Difficulty;
      const mode = (['basic', 'crystal', 'obsidian', 'both'].includes(body.mode)
        ? body.mode
        : 'basic') as GameMode;
      const maxPlayers = Math.min(5, Math.max(2, Number(body.maxPlayers) || 4));

      let room = null;
      for (let i = 0; i < 5; i++) {
        const code = generateRoomCode();
        const { data, error } = await admin
          .from('rooms')
          .insert({
            code,
            host_id: user.id,
            difficulty,
            mode,
            max_players: maxPlayers,
            max_wrong_guesses: 3,
            status: 'waiting',
            round_no: 1,
          })
          .select('*')
          .single();
        if (!error && data) {
          room = data;
          break;
        }
      }
      if (!room) return jsonResponse({ error: '방 생성에 실패했습니다.' }, 500);

      await admin.from('room_players').insert({
        room_id: room.id,
        user_id: user.id,
        seat_no: 1,
        is_ready: true,
        wrong_guesses: 0,
      });

      return jsonResponse({ room });
    }

    if (action === 'join') {
      const code = String(body.code ?? '').trim().toUpperCase();
      if (!code) return jsonResponse({ error: '초대 코드를 입력해 주세요.' }, 400);

      const { data: room } = await admin.from('rooms').select('*').eq('code', code).maybeSingle();
      if (!room) return jsonResponse({ error: '해당 코드의 방을 찾을 수 없습니다.' }, 404);

      const { data: players } = await admin
        .from('room_players')
        .select('*')
        .eq('room_id', room.id)
        .order('seat_no', { ascending: true });

      const existing = players?.find((p) => p.user_id === user.id);
      if (existing) return jsonResponse({ room });

      if (room.status !== 'waiting') {
        return jsonResponse({ error: '이미 진행 중이거나 종료된 방입니다.' }, 400);
      }
      if ((players?.length ?? 0) >= room.max_players) {
        return jsonResponse({ error: '방 인원이 가득 찼습니다.' }, 400);
      }

      const usedSeats = new Set((players ?? []).map((p) => p.seat_no));
      let nextSeat = 1;
      while (usedSeats.has(nextSeat)) nextSeat++;

      const { error: joinErr } = await admin.from('room_players').insert({
        room_id: room.id,
        user_id: user.id,
        seat_no: nextSeat,
        is_ready: false,
        wrong_guesses: 0,
      });
      if (joinErr) return jsonResponse({ error: joinErr.message }, 400);

      return jsonResponse({ room });
    }

    const roomId = String(body.roomId ?? '');
    if (!roomId) return jsonResponse({ error: 'roomId가 필요합니다.' }, 400);

    const { data: room } = await admin.from('rooms').select('*').eq('id', roomId).single();
    if (!room) return jsonResponse({ error: '방을 찾을 수 없습니다.' }, 404);

    if (action === 'toggle_ready') {
      if (room.status !== 'waiting') {
        return jsonResponse({ error: '대기실에서만 준비 상태를 변경할 수 있습니다.' }, 400);
      }
      const { data: me } = await admin
        .from('room_players')
        .select('*')
        .eq('room_id', roomId)
        .eq('user_id', user.id)
        .single();
      if (!me) return jsonResponse({ error: '방 참가자가 아닙니다.' }, 403);

      const { data: updated } = await admin
        .from('room_players')
        .update({ is_ready: !me.is_ready })
        .eq('id', me.id)
        .select('*')
        .single();
      return jsonResponse({ player: updated });
    }

    if (action === 'leave') {
      if (room.status !== 'waiting') {
        return jsonResponse({ error: '게임 진행 중에는 나갈 수 없습니다.' }, 400);
      }
      await admin.from('room_players').delete().eq('room_id', roomId).eq('user_id', user.id);
      const { data: remain } = await admin
        .from('room_players')
        .select('*')
        .eq('room_id', roomId)
        .order('seat_no', { ascending: true });

      if (!remain || remain.length === 0) {
        await admin.from('rooms').update({ status: 'cancelled' }).eq('id', roomId);
      } else if (room.host_id === user.id) {
        await admin.from('rooms').update({ host_id: remain[0].user_id }).eq('id', roomId);
        await admin.from('room_players').update({ is_ready: true }).eq('id', remain[0].id);
      }
      return jsonResponse({ ok: true });
    }

    if (action === 'start' || action === 'rematch') {
      if (room.host_id !== user.id) {
        return jsonResponse({ error: '방장만 게임을 시작할 수 있습니다.' }, 403);
      }
      if (action === 'start' && room.status !== 'waiting') {
        return jsonResponse({ error: '대기 중인 방만 시작할 수 있습니다.' }, 400);
      }
      if (action === 'rematch' && room.status !== 'finished') {
        return jsonResponse({ error: '현재 경기가 끝나야 새 경기를 시작할 수 있습니다.' }, 400);
      }

      const { data: players } = await admin
        .from('room_players')
        .select('*')
        .eq('room_id', roomId)
        .order('seat_no', { ascending: true });
      if (!players || players.length < 2) {
        return jsonResponse({ error: '최소 2명의 플레이어가 필요합니다.' }, 400);
      }
      if (action === 'start') {
        const unready = players.filter((p) => p.user_id !== room.host_id && !p.is_ready);
        if (unready.length > 0) {
          return jsonResponse({ error: '모든 참가자가 준비 완료해야 시작할 수 있습니다.' }, 400);
        }
      }

      const nextRound = action === 'rematch' ? room.round_no + 1 : room.round_no;
      const puzzle = generatePuzzle(room.difficulty as Difficulty, room.mode as GameMode);

      const { error: pErr } = await admin.from('room_puzzles').insert({
        room_id: roomId,
        round_no: nextRound,
        difficulty: puzzle.difficulty,
        mode: puzzle.mode,
        piece_ids: puzzle.pieceIds,
        pieces: puzzle.pieces,
        metrics: puzzle.metrics,
        seed: puzzle.seed,
      });
      if (pErr) return jsonResponse({ error: pErr.message }, 500);

      await admin
        .from('room_players')
        .update({ wrong_guesses: 0 })
        .eq('room_id', roomId);

      // 이전 경기 개인 복원 설계도 초기화
      const playerIds = players.map((p) => p.id);
      await admin
        .from('room_player_drafts')
        .update({ round_no: nextRound, draft_guess: [] })
        .in('room_player_id', playerIds);

      const firstSeat = players[0].seat_no;
      const { data: updatedRoom, error: rErr } = await admin
        .from('rooms')
        .update({
          status: 'playing',
          round_no: nextRound,
          current_turn_seat: firstSeat,
          turn_no: 1,
          winner_id: null,
          started_at: new Date().toISOString(),
          finished_at: null,
        })
        .eq('id', roomId)
        .select('*')
        .single();
      if (rErr) return jsonResponse({ error: rErr.message }, 500);

      return jsonResponse({ room: updatedRoom });
    }

    return jsonResponse({ error: '지원하지 않는 action입니다.' }, 400);
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
