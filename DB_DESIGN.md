# 쏘라파 글라스 데이터베이스 설계서

현재 레포지토리([index.html](index.html), [src/game-spec.ts](src/game-spec.ts), [src/data/stages.ts](src/data/stages.ts), [src/utils/storage.ts](src/utils/storage.ts), [src/utils/share.ts](src/utils/share.ts))와 규칙 문서([RULES.md](RULES.md), [SPEC.md](SPEC.md))를 기준으로 설계한 **Supabase (PostgreSQL + Auth + Realtime + Edge Functions)** 기능별 데이터베이스 구조입니다.

---

## 1. 설계 범위 및 핵심 원칙

| 구분 | 포함 기능 | 핵심 목표 |
|---|---|---|
| **공통 (인증/계정)** | 계정 프로필 (`profiles`, `public_profiles`), 비밀번호 재설정 로그 (`password_reset_logs`) | `localStorage` 대체, **아이디·비밀번호·닉네임** 기반 회원가입/로그인 및 **아이디+닉네임 비밀번호 재설정** |
| **Phase 1 (오늘의 챌린지)** | 오늘의 챌린지 10단계, 진행도, 질문 기록, 설계도 임시저장/제출, 기록 공유, 통계 | 기존 `localStorage` 진행 저장을 계정 기반 DB로 전환, **한 도전에서 3회 제출 기회** 적용 및 공유/통계 확장 |
| **Phase 2 (실시간 멀티플레이)** | 방 관리, 시스템 자동 문제 생성, 차례별 실시간 질문·제출 | **출제자 없이** 난이도별 시스템 생성 문제를 탐사자 전원이 차례로 추리, **3회 제출 기회(소진 시 차례 건너뛰고 관전)** |

### 핵심 설계 원칙
1. **아이디 / 비밀번호 / 닉네임 기반 인증**: 기존 `localStorage` 진행 저장을 제거하고 Supabase Auth 기반으로 전환합니다. 사용자는 이메일 없이 **아이디(`login_id`)** 와 **비밀번호**만으로 가입·로그인하며, 내부적으로 `{login_id}@id.ssorapa.app` 형태의 가상 이메일로 `auth.users`에 매핑합니다(이메일 확인 비활성화).
2. **아이디+닉네임 비밀번호 재설정 및 보호 장치**: 로그인 화면에서 `아이디 + 닉네임`이 일치하면 서버 Edge Function(`reset-password`)으로 새 비밀번호를 설정할 수 있습니다. 닉네임은 멀티플레이·공유에서 타인에게 보일 수 있으므로 **`login_id`는 절대 타인에게 노출하지 않고(`public_profiles` 뷰 분리)**, 재설정 시도 횟수 제한(`password_reset_logs`)을 적용합니다.
3. **정답 은닉 (Anti-Cheat)**: 정답 조각 배치(`stage_solutions`, `room_puzzles`)를 공개 메타 테이블과 분리해 게임 진행 중 클라이언트 직접 조회를 차단할 수 있습니다.
4. **재질문 중복 방지**: 기존 `questionKey()` 규칙(`beam-exit:{portId}`, `beam-bounce:{portId}`)을 DB 유니크 인덱스로 보장합니다.
5. **오늘의 챌린지·멀티플레이 공통 3회 제출 기회**:
   - **오늘의 챌린지**: 한 도전에서 3번의 제출 기회를 부여합니다. 1·2번째 오답 시에는 정답을 공개하지 않고 추리를 이어가며, 3번째 오답 시 실패(`failed`) 처리 및 정답을 공개합니다.
   - **멀티플레이**: 오답 시 즉시 탈락하지 않고 3번의 기회를 부여합니다. 3번의 기회를 모두 소진한 플레이어는 **차례를 건너뛰고 관전 모드로 전환**되며, 오답 제출 배치는 타 플레이어에게 스포일러되지 않도록 별도 테이블에 비공개 저장합니다.

---

## 2. 전체 ERD

