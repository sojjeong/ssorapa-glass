```markdown
# 쏘라파 글라스 (SSORAPA GLASS) — Design System (`design.md`)

> 본 문서는 **쏘라파 글라스**의 시각 언어, 색채, 타이포그래피, 레이아웃, 인터랙션 규격을 정의한다.
> 흔한 SaaS/AI 생성 스타일(네온 블루·퍼플 그라디언트, 과한 유리질 블러, 둥근 카드 남발, 3D 광택)을 배제하고, **건축 도면·고전 출판물·매트한 색유리 공방**의 차분하고 절제된 아날로그 감각을 기준으로 삼는다.

---

## 1. 디자인 철학 (Anti-AI / Craft Editorial)

1. **잉크와 종이, 납과 유리의 물성**
   - 그림자(drop-shadow) 대신 **1px 실선(hairline border)**과 명도 차이로 위계를 나눈다.
   - 그라디언트와 네온 글로우를 사용하지 않는다. 모든 색은 단색(flat)이며, 채도를 살짝 눌러 오래 봐도 눈이 피로하지 않게 만든다.
2. **절제된 직각·미세 라운드**
   - `border-radius: 16px~24px` 같은 말랑한 카드 스타일을 피한다.
   - 건축 설계도·창틀의 인상을 살려 기본 반경은 `2px~4px`, 버튼/배지는 최대 `6px` 이내로 제한한다.
3. **도형의 각도·변이 최우선**
   - 빛의 반사각(45°, 90°)을 계산하는 게임이므로, 장식 요소는 보드 바깥에만 두고 유리 조각 내부는 단색 또는 미세한 질감만 허용한다.
4. **시스템 테마 우선 (`prefers-color-scheme`)**
   - 기본값은 OS/브라우저 설정을 따르며, 사용자가 헤더에서 `system` / `light` / `dark`를 수동 전환할 수 있다.

---

## 2. 컬러 시스템 (Muted Craft Palette)

### 2.1 지양하는 색채 (Do Not Use)
- 고채도 사이버 블루(`#3B82F6`), 보라-파랑 그라디언트, 순검정(`#000000`)과 순백(`#FFFFFF`)의 과도한 대비
- `backdrop-filter: blur()` 남발(글래스모피즘), 다중 발광 그림자

### 2.2 시맨틱 컬러 토큰 (Light / Dark)

* **라이트 모드 (제도지 / 코튼 페이퍼):** 따뜻한 미색 종이 위에 딥 잉크와 웜그레이 선으로 그린 복원 도면.
* **다크 모드 (슬레이트 / 어두운 석재):** 푸른빛 도는 AI 다크모드가 아니라, 차분한 흑연·석판(Charcoal Slate) 톤 위에 절제된 색유리가 놓인 느낌.

