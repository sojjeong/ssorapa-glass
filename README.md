# 쏘라파 글라스

창틀에 빛을 비춰 출구와 색깔을 확인하고, 그 단서로 스테인드 글라스 조각의 위치와 방향을 찾아 창을 복원하는 웹 보드게임입니다.

## 기술 스택

- **Frontend (`apps/web`)**: React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Zustand, Lucide React
- **Shared Core (`packages/game-engine`, `packages/shared`)**: 순수 TypeScript 광선 시뮬레이터·배치 규칙 검증기·자동 퍼즐 생성기·Zod 스키마 (Vitest 단위 테스트)
- **Backend & DB (`supabase/`)**: Supabase PostgreSQL 17, Auth, Realtime, Edge Functions (`auth-signup`, `reset-password`, `singleplay-action`, `room-manage`, `room-action`)

## 주요 문서

- [RULES.md](RULES.md) — 게임 규칙 (오늘의 챌린지 / 멀티플레이 2~5인 / 공통 3회 제출 기회)
- [SPEC.md](SPEC.md) — 보드 좌표계, 7종 조각 기하 스펙, 빛 반사·혼합 규칙
- [DESIGN.md](DESIGN.md) — 밝게·어둡게·시스템 설정 테마 및 화면 규격
- [DB_DESIGN.md](DB_DESIGN.md) — Supabase PostgreSQL 테이블, RLS, Realtime 설계

## 개발 및 실행

```bash
# 의존성 설치
npm install

# 개발 서버 실행 (apps/web)
npm run dev

# 타입 체크 / 코어 엔진 테스트 / 전체 빌드
npm run typecheck
npm run test
npm run build
```

환경 변수는 `apps/web/.env.example`을 참고하여 `apps/web/.env.local`에 설정합니다.

오늘의 챌린지 변경을 배포할 때는 Supabase 마이그레이션을 먼저 적용하고 Edge Functions와 웹 앱을 이어서 배포합니다. `master` 브랜치에 `supabase/functions/**` 또는 `supabase/config.toml` 변경이 푸시되면 `.github/workflows/deploy-supabase-functions.yml` 워크플로가 Edge Functions를 자동 배포합니다(GitHub 저장소 시크릿 `SUPABASE_ACCESS_TOKEN` 필요). 한국 시간 0시에 새 날짜가 시작되며, 해당 날짜의 첫 요청이 공통 문제 10개를 생성합니다. 루트의 `index.html`은 로컬에서 날짜별 문제를 생성하는 독립 실행판입니다.