```mermaid
erDiagram
    profiles ||--o{ password_reset_logs : audits
    profiles ||--o{ stage_progress : has
    stages ||--o{ stage_progress : tracked_by
    stages ||--|| stage_solutions : has_secret
    stage_progress ||--o{ stage_questions : logs
    stage_progress ||--o{ stage_submissions : records
    profiles ||--o{ share_snapshots : creates

    profiles ||--o{ rooms : hosts
    rooms ||--o{ room_puzzles : generates_per_round
    rooms ||--o{ room_players : contains
    profiles ||--o{ room_players : joins
    room_players ||--o| room_player_drafts : saves_private_draft
    rooms ||--o{ room_actions : broadcasts
    profiles ||--o{ room_actions : performs
    rooms ||--o{ room_submissions : records
    room_actions ||--o| room_submissions : links
    profiles ||--o{ room_submissions : submits
```

---

## 3. 공통 테이블 (인증 · 계정 · 비밀번호 재설정)

### 3.1 `profiles` (플레이어 계정 프로필 — 본인 전용)
Supabase `auth.users`와 1:1로 매핑됩니다. 비밀번호 재설정 검증에 쓰이는 `login_id`를 보호하기 위해 **본인(`auth.uid() = id`)만 조회**할 수 있습니다.

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `id` | `uuid` | PK, FK → `auth.users(id)` ON DELETE CASCADE | 유저 ID |
| `login_id` | `text` | NOT NULL, CHECK (`login_id ~ '^[a-zA-Z0-9_]{4,20}$'`) | 로그인 아이디 (대소문자 무시 UNIQUE, **타인 비공개**) |
| `nickname` | `text` | NOT NULL, CHECK (`char_length(trim(nickname)) BETWEEN 2 AND 16`) | 표시 이름 (게임 내 표시 + 비밀번호 재설정 본인 확인용) |
| `current_stage` | `smallint` | NOT NULL DEFAULT `1`, CHECK (`current_stage >= 1`) | 오늘의 챌린지 마지막 진행 단계 (`storage.ts`의 `currentStage`) |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 가입 시각 |
| `updated_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 수정 시각 |

- **유니크 인덱스**: `UNIQUE (lower(login_id))` → 대소문자 구분 없이 중복 아이디 가입을 DB 레벨에서 차단합니다.

### 3.2 `public_profiles` (공개 프로필 View)
멀티플레이 방 참가자 목록, 공유 카드, 리더보드 등 타인에게 보여줄 때는 `login_id`를 제외한 `id`, `nickname`만 조회합니다.

- 정의: `SELECT id, nickname FROM public.profiles` (또는 `SECURITY DEFINER` 조회 함수)

### 3.3 `password_reset_logs` (비밀번호 재설정 시도 기록 — 서버 전용)
로그인창에서 `아이디 + 닉네임` 입력으로 비밀번호를 재설정할 때 무차별 대입(Brute-Force)을 막기 위한 Rate Limit 및 감사 로그 테이블입니다.

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `id` | `bigint` | PK GENERATED ALWAYS AS IDENTITY | 로그 ID |
| `login_id` | `text` | NOT NULL | 시도된 아이디 (소문자 정규화 저장) |
| `user_id` | `uuid` | NULL, FK → `profiles(id)` ON DELETE SET NULL | 매칭된 유저 ID (존재하지 않는 아이디면 `NULL`) |
| `ip_hash` | `text` | NULL | 요청 IP 해시 (과도한 시도 차단용) |
| `succeeded` | `boolean` | NOT NULL | 초기화 성공 여부 |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 시도 시각 |

### 3.4 인증 및 비밀번호 재설정 동작 흐름
1. **회원가입 (아이디 / 비밀번호 / 닉네임)**
   - (선택) `check_login_id_available(p_login_id text)` RPC로 실시간 아이디 중복 여부 확인 (`boolean`만 반환)
   - `supabase.auth.signUp({ email: `${loginId.toLowerCase()}@id.ssorapa.app`, password, options: { data: { login_id: loginId, nickname } } })` 호출
   - `auth.users` `AFTER INSERT` 트리거가 `public.profiles`에 자동 INSERT (중복 `login_id` 시 트랜잭션 전체 롤백)
   - Supabase Auth 설정에서 이메일 인증(`enable_confirmations`)을 꺼서 가입 즉시 로그인 세션 발급
2. **로그인 (아이디 / 비밀번호)**
   - 입력한 `login_id`를 `${loginId.toLowerCase()}@id.ssorapa.app`으로 변환해 `supabase.auth.signInWithPassword()` 호출
3. **비밀번호 재설정 (로그인창 → 아이디 + 닉네임 입력)**
   - 사용자가 `login_id`, `nickname`, `new_password`를 입력해 `reset-password` Edge Function 호출
   - Edge Function이 `password_reset_logs`로 최근 실패 횟수(예: 15분 내 5회) 확인 후 초과 시 차단
   - `profiles`에서 `lower(login_id) = lower($1)` AND `trim(nickname) = trim($2)` 일치 여부 확인
   - 일치 시 Service Role로 `supabase.auth.admin.updateUserById(user_id, { password: new_password })` 실행 후 성공 로그 기록
   - 불일치 시 실패 로그 기록 및 `"아이디 또는 닉네임이 일치하지 않습니다."` 공통 메시지 반환 (아이디 존재 여부 유추 방지)

---

## 4. Phase 1 — 오늘의 챌린지 (공유 및 통계)

날짜는 한국 시간(`Asia/Seoul`)을 기준으로 계산합니다. `daily_challenges`에는 날짜별로 단계 순서대로 정답 10개를 한 행에 저장합니다. 해당 날짜의 첫 요청이 문제 세트를 생성하고, 요청이 동시에 들어오면 처음 저장된 세트를 사용합니다. 정답은 서비스 역할만 접근합니다.

`stage_progress`는 `(user_id, challenge_date, stage_id)`로 구분합니다. 기존 고정 문제의 진행 기록은 `challenge_date`가 없는 이력으로 보존합니다. 빛 단서와 제출 기록은 해당 날짜의 `progress_id`로 연결합니다. `stage_stats`는 오늘의 기록만 집계하며, 신규 공유 링크는 생성 당시의 챌린지 날짜를 저장합니다.

### 4.1 `stages` (단계 공개 메타)
[src/data/stages.ts](src/data/stages.ts)의 `STATIC_STAGES` 메타 정보를 저장합니다.

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `id` | `smallint` | PK | 단계 번호 (`1..10`, 추후 확장 가능) |
| `title` | `text` | NOT NULL | 내부 관리용 단계 제목 (UI 미노출) |
| `difficulty` | `text` | NOT NULL, CHECK (`'easy'`, `'medium'`, `'hard'`) | 난이도 |
| `mode` | `text` | NOT NULL, CHECK (`'basic'`, `'crystal'`, `'obsidian'`, `'both'`) | 조각 세트 |
| `piece_ids` | `text[]` | NOT NULL | 사용 조각 ID 배열 (팔레트 렌더링용) |
| `max_wrong_guesses` | `smallint` | NOT NULL DEFAULT `3`, CHECK (`max_wrong_guesses >= 1`) | 한 도전에서 제출 기회 (기본 3회) |
| `is_published` | `boolean` | NOT NULL DEFAULT `true` | 공개 여부 |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 생성 시각 |

### 4.2 `daily_challenges` (날짜별 정답 배치)

Edge Function은 오늘 날짜의 정답으로 빛 단서를 계산하고 제출을 채점합니다. 기존 `stage_solutions`는 고정 문제 시드 이력으로 보존합니다.

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `challenge_date` | `date` | PK | 한국 시간 기준 챌린지 날짜 |
| `solutions` | `jsonb` | NOT NULL, 배열 길이 10 | 1~10단계 정답 배치 `PiecePlacement[][]` |

### 4.3 `stage_progress` (단계별 진행 상태 & 설계도 임시저장)
[src/utils/storage.ts](src/utils/storage.ts)의 `StageRecord`를 대체합니다.

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `id` | `uuid` | PK DEFAULT `gen_random_uuid()` | 진행 상태 ID |
| `user_id` | `uuid` | NOT NULL, FK → `profiles(id)` ON DELETE CASCADE | 플레이어 |
| `stage_id` | `smallint` | NOT NULL, FK → `stages(id)` | 단계 번호 |
| `challenge_date` | `date` | FK → `daily_challenges(challenge_date)` | 챌린지 날짜. 고정 문제 이력에는 `NULL` |
| `status` | `text` | NOT NULL, CHECK (`'locked'`, `'playing'`, `'solved'`, `'failed'`) | 단계 상태 |
| `attempt_no` | `integer` | NOT NULL DEFAULT `1` | "다시 시작" 시 +1 (이전 질문 이력 보존) |
| `tries` | `integer` | NOT NULL DEFAULT `0` | 누적 행동 횟수 |
| `best_tries` | `integer` | NULL | 복원 성공 시 최소 행동 횟수 (통계/리더보드용) |
| `wrong_guesses` | `integer` | NOT NULL DEFAULT `0` | 전체 누적 오답 횟수 |
| `attempt_wrong_guesses` | `smallint` | NOT NULL DEFAULT `0`, CHECK (`attempt_wrong_guesses >= 0`) | 현재 도전의 오답 횟수 (`0..3`, 1·2회 오답 시 계속 진행, 3회 도달 시 `failed` + 정답 공개, 재시작 시 `0` 초기화) |
| `draft_guess` | `jsonb` | NOT NULL DEFAULT `'[]'::jsonb` | 현재 보드 추리 배치 임시저장 (새로고침 복원) |
| `solved_at` | `timestamptz` | NULL | 최초/최근 성공 시각 |
| `updated_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 수정 시각 |

