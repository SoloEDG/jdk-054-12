import type { Landscape } from "../../../shared/document";
import { landscapeBudget } from "../lib/budget";
const LAYERS = [
  ["water", "积水"],
  ["flow", "流路"],
  ["moisture", "土壤含水"],
  ["stability", "根盘稳定"],
  ["blockage", "倒木挡水"],
] as const;
export function RiverPanel({
  state,
  initial,
  layer,
  setLayer,
}: {
  state: Landscape;
  initial: Landscape;
  layer: string;
  setLayer: (layer: string) => void;
}) {
  const budget = landscapeBudget(state, initial);
  return (
    <section>
      <h2>河流演化</h2>
      <div className="segmented layer-grid">
        {LAYERS.map(([id, label]) => (
          <button key={id} aria-pressed={layer === id} onClick={() => setLayer(id)}>
            {label}
          </button>
        ))}
      </div>
      <dl>
        <div>
          <dt>地表+根盘存水</dt>
          <dd data-testid="water">{budget.water.toFixed(2)}</dd>
        </div>
        <div>
          <dt>悬浮泥沙</dt>
          <dd data-testid="sediment">{budget.sediment.toFixed(3)}</dd>
        </div>
        <div>
          <dt>根盘携带土体</dt>
          <dd data-testid="log-soil">{budget.logSoil.toFixed(3)}</dd>
        </div>
        <div>
          <dt>输出泥沙</dt>
          <dd>{state.outSediment.toFixed(3)}</dd>
        </div>
        <div>
          <dt>冠层累计截雨</dt>
          <dd>{budget.intercepted.toFixed(2)}</dd>
        </div>
        <div>
          <dt>拔起事件</dt>
          <dd data-testid="uproot-count">{budget.uprootCount}</dd>
        </div>
        <div>
          <dt>固体守恒残差</dt>
          <dd data-testid="mass-error">{budget.solidError.toExponential(1)}</dd>
        </div>
        <div>
          <dt>水量守恒残差</dt>
          <dd data-testid="water-error">{budget.waterError.toExponential(1)}</dd>
        </div>
      </dl>
    </section>
  );
}
