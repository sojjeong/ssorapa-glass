**쏘라파 글라스 (SSORAPA GLASS)》** UI/UX 디자인 시스템 명세서입니다.

* 시스템 설정(`prefers-color-scheme`)을 기본으로 따라가는 **라이트(양피지 설계도) / 다크(어두운 대성당)** 테마 토큰을 정의했습니다.

```markdown
# 쏘라파 글라스 (SSORAPA GLASS) — Design System (`design.md`)

> 스테인드글라스 콘셉트의 논리 추리 웹 보드게임 **쏘라파 글라스**의 시각 언어, 컬러 토큰, 컴포넌트 규격, 반응형 레이아웃 정의서입니다.

---

## 1. 디자인 원칙 (Design Principles)

1. **명확한 기하학 가독성 (Zero-Distortion Geometry)**
   - 도형 외곽선(45°, 90°)이 빛의 반사각 계산의 핵심이므로, 장식적인 텍스처는 은은한 종이/유리 질감 수준으로 제한하고 변(Edge)은 직선·균일한 선 굵기로 처리한다.
2. **색상과 형태의 이중 구분 (Color + Shape / Label)**
   - 빛의 혼합 결과와 유리 조각은 색상뿐만 아니라 **한글/영문 이니셜, 고유 도형 아이콘**을 함께 표기해 색각 이상자 및 다크/라이트 전환 시에도 혼동을 방지한다.
3. **모바일 우선 터치 UX (Thumb-Friendly Grid)**
   - 10×8 격자의 외곽 좌표(`1~18`, `A~R`)는 한 손 탭이 가능하도록 최소 터치 영역을 확보하고, 추리 메모와 랜턴 발사 모드를 명확히 분리한다.
4. **시스템 테마 연동 (System-First Appearance)**
   - 기본값은 OS/브라우저 설정(`prefers-color-scheme`)을 따르며, 사용자가 헤더 토글로 수동 전환(`system` / `light` / `dark`)할 수 있다.

---

## 2. 컬러 시스템 & 라이트/다크 모드 토큰

### 2.1 시맨틱 컬러 토큰 (CSS Variables)

* **라이트 모드 (Light — 대성당 복원 설계도 / 양피지 톤):** 밝은 바탕 위에서 연필·잉크로 도면을 그리는 듯한 차분한 톤.
* **다크 모드 (Dark — 어둠 속 대성당 내부):** 짙은 차콜·네이비 창틀 위로 스테인드글라스 빛이 선명하게 대비되는 톤.

```css
:root {
  color-scheme: light dark;

  /* Background & Surface */
  --bg-canvas: #F6F3EC;        /* 전체 배경 (따뜻한 아이보리/양피지) */
  --bg-surface: #FFFFFF;       /* 카드, 모달, 로그 패널 */
  --bg-board: #ECE7DC;         /* 10×8 창틀 격자 바탕 */
  --bg-board-hover: #E2DACB;   /* 셀/좌표 호버 및 선택 */
  --bg-subtle: #F0ECE3;        /* 보조 배지, 비활성 버튼 */

  /* Border & Grid */
  --border-subtle: #DED8CC;
  --border-strong: #B9B09E;
  --grid-line: #CBC3B3;
  --grid-guide-45: rgba(120, 110, 95, 0.22); /* 45° 대각선 점선 가이드 */
  --lead-line: #2B2A29;        /* 스테인드글라스 납선(외곽선) */

  /* Typography */
  --text-primary: #1F1E1C;
  --text-secondary: #5C5852;
  --text-muted: #8A847A;
  --text-inverse: #FFFFFF;

  /* Accent & Brand (고딕 스테인드글라스 포인트) */
  --accent-primary: #2B4C7E;   /* 딥 사파이어 */
  --accent-primary-hover: #213B63;
  --accent-gold: #B88B36;      /* 클리어/별점/강조 금박 */

  /* Status */
  --status-success: #2E7D5B;
  --status-success-bg: #E6F3EC;
  --status-danger: #B93838;
  --status-danger-bg: #FCEAEA;
  --status-warning: #B7791F;
  --status-warning-bg: #FDF4E3;

  /* Kakao Share */
  --kakao-bg: #FEE500;
  --kakao-text: #191919;
}