- **유니크 제약**은 `UNIQUE NULLS NOT DISTINCT (user_id, challenge_date, stage_id)`입니다.

### 4.4 `stage_questions` (오늘의 챌린지 질문 기록)
`QuestionRecord` 2종(`beam-exit`, `beam-bounce`)을 저장합니다.

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `id` | `bigint` | PK GENERATED ALWAYS AS IDENTITY | 질문 ID |
| `progress_id` | `uuid` | NOT NULL, FK → `stage_progress(id)` ON DELETE CASCADE | 소속 진행 상태 |
| `user_id` | `uuid` | NOT NULL, FK → `profiles(id)` ON DELETE CASCADE | RLS 단순화용 유저 ID |
| `stage_id` | `smallint` | NOT NULL, FK → `stages(id)` | 단계 번호 |
| `attempt_no` | `integer` | NOT NULL DEFAULT `1` | 도전 번호 |
| `kind` | `text` | NOT NULL, CHECK (`'beam-exit'`, `'beam-bounce'`) | 질문 종류 |
| `question_key` | `text` | NOT NULL | 중복 판정 키 (`beam-exit:15`, `beam-bounce:15` 등) |
| `port_id` | `text` | NOT NULL | 랜턴 포트 (`1..18`, `A..R`) |
| `exit_id` | `text` | NULL | 빛 출구 포트 (`beam-exit`) |
| `beam_color` | `text` | NULL | 최종 빛 색 (`BeamColor`) |
| `bounces` | `smallint` | NULL | 반사 횟수 (`beam-bounce`) |
| `absorbed` | `boolean` | NOT NULL DEFAULT `false` | 흑요석 소멸 여부 |
| `asked_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 질문 시각 |

- **유니크 제약**: `UNIQUE (progress_id, attempt_no, question_key)` → 재질문 시 행동 횟수 유지 보장

### 4.5 `stage_submissions` (오늘의 챌린지 설계도 제출 이력)

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `id` | `bigint` | PK GENERATED ALWAYS AS IDENTITY | 제출 ID |
| `progress_id` | `uuid` | NOT NULL, FK → `stage_progress(id)` ON DELETE CASCADE | 소속 진행 상태 |
| `user_id` | `uuid` | NOT NULL, FK → `profiles(id)` ON DELETE CASCADE | 플레이어 |
| `stage_id` | `smallint` | NOT NULL, FK → `stages(id)` | 단계 번호 |
| `attempt_no` | `integer` | NOT NULL | 제출 당시 회차 |
| `attempt_index` | `smallint` | NOT NULL, CHECK (`attempt_index >= 1`) | 해당 도전에서 몇 번째 제출인지 (`1`, `2`, `3`) |
| `guess_pieces` | `jsonb` | NOT NULL | 제출한 조각 배치 |
| `is_correct` | `boolean` | NOT NULL | 정답 여부 |
| `tries_at_submit` | `integer` | NOT NULL | 제출 시점 행동 횟수 |
| `submitted_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 제출 시각 |

