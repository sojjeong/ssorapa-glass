import { BEAM_COLOR_KO, PIECE_BY_ID, type BeamColor } from '@ssorapa/game-engine';
import { RESTORATION_GOAL } from '../gameCopy';
import { BEAM_FILL, PIECE_FILL } from '../styles/gameColors';

const MIX_ROWS: readonly { inputs: readonly BeamColor[]; result: BeamColor }[] = [
  { inputs: ['red', 'yellow'], result: 'orange' },
  { inputs: ['red', 'blue'], result: 'purple' },
  { inputs: ['yellow', 'blue'], result: 'green' },
  { inputs: ['red', 'yellow', 'blue'], result: 'black' },
  { inputs: ['red', 'white'], result: 'pink' },
  { inputs: ['yellow', 'white'], result: 'lemon' },
  { inputs: ['blue', 'white'], result: 'sky' },
  { inputs: ['orange', 'white'], result: 'light-orange' },
  { inputs: ['purple', 'white'], result: 'light-purple' },
  { inputs: ['green', 'white'], result: 'light-green' },
  { inputs: ['red', 'yellow', 'blue', 'white'], result: 'gray' },
];

export function RulesDetails() {
  return (
    <div className="space-y-3">
      <p className="hint">{RESTORATION_GOAL}</p>
      <details className="sg-details" open>
        <summary>빛 혼합 규칙</summary>
        <p>
          빛이 조각에 반사되면 닿은 조각의 색깔이 섞여 출구로 나와요. 같은 색깔은 여러 번 닿아도
          한 번만 섞여요.
        </p>

        <div className="mix-grid">
          {MIX_ROWS.map(({ inputs, result }) => (
            <div key={result} className="mix-chip">
              <span style={{ color: 'var(--muted)' }}>
                {inputs.map((color) => BEAM_COLOR_KO[color]).join(' + ')}
              </span>
              <span className="inline-flex items-center font-bold">
                <span
                  className="swatch"
                  style={{
                    background: BEAM_FILL[result],
                    width: 14,
                    height: 14,
                    marginRight: 5,
                  }}
                />
                {BEAM_COLOR_KO[result]}
              </span>
            </div>
          ))}
        </div>

        <p style={{ marginTop: 12 }}>
          <b>{PIECE_BY_ID.crystal.nameKo}</b>에서 빛이 반사돼도 색깔은 바뀌지 않아요.
        </p>
        <p>
          <b>{PIECE_BY_ID.obsidian.nameKo}</b>에 닿으면 빛이 흡수돼요. 이때 빛 단서에는 흡수 여부가
          표시돼요. 복원 설계도에는 흑요석이 차지하는 두 칸의 위치만 맞으면 정답으로 인정돼요.
        </p>
        <p>
          오늘의 챌린지에서 같은 빛 단서를 다시 확인해도 행동 횟수는 늘지 않아요. 멀티플레이에서
          이미 공유된 빛 단서는 기록에서 확인할 수 있어요.
        </p>
      </details>

      <details className="sg-details" open>
        <summary>배치 규칙 및 조각 안내</summary>
        <p>
          빛 단서에서 알아낸 조각의 위치와 방향을 복원 설계도에 옮겨요. 원래 창의 조각과 복원
          설계도의 조각에는 같은 배치 규칙이 적용돼요.
        </p>
        <ul>
          <li>
            <b>격자 일치</b>: 조각의 꼭짓점과 보드의 격자 점이, 조각 안의 선과 보드의 격자 선이
            정확히 일치하도록 놓습니다. 회전은 90도 단위로만 가능합니다.
          </li>
          <li>
            <b>창틀 내부 배치</b>: 조각이 보드의 가장자리 선에 닿을 수는 있지만, 격자 밖으로 벗어날
            수 없습니다.
          </li>
          <li>
            <b>변 접촉 금지</b>: 조각의 가장자리 선(변)끼리는 맞닿도록 놓을 수 없습니다. 단,
            꼭짓점과 선, 꼭짓점과 꼭짓점이 맞닿는 것은 가능합니다.
          </li>
          <li>
            <b>완전 은폐 금지</b>: 보드의 가장자리에서 바라봤을 때, 어떤 한 조각이 다른 조각들에
            둘러싸여 완전히 보이지 않도록 놓을 수 없습니다.
          </li>
        </ul>
        <p>
          <b>조각 모양</b> (기본 5조각 + 확장 2조각)
        </p>
        <ul>
          <li>
            <span className="swatch" style={{ background: PIECE_FILL.red }} />
            <b>{PIECE_BY_ID.ruby.nameKo}</b> — 평행사변형, 가로 3칸 × 세로 1칸이고 위변이 1칸 밀려 있어요.
          </li>
          <li>
            <span className="swatch" style={{ background: PIECE_FILL.yellow }} />
            <b>{PIECE_BY_ID.amber.nameKo}</b> — 직각이등변삼각형, 직각을 낀 두 변이 각 2칸이에요.
          </li>
          <li>
            <span className="swatch" style={{ background: PIECE_FILL.blue }} />
            <b>{PIECE_BY_ID.sapphire.nameKo}</b> — 큰 이등변삼각형, 밑변 4칸에 높이 2칸이에요.
          </li>
          <li>
            <span className="swatch" style={{ background: PIECE_FILL.white }} />
            <b>{PIECE_BY_ID['opal-square'].nameKo}</b> — 대각선이 2칸 × 2칸인 마름모예요.
          </li>
          <li>
            <span className="swatch" style={{ background: PIECE_FILL.white }} />
            <b>{PIECE_BY_ID['opal-triangle'].nameKo}</b> — 사파이어와 같은 큰 이등변삼각형(밑변 4칸, 높이 2칸)이에요.
          </li>
          <li>
            <span className="swatch" style={{ background: PIECE_FILL.transparent }} />
            <b>{PIECE_BY_ID.crystal.nameKo}</b> (7·9·10단계) — 밑변 2칸·높이 1칸인 이등변삼각형이에요.
          </li>
          <li>
            <span className="swatch" style={{ background: PIECE_FILL.black }} />
            <b>{PIECE_BY_ID.obsidian.nameKo}</b> (8·10단계) — 가로 2칸·세로 1칸 직사각형이에요.
          </li>
        </ul>
      </details>
    </div>
  );
}
