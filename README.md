# 쏘라파 글라스 (SSORAPA GLASS)

대성당 스테인드글라스 논리 추리 웹 보드게임 — **Full-Stack TypeScript 모노레포 + Supabase**

## 기술 스택

- **Frontend (`apps/web`)**: React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Zustand, Lucide React
- **Shared Core (`packages/game-engine`, `packages/shared`)**: 순수 TypeScript 광선 시뮬레이터·배치 규칙 검증기·자동 퍼즐 생성기·Zod 스키마 (Vitest 단위 테스트)
- **Backend & DB (`supabase/`)**: Supabase PostgreSQL 17, Auth, Realtime, Edge Functions (`auth-signup`, `reset-password`, `singleplay-action`, `room-manage`, `room-action`)

## 주요 문서

- [RULES.md](RULES.md) — 게임 규칙 (오늘의 챌린지 / 실시간 멀티 2~5인 / 공통 3회 제출 기회)
- [SPEC.md](SPEC.md) — 보드 좌표계, 7종 조각 기하 스펙, 빛 반사·혼합 규칙
- [DESIGN.md](DESIGN.md) — 라이트/다크/시스템 디자인 시스템 토큰 및 UI 규격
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