### 4.6 `share_snapshots` & `stage_stats` View (기록 공유 & 통계)

**`share_snapshots`** ([src/utils/share.ts](src/utils/share.ts) 공유 기능 확장)

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `short_code` | `text` | PK | 짧은 공유 코드 (예: `a8f3k2`) |
| `user_id` | `uuid` | NOT NULL, FK → `profiles(id)` ON DELETE CASCADE | 작성자 |
| `solved_count` | `smallint` | NOT NULL | 완료 단계 수 |
| `summary` | `jsonb` | NOT NULL | 단계별 상태와 행동 횟수의 공유용 요약 |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 생성 시각 |

**`stage_stats` (SQL View)**
- `stage_progress` + `ssorapa_profiles` 기반 단계별 `clear_count`, `attempt_users`, `avg_best_tries`, `min_best_tries`, `top_nicknames`(최소 행동 횟수 기록의 1등 닉네임 배열, `login_id` 미노출) 집계 제공

---

## 5. Phase 2 — 멀티플레이 (시스템 문제 생성 + 3회 기회)

> **규칙 요약**
> - 별도의 인간 출제자 없이, 게임 시작 시 방에서 선택한 `difficulty`·`mode`에 따라 **내부 로직이 공통 문제를 자동 생성**합니다.
> - 방에 참가한 모든 플레이어는 **탐사자**로서 좌석 순서(`seat_no`)대로 차례를 돌며 질문하거나 설계도를 제출합니다.
> - **오답 시 즉시 탈락하지 않고 총 3번의 제출 기회**(`max_wrong_guesses = 3`)를 가집니다.
> - **3번의 기회를 모두 소진한 플레이어는 차례를 건너뛰고 관전 모드로 전환**되며, 남은 플레이어들끼리 차례를 이어갑니다.
> - 누군가 정답을 맞히거나, 모든 참가자가 3번의 기회를 모두 소진하면 경기가 종료되고 정답 보드가 공개됩니다.