```css
:root {
  color-scheme: light dark;

  /* Surface & Canvas (Light: Cotton Paper) */
  --bg-canvas: #F3EFE6;         /* 전체 바탕 */
  --bg-surface: #FAF7F1;        /* 패널·시트 바탕 (순백 지양) */
  --bg-board: #E8E1D3;          /* 10x8 창틀 격자 바탕 */
  --bg-board-hover: #DDD4C3;
  --bg-subtle: #EDE7DB;

  /* Lines & Borders (Hairline System) */
  --border-subtle: #D8D0C0;
  --border-strong: #9E9584;
  --grid-line: #C7BEA9;
  --grid-guide-45: rgba(110, 100, 82, 0.22);
  --lead-line: #262320;         /* 스테인드글라스 납선 */

  /* Typography */
  --text-primary: #221F1B;      /* 워밍 차콜 잉크 */
  --text-secondary: #595247;
  --text-muted: #847C6E;
  --text-inverse: #FAF7F1;

  /* Accent (Muted Mineral Ink) */
  --accent-primary: #2D4A3E;    /* 딥 포레스트/파인 그린 */
  --accent-primary-hover: #21372E;
  --accent-secondary: #8C3B32;  /* 테라코타/옥스블러드 포인트 */
  --accent-gold: #9E7B33;       /* 황동/브라스 톤 */

  /* Status */
  --status-success: #2D6A4F;
  --status-success-bg: #E4EFE8;
  --status-danger: #9B2C2C;
  --status-danger-bg: #F6E5E5;
  --status-warning: #946819;
  --status-warning-bg: #F6EDD8;

  /* External Brand */
  --kakao-bg: #FEE500;
  --kakao-text: #191919;

  /* Radius & Elevation */
  --radius-sm: 2px;
  --radius-md: 4px;
  --radius-lg: 6px;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg-canvas: #171614;       /* 웜 블랙 / 흑연 */
    --bg-surface: #201F1C;      /* 다크 페이퍼/슬레이트 */
    --bg-board: #1B1A17;
    --bg-board-hover: #282622;
    --bg-subtle: #262420;

    --border-subtle: #34312C;
    --border-strong: #57524A;
    --grid-line: #38342E;
    --grid-guide-45: rgba(185, 175, 158, 0.14);
    --lead-line: #11100E;

    --text-primary: #EAE5DA;
    --text-secondary: #AFA89A;
    --text-muted: #7C7569;
    --text-inverse: #171614;

    --accent-primary: #6E9B87;  /* 톤 다운된 세이지 그린 */
    --accent-primary-hover: #83AE9B;
    --accent-secondary: #C96F65;
    --accent-gold: #C9A255;

    --status-success: #5DA27E;
    --status-success-bg: rgba(93, 162, 126, 0.15);
    --status-danger: #D16868;
    --status-danger-bg: rgba(209, 104, 104, 0.15);
    --status-warning: #D1A14B;
    --status-warning-bg: rgba(209, 161, 75, 0.15);
  }
}

:root[data-theme="dark"] {
  --bg-canvas: #171614;
  --bg-surface: #201F1C;
  --bg-board: #1B1A17;
  --bg-board-hover: #282622;
  --bg-subtle: #262420;
  --border-subtle: #34312C;
  --border-strong: #57524A;
  --grid-line: #38342E;
  --grid-guide-45: rgba(185, 175, 158, 0.14);
  --lead-line: #11100E;
  --text-primary: #EAE5DA;
  --text-secondary: #AFA89A;
  --text-muted: #7C7569;
  --text-inverse: #171614;
  --accent-primary: #6E9B87;
  --accent-primary-hover: #83AE9B;
  --accent-secondary: #C96F65;
  --accent-gold: #C9A255;
  --status-success: #5DA27E;
  --status-success-bg: rgba(93, 162, 126, 0.15);
  --status-danger: #D16868;
  --status-danger-bg: rgba(209, 104, 104, 0.15);
  --status-warning: #D1A14B;
  --status-warning-bg: rgba(209, 161, 75, 0.15);
}

```

### 2.3 스테인드글라스 7종 조각 팔레트 (Pigment Glass Tones)

원색을 그대로 쓰지 않고, 실제 안료가 섞인 매트한 유리 조각 톤으로 맞춘다.

| 구분 | 이름 | Hex | 테두리/표현 |
| --- | --- | --- | --- |
| 빨강 (루비) | Muted Ruby | `#B33A40` | `2px solid var(--lead-line)` |
| 노랑 (앰버) | Ochre Amber | `#D49B38` | `2px solid var(--lead-line)` |
| 파랑 (사파이어) | Prussian Blue | `#2E5D88` | `2px solid var(--lead-line)` |
| 흰색 (오팔) | Warm Opal | `#EDE8DE` | `2px solid #7E776B` (배경 대비 확보) |
| 투명 (확장) | Etched Crystal | `rgba(215, 224, 228, 0.28)` | `1.5px dashed #7D8C96` |
| 검정 (확장) | Matte Obsidian | `#2A2927` | `2px solid #6E6A63` (다크모드 묻힘 방지) |

**혼합 빛 결과 배지 (`ray` 응답용):**

* **주홍** `#C85F2A` · **보라** `#6C467A` · **녹색** `#3B7A57` · **검정(3색)** `#1D1C1A`
* **분홍** `#D18290` · **레몬** `#DEC866` · **하늘** `#6B9FC4`
* **연한 주홍** `#DA9570` · **연한 보라** `#9F83AE` · **연한 녹색** `#7BA88E`
* **회색(4색)** `#86827B` · **소멸(흑요석)** `#1A1918` + `✕` 기호

---

## 3. 타이포그래피 (Editorial Hierarchy)

* **타이틀 / 스테이지 번호:** `Gowun Batang` 또는 `Noto Serif KR` (고전 인쇄물·도면 무드)
* **UI / 본문 / 로그:** `Pretendard`
* **숫자 정렬:** 모든 좌표(`1~18`, `A~R`), 트라이 수, 회차는 `font-variant-numeric: tabular-nums;` 고정.