/* 시스템 다크모드 자동 적용 (수동 라이트 선택 시 제외) */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg-canvas: #12141A;        /* 어두운 대성당 석재 배경 */
    --bg-surface: #1A1E28;       /* 카드, 모달, 로그 패널 */
    --bg-board: #151922;         /* 창틀 격자 바탕 */
    --bg-board-hover: #222836;
    --bg-subtle: #202532;

    --border-subtle: #2A3142;
    --border-strong: #434C63;
    --grid-line: #2F374A;
    --grid-guide-45: rgba(160, 175, 210, 0.16);
    --lead-line: #101114;

    --text-primary: #F2EFE9;
    --text-secondary: #B4B8C4;
    --text-muted: #787F94;
    --text-inverse: #12141A;

    --accent-primary: #5D8CD6;
    --accent-primary-hover: #7AA3E0;
    --accent-gold: #E0B253;

    --status-success: #4CC38A;
    --status-success-bg: rgba(76, 195, 138, 0.14);
    --status-danger: #E56464;
    --status-danger-bg: rgba(229, 100, 100, 0.14);
    --status-warning: #E6AD4D;
    --status-warning-bg: rgba(230, 173, 77, 0.14);
  }
}

/* 사용자가 수동으로 dark 선택 시 동일 토큰 강제 적용 */
:root[data-theme="dark"] {
  --bg-canvas: #12141A;
  --bg-surface: #1A1E28;
  --bg-board: #151922;
  --bg-board-hover: #222836;
  --bg-subtle: #202532;
  --border-subtle: #2A3142;
  --border-strong: #434C63;
  --grid-line: #2F374A;
  --grid-guide-45: rgba(160, 175, 210, 0.16);
  --lead-line: #101114;
  --text-primary: #F2EFE9;
  --text-secondary: #B4B8C4;
  --text-muted: #787F94;
  --text-inverse: #12141A;
  --accent-primary: #5D8CD6;
  --accent-primary-hover: #7AA3E0;
  --accent-gold: #E0B253;
  --status-success: #4CC38A;
  --status-success-bg: rgba(76, 195, 138, 0.14);
  --status-danger: #E56464;
  --status-danger-bg: rgba(229, 100, 100, 0.14);
  --status-warning: #E6AD4D;
  --status-warning-bg: rgba(230, 173, 77, 0.14);
}

```

### 2.2 스테인드글라스 7종 조각 & 빛 혼합 팔레트

유리 조각 컬러는 라이트/다크 모드 모두에서 선명하게 보이도록 **채도를 살짝 정돈한 매트 글라스 톤**으로 고정합니다.

| 구분 | 이름 | Hex (기본) | 외곽선 / 특이사항 |
| --- | --- | --- | --- |
| 빨강 (루비) | Ruby Glass | `#C83E4D` | 굵은 납선(`--lead-line`) |
| 노랑 (앰버) | Amber Glass | `#E5A93C` | 굵은 납선(`--lead-line`) |
| 파랑 (사파이어) | Sapphire Glass | `#2F6FB3` | 굵은 납선(`--lead-line`) |
| 흰색 (오팔) | Opal Glass | `#F2EFE9` | 밝은 배경 대비용 `#8E8A82` 테두리 |
| 투명 (확장) | Clear Crystal | `rgba(210, 232, 245, 0.35)` | 점선(`dashed`) 또는 은빛 이중 테두리 |
| 검정 (확장) | Obsidian Lead | `#23252A` | 다크모드 묻힘 방지용 `#7A7D85` 메탈 림 테두리 |

**혼합 빛 결과 배지 컬러 (`ray` 응답용):**

* **주홍** `#E06A2B` · **보라** `#7B4B94` · **녹색** `#3B8E61` · **검정(3색 혼합)** `#1E1E20`
* **분홍** `#E58BA0` · **레몬** `#F2D96B` · **하늘** `#78B9E8`
* **연한 주홍** `#F0A57A` · **연한 보라** `#B492CC` · **연한 녹색** `#82C49E`
* **회색(4색 혼합)** `#8E9094` · **소멸(흑요석)** `#141518` + `✕` 아이콘

---

## 3. 타이포그래피 & 간격

* **Display / 타이틀:** `Cormorant Garamond` 또는 `Noto Serif KR` (고딕 대성당의 클래식한 무드)
* **UI / 본문 / 로그:** `Pretendard` (모바일 가독성 및 숫자 정렬 우수)
* **좌표 / 트라이 카운터:** `tabular-nums` 필수 적용 (숫자가 바뀌어도 레이아웃 흔들림 방지)

| 용도 | 크기 | 굵기 | 비고 |
| --- | --- | --- | --- |
| 앱 타이틀 | `20px ~ 24px` | `700` | 영문 부제(`SSORAPA GLASS`)는 자간 `0.12em` |
| 섹션 제목 | `16px` | `600` | 카드/모달 헤더 |
| 본문 / 로그 | `14px` | `500` | 채광 기록 및 룰 요약 |
| 좌표 / 배지 | `12px ~ 13px` | `600` | `1~18`, `A~R`, 난이도 배지 |