### 5.1 `rooms` (멀티플레이 방 & 차례 상태 — Realtime 구독 대상)

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `id` | `uuid` | PK DEFAULT `gen_random_uuid()` | 방 ID |
| `code` | `text` | UNIQUE NOT NULL | 초대 코드 (예: 6자리 영숫자) |
| `host_id` | `uuid` | NOT NULL, FK → `profiles(id)` | 방장 |
| `difficulty` | `text` | NOT NULL DEFAULT `'medium'`, CHECK (`'easy'`, `'medium'`, `'hard'`) | 시스템 문제 생성 난이도 |
| `mode` | `text` | NOT NULL DEFAULT `'basic'`, CHECK (`'basic'`, `'crystal'`, `'obsidian'`, `'both'`) | 조각 세트 |
| `max_players` | `smallint` | NOT NULL DEFAULT `4`, CHECK (`max_players BETWEEN 2 AND 5`) | 최대 인원 |
| `max_wrong_guesses` | `smallint` | NOT NULL DEFAULT `3`, CHECK (`max_wrong_guesses >= 1`) | **1인당 제출 기회 (기본 3회)** |
| `status` | `text` | NOT NULL DEFAULT `'waiting'`, CHECK (`'waiting'`, `'playing'`, `'finished'`, `'cancelled'`) | 방 상태 |
| `round_no` | `smallint` | NOT NULL DEFAULT `1` | 새 경기 시작 시 1 증가 |
| `current_turn_seat` | `smallint` | NULL | 현재 차례인 `seat_no` |
| `turn_no` | `integer` | NOT NULL DEFAULT `0` | 현재 경기 누적 차례 수 |
| `winner_id` | `uuid` | NULL, FK → `profiles(id)` | 승리자 (전원 3회 소진 시 `NULL`) |
| `started_at` | `timestamptz` | NULL | 경기 시작 시각 |
| `finished_at` | `timestamptz` | NULL | 경기 종료 시각 |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 생성 시각 |

### 5.2 `room_puzzles` (시스템 생성 비밀 문제)
게임 시작 시 내부 배치 생성기가 규칙([SPEC.md](SPEC.md) 배치 규칙 + 난이도 지표)을 통과한 문제를 생성해 저장합니다.

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `id` | `uuid` | PK DEFAULT `gen_random_uuid()` | 문제 ID |
| `room_id` | `uuid` | NOT NULL, FK → `rooms(id)` ON DELETE CASCADE | 소속 방 |
| `round_no` | `smallint` | NOT NULL DEFAULT `1` | 경기 번호 |
| `difficulty` | `text` | NOT NULL | 생성 당시 난이도 |
| `mode` | `text` | NOT NULL | 생성 당시 조각 세트 |
| `piece_ids` | `text[]` | NOT NULL | 사용된 조각 ID 목록 |
| `pieces` | `jsonb` | NOT NULL | **정답 배치** `PiecePlacement[]` |
| `metrics` | `jsonb` | NULL | 최대/평균 반사 횟수, 색 혼합/소멸 포트 수 |
| `seed` | `text` | NULL | 재현/디버깅용 시드 |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 생성 시각 |