| 용도 | 크기 | 행간 | 자간 | 굵기 |
| --- | --- | --- | --- | --- |
| 게임 타이틀 | `20px ~ 22px` | `1.2` | `-0.01em` | `700` |
| 영문 부제 (`SSORAPA GLASS`) | `10px ~ 11px` | `1.2` | `0.18em` | `500` |
| 섹션 라벨 | `13px` | `1.3` | `0.04em` | `600` |
| 본문 / 로그 | `14px` | `1.5` | `0` | `500` |
| 좌표 / 배지 | `12px` | `1.0` | `0.02em` | `600` |

---

## 4. 컴포넌트 & 레이아웃 규격

### 4.1 상단 헤더

* 그림자 없는 **하단 1px 실선(`border-bottom: 1px solid var(--border-subtle)`)** 구조.
* 좌측: 타이틀(`쏘라파 글라스`) + 현재 단계(`03 / 10`).
* 우측: 텍스트·아이콘 기반의 간결한 버튼(`규칙`, `테마`, `공유`).

### 4.2 10단계 진행 바 (인덱스 탭 스타일)

* 둥근 알약(pill) 대신 **얇은 직사각형 인덱스 칩**(`border-radius: 2px`)으로 구성.
* 난이도는 색상 점(`●`) 하나와 라벨로만 표현:
* 1~3단계: `쉬움` (`--status-success`)
* 4~6단계: `중간` (`--status-warning`)
* 7~10단계: `어려움` (`--accent-secondary`) + 확장 표시(`크리스탈` / `흑요석`)


* 완료된 단계는 하단에 `6T`(6트라이)처럼 간결하게 기록.

### 4.3 10×8 대성당 창틀 보드

* 비율: `aspect-ratio: 10 / 8`, 외곽 이중 프레임(`1px` 실선 + `4px` 여백 + `1px` 실선)으로 건축 도면 느낌을 준다.
* 내부 셀에는 45도 대각선 보조선(`--grid-guide-45`)을 미세하게 깔아 도형 빗변 배치를 돕는다.
* 외곽 좌표(`1~18`, `A~R`)는 랜턴을 쏜 뒤 **결과 색상 작은 사각 칩**을 붙여 한눈에 복기할 수 있게 한다.

### 4.4 모드 전환 & 조작 바

* 보드 하단(또는 우측)에 3등분 세그먼트 탭(`랜턴` / `칸 확인` / `정답 배치`).
* 선택된 탭은 그라디언트나 그림자 없이 `--text-primary` 하단 `2px` 밑줄 또는 `--bg-subtle` 배경 전환으로만 구분한다.

### 4.5 채광 기록표 (Log Table)

* 카드 리스트를 줄줄이 쌓지 않고 표 형식(`border-collapse`)으로 깔끔하게 정리한다.
* 컬럼: `회차` | `경로 (입구→출구)` | `빛 결과` (색상 칩 + 텍스트)

### 4.6 결과 모달 & 카카오톡 공유 버튼

* 모달 역시 `border: 1px solid var(--border-strong)`, 그림자는 최소한(`0 8px 24px rgba(0,0,0,0.08)`)으로 억제.
* 공유 버튼은 카카오톡 공식 식별 컬러(`#FEE500` / `#191919`)를 사용하되 모서리는 `--radius-md`(`4px`)로 정돈한다.

---

## 5. 반응형 구조

* **모바일 (`< 768px`):** 단일 세로 컬럼
1. 헤더 & 10단계 인덱스 바 (가로 스크롤)
2. 모드 전환 탭
3. 10×8 창틀 보드 (좌우 최소 여백으로 최대 크기 확보)
4. 조각 트레이 (정답 배치 모드에서만 크게 노출)
5. 채광 기록표 & 접이식 빛 혼합표


* **데스크톱 (`>= 1024px`):** 비대칭 2열 그리드
* 좌측(62%): 10×8 창틀 보드 + 조각 트레이
* 우측(38%): 모드 전환 + 채광 기록표 + 미니 빛 혼합표



---

## 6. 테마 적용 로직 (System Default + Manual Override)

```ts
export type ThemeMode = 'system' | 'light' | 'dark';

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

```

```