---

## 4. 핵심 컴포넌트 규격

### 4.1 상단 헤더 (Top Bar)

* 좌측: **쏘라파 글라스** 로고 + 현재 단계 배지 (예: `Stage 3 / 10`)
* 우측: **규칙 보기(?)** · **테마 전환(라이트/다크/시스템)** · **카카오 공유** 아이콘 버튼

### 4.2 스테이지 선택 바 (10단계 진행률)

* 1~3단계(`쉬움` 초록 점) / 4~6단계(`중간` 금색 점) / 7~10단계(`어려움` 버건디 점 + `크리스탈`/`흑요석` 미니 아이콘)
* 상태별 표현:
* **잠김(`locked`):** 투명도 45% + 자물쇠 아이콘
* **진행 중(`playing`):** `--accent-primary` 테두리 강조
* **성공(`solved`):** 체크 아이콘 + `N트라이` 표시
* **실패(`failed`):** `--status-danger` 테두리 + 재도전 배지



### 4.3 10×8 대성당 창틀 보드 (Interactive Grid)

* **정사각형 비율 유지:** `aspect-ratio: 10 / 8`
* **외곽 좌표 버튼 (`1~18`, `A~R`):**
* 최소 터치 영역 확보 (모바일 기준 `28px+`)
* 이미 랜턴을 쏜 좌표는 결과 색상 점(Dot)을 좌표 옆에 작게 표시해 재질문/추리를 돕는다.


* **내부 격자 셀:**
* 연한 45° 대각선 점선 가이드(`--grid-guide-45`)를 기본으로 표시해 도형 빗변 배치를 돕는다.
* 모드 스위치:
* **랜턴 모드:** 외곽 좌표 클릭 시 빛 발사 → 입구·출구 애니메이션 & 로그 자동 추가 (`tries + 1`)
* **배치(정답) 모드:** 조각 트레이에서 유리 조각을 끌어다 놓거나 탭해 회전/반전 후 `정답 제출`





### 4.4 유리 조각 트레이 (Piece Checklist & Palette)

* 기본 5조각을 1줄(모바일 5열) 또는 2줄로 배치하고, 7~10단계에서 `crystal`/`obsidian` 조각이 있을 때만 확장 배지와 함께 노출한다.
* 각 조각은 실제 격자 비율의 **플랫 2D SVG**로 렌더링하며, 보드에 올려둔 조각은 트레이에서 흐리게(`opacity: 0.4`) 처리한다.

### 4.5 채광 기록표 (Light Log) & 미니 혼합표

* **로그 항목:** `#회차 | 입구 → 출구 | [색상 배지] 색이름`
* 예: `#1  15 → 8  [●] 연한 보라`
* 흑요석 소멸 시: `#4  A → ✕  [●] 소멸됨`


* **미니 혼합표:** 아코디언/접이식 또는 하단 사이드 카드로 항상 빠르게 펼쳐볼 수 있게 배치한다.

### 4.6 결과 모달 & 카카오톡 공유 버튼

* 클리어/실패 시 현재 단계 **트라이 횟수**, **누적 클리어(`N/10`)** 표시
* **카카오톡으로 기록 공유** 버튼: `--kakao-bg` (`#FEE500`) 배경, `--kakao-text` (`#191919`) 텍스트
* 모바일: Web Share API 호출 / PC: 클립보드 복사 후 토스트 알림 (`"기록이 복사되었습니다!"`)



---

## 5. 반응형 레이아웃

* **모바일 (`< 768px`):** 단일 세로 스택
1. 상단 헤더 & 스테이지 칩
2. 모드 전환 세그먼트 (`랜턴` / `정답 배치`)
3. 10×8 창틀 보드 (화면 너비 100% 활용)
4. 조각 트레이 (정답 배치 모드일 때 확장)
5. 채광 기록표 + 접이식 혼합표


* **데스크톱 (`>= 1024px`):** 2열 레이아웃
* **좌측 (60%):** 10×8 창틀 보드 + 하단 조각 트레이
* **우측 (40%):** 모드 전환 + 채광 기록표 + 미니 빛 혼합표 + 단계 진행 요약



---

## 6. 테마 전환 구현 가이드 (System Default + Override)

```ts
type ThemeMode = 'system' | 'light' | 'dark';

export function applyTheme(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === 'system') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', mode);
  }
  localStorage.setItem('ssorapa_theme_mode', mode);
}

export function initTheme() {
  const saved = (localStorage.getItem('ssorapa_theme_mode') as ThemeMode) || 'system';
  applyTheme(saved);
}

```