- **유니크 제약**: `UNIQUE (room_id, round_no)`
- **보안(RLS)**: `rooms.status = 'finished'`일 때만 방 참가자에게 `SELECT` 허용 (진행 중에는 서버만 접근)

### 5.3 `room_players` (방 참가자 상태 — Realtime 구독 대상)
`is_eliminated` 없이 `wrong_guesses`와 `rooms.max_wrong_guesses`로 남은 제출 기회를 관리합니다.

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `id` | `uuid` | PK DEFAULT `gen_random_uuid()` | 참가 레코드 ID |
| `room_id` | `uuid` | NOT NULL, FK → `rooms(id)` ON DELETE CASCADE | 소속 방 |
| `user_id` | `uuid` | NOT NULL, FK → `profiles(id)` ON DELETE CASCADE | 플레이어 |
| `seat_no` | `smallint` | NOT NULL | 차례 순서 (`1..max_players`) |
| `is_ready` | `boolean` | NOT NULL DEFAULT `false` | 대기실 준비 상태 |
| `wrong_guesses` | `smallint` | NOT NULL DEFAULT `0`, CHECK (`wrong_guesses >= 0`) | 현재 경기 오답 수 (남은 제출 기회 = `max_wrong_guesses - wrong_guesses`, `>= max_wrong_guesses` 시 차례 건너뛰고 관전 전환) |
| `joined_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 입장 시각 |

- **유니크 제약**: `UNIQUE (room_id, user_id)`, `UNIQUE (room_id, seat_no)`

### 5.4 `room_player_drafts` (멀티플레이 개인 복원 설계도 — 본인 전용)
`room_players`는 Realtime으로 전원이 구독하므로, 상대방에게 추리 배치가 노출되지 않도록 개인 임시 배치만 별도 테이블로 분리합니다.

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `room_player_id` | `uuid` | PK, FK → `room_players(id)` ON DELETE CASCADE | 참가 레코드 ID |
| `user_id` | `uuid` | NOT NULL, FK → `profiles(id)` ON DELETE CASCADE | 본인 확인용 유저 ID |
| `round_no` | `smallint` | NOT NULL DEFAULT `1` | 경기 번호 |
| `draft_guess` | `jsonb` | NOT NULL DEFAULT `'[]'::jsonb` | 본인 복원 설계도 배치 |
| `updated_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 수정 시각 |

### 5.5 `room_actions` (실시간 공유 질문/이벤트 로그 — Realtime 구독 대상)
방의 모든 참가자에게 실시간으로 공유되는 차례별 질문 결과와 공개 제출 결과입니다.

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `id` | `bigint` | PK GENERATED ALWAYS AS IDENTITY | 행동 ID |
| `room_id` | `uuid` | NOT NULL, FK → `rooms(id)` ON DELETE CASCADE | 소속 방 |
| `round_no` | `smallint` | NOT NULL | 경기 번호 |
| `turn_no` | `integer` | NOT NULL | 차례 번호 |
| `actor_id` | `uuid` | NOT NULL, FK → `profiles(id)` | 행동한 플레이어 |
| `kind` | `text` | NOT NULL, CHECK (`'beam-exit'`, `'beam-bounce'`, `'submit'`) | 행동 종류 |
| `question_key` | `text` | NULL | 질문 중복 방지 키 (`submit`은 `NULL`) |
| `port_id` | `text` | NULL | 질문 포트 |
| `exit_id` | `text` | NULL | 빛 출구 포트 |
| `beam_color` | `text` | NULL | 최종 빛 색 |
| `bounces` | `smallint` | NULL | 반사 횟수 |
| `absorbed` | `boolean` | NOT NULL DEFAULT `false` | 흑요석 소멸 여부 |
| `is_correct` | `boolean` | NULL | `kind = 'submit'`일 때 정오답 여부만 공개 |
| `remaining_attempts` | `smallint` | NULL | `kind = 'submit'` 오답 시 남은 제출 기회 (`2`, `1`, `0`) |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 기록 시각 |

- **부분 유니크 인덱스**: `UNIQUE (room_id, round_no, question_key) WHERE question_key IS NOT NULL`

### 5.6 `room_submissions` (설계도 제출 상세 — 게임 중 비공개)
오답 제출 시 다른 플레이어에게 내 배치가 힌트로 노출되는 것을 막기 위해 분리합니다.

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| `id` | `bigint` | PK GENERATED ALWAYS AS IDENTITY | 제출 ID |
| `room_id` | `uuid` | NOT NULL, FK → `rooms(id)` ON DELETE CASCADE | 소속 방 |
| `round_no` | `smallint` | NOT NULL | 경기 번호 |
| `action_id` | `bigint` | NOT NULL, FK → `room_actions(id)` ON DELETE CASCADE | 연결된 공개 이벤트 ID |
| `user_id` | `uuid` | NOT NULL, FK → `profiles(id)` | 제출자 |
| `attempt_index` | `smallint` | NOT NULL, CHECK (`attempt_index >= 1`) | 몇 번째 제출 기회인지 (`1`, `2`, `3`) |
| `guess_pieces` | `jsonb` | NOT NULL | 제출한 조각 배치 |
| `is_correct` | `boolean` | NOT NULL | 정답 여부 |
| `submitted_at` | `timestamptz` | NOT NULL DEFAULT `now()` | 제출 시각 |

---

## 6. 멀티플레이 처리 흐름

```mermaid
sequenceDiagram
    participant Host as 방장 클라이언트
    participant P2 as 참가자 클라이언트
    participant EF as Edge Function (게임 서버)
    participant DB as Supabase Postgres + Realtime

    Host->>DB: rooms 생성 (difficulty, mode, max_wrong_guesses=3)
    P2->>DB: room_players 입장 & is_ready=true
    Host->>EF: start-room-game(room_id)
    EF->>EF: 난이도/모드 기준 내부 로직으로 퍼즐 생성 및 검증
    EF->>DB: room_puzzles INSERT + rooms(status='playing', current_turn_seat=1)
    DB-->>Host: Realtime 브로드캐스트 (게임 시작)
    DB-->>P2: Realtime 브로드캐스트 (게임 시작)

    Host->>EF: room-action (beam-exit / beam-bounce)
    EF->>DB: room_puzzles 조회 → 시뮬레이션 → room_actions INSERT + 다음 차례 이동
    DB-->>Host: Realtime 브로드캐스트 (질문 결과 공유)
    DB-->>P2: Realtime 브로드캐스트 (질문 결과 공유)

    P2->>EF: room-action (submit, guess_pieces)
    EF->>DB: 정답 비교 → room_submissions INSERT
    alt 정답
        EF->>DB: rooms(status='finished', winner_id=P2) + room_actions INSERT
        DB-->>Host: 승리 및 room_puzzles 정답 공개
        DB-->>P2: 승리 및 room_puzzles 정답 공개
    else 오답 (wrong_guesses < 3)
        EF->>DB: room_players(wrong_guesses + 1) + room_actions(is_correct=false, remaining_attempts) + 다음 활성 차례 이동
        DB-->>Host: 오답 & 남은 제출 기회 브로드캐스트 (배치 비공개)
        DB-->>P2: 오답 & 남은 제출 기회 브로드캐스트 (계속 참여 가능)
    else 개인 3회 소진 (다른 생존자 존재)
        EF->>DB: room_players(wrong_guesses = 3) + room_actions(is_correct=false, remaining_attempts=0) + 소진자 건너뛰고 다음 차례 이동
        DB-->>Host: 관전 전환 & 다음 차례 브로드캐스트
        DB-->>P2: 기회 소진 → 차례 건너뛰고 관전 모드 전환
    else 오답 후 전원 3회 소진
        EF->>DB: rooms(status='finished', winner_id=NULL)
        DB-->>Host: 전원 실패 종료 & room_puzzles 정답 공개
        DB-->>P2: 전원 실패 종료 & room_puzzles 정답 공개
    end
```

---

## 7. Supabase RLS (Row Level Security) 정책 요약

모든 테이블에 `ENABLE ROW LEVEL SECURITY`를 적용합니다.

| 테이블 | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| `profiles` | **`auth.uid() = id` 본인만 조회 (`login_id` 타인 노출 금지)** | `auth.uid() = id` 본인만 수정 (`login_id` 변경 불가, 가입 시 트리거로 생성) |
| `public_profiles` *(View)* | 인증된 사용자에게 `id`, `nickname`만 공개 | 읽기 전용 |
| `password_reset_logs` | 클라이언트 접근 완전 차단 | 서버(Edge Function / service role)만 |
| `stages` | `is_published = true` 전체 공개 | 서비스 롤(관리자)만 |
| `stage_solutions` | 보안안: 차단 / 경량안: 공개 | 서비스 롤(관리자)만 |
| `stage_progress` | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `stage_questions` | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `stage_submissions` | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `share_snapshots` | `short_code` 기준 전체 공개 | `auth.uid() = user_id` |
| `rooms` | 해당 방 참가자(또는 코드 입장 시) | 방 생성/대기실 설정은 방장, 진행 상태 전이는 서버(Edge Function) |
| `room_puzzles` | **`rooms.status = 'finished'`일 때만 방 참가자 허용** | 서버(Edge Function / service role)만 |
| `room_players` | 같은 방 참가자 | 입장/준비 토글은 본인, `wrong_guesses` 갱신은 서버만 |
| `room_player_drafts` | `auth.uid() = user_id` 본인만 | `auth.uid() = user_id` 본인만 |
| `room_actions` | 같은 방 참가자 | 서버(Edge Function / service role)만 |
| `room_submissions` | 본인(`auth.uid() = user_id`) 또는 `rooms.status = 'finished'`일 때 방 참가자 | 서버(Edge Function / service role)만 |

---

## 8. JSONB 데이터 규약

기존 [index.html](index.html) 및 [src/game-spec.ts](src/game-spec.ts)의 내부 표현과 일치시켜 직렬화 변환 비용을 최소화합니다.

### `pieces` / `draft_guess` / `guess_pieces`
```json
[
  { "pieceId": "ruby", "x": 3, "y": 6, "rot": 2, "flip": true },
  { "pieceId": "amber", "x": 6, "y": 5, "rot": 1, "flip": false },
  { "pieceId": "sapphire", "x": 1, "y": 2, "rot": 1, "flip": true },
  { "pieceId": "opal-square", "x": 7, "y": 3, "rot": 3, "flip": false },
  { "pieceId": "opal-triangle", "x": 5, "y": 2, "rot": 3, "flip": false }
]
```
- `pieceId`: `'ruby' | 'amber' | 'sapphire' | 'opal-square' | 'opal-triangle' | 'crystal' | 'obsidian'`
- `x`: `0..9`, `y`: `0..7` (회전·뒤집기 정규화 후 좌상단 격자점)
- `rot`: `0 | 1 | 2 | 3` (시계 방향 90도 단위 회전 횟수)
- `flip`: `boolean` (좌우 뒤집기 여부)

### `metrics` (`stage_solutions`, `room_puzzles`)
```json
{
  "maxBounces": 7,
  "avgBounces": 1.47,
  "mixedColorPorts": 6,
  "absorbedPorts": 6
}
```

### `summary` (`share_snapshots`)
```json
{
  "stages": [
    { "stage": 1, "difficulty": "easy", "status": "solved", "tries": 6 },
    { "stage": 2, "difficulty": "easy", "status": "solved", "tries": 8 }
  ]
}
```

---

## 9. 주요 인덱스 & Realtime 활성화 대상

### 권장 인덱스
- `profiles(lower(login_id))` (UNIQUE — 대소문자 무시 아이디 중복 방지)
- `password_reset_logs(lower(login_id), created_at DESC)` (비밀번호 재설정 Rate Limit 조회)
- `stage_progress(user_id, stage_id)` (UNIQUE)
- `stage_questions(progress_id, attempt_no, question_key)` (UNIQUE)
- `stage_questions(progress_id, attempt_no, asked_at)` (질문 로그 정렬 조회)
- `rooms(code)` (UNIQUE), `rooms(status, created_at DESC)`
- `room_puzzles(room_id, round_no)` (UNIQUE)
- `room_players(room_id, user_id)` (UNIQUE), `room_players(room_id, seat_no)` (UNIQUE)
- `room_actions(room_id, round_no, question_key) WHERE question_key IS NOT NULL` (부분 UNIQUE)
- `room_actions(room_id, round_no, id)` (실시간 로그 순차 조회)
- `room_submissions(room_id, round_no, user_id)`

### Supabase Realtime Publication 대상 테이블
- `public.rooms`
- `public.room_players`
- `public.room_actions`

*(주의: `room_puzzles`, `room_player_drafts`, `room_submissions`는 스포일러 방지를 위해 Realtime Publication에 포함하지 않습니다.)*
