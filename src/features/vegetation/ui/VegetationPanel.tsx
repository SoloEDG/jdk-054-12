import type { Brush, Landscape } from "../../../shared/document";
import { vegetationCoverage } from "../lib/coverage";
import { SPECIES } from "../lib/species";
import { plantSafety } from "../model/uproot";

const TOOLS: { id: Brush; label: string }[] = [
  { id: "plant", label: "浅根草坡" },
  { id: "shrub", label: "深根灌木" },
  { id: "tree", label: "乔木" },
  { id: "clear", label: "移除植被" },
];

export function VegetationPanel({
  state,
  tool,
  choose,
  applyPreset,
}: {
  state: Landscape;
  tool: Brush;
  choose: (tool: Brush) => void;
  applyPreset: (kind: "grass" | "deep") => void;
}) {
  const alive = state.plantsDeep.filter((plant) => plant.alive);
  const atRisk = alive.filter((plant) => plantSafety(state, plant).safety < 0.95);
  const uprooted = state.events.length;
  return (
    <section>
      <h2>
        植被配置 <span>草被 {(vegetationCoverage(state.plants) * 100).toFixed(1)}%</span>
      </h2>
      <div className="segmented tool-grid">
        {TOOLS.map((item) => (
          <button key={item.id} aria-pressed={tool === item.id} onClick={() => choose(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <dl className="spec-list">
        {(["shrub", "tree"] as const).map((id) => {
          const spec = SPECIES[id];
          return (
            <div key={id} className="spec-row">
              <dt>{spec.label}</dt>
              <dd>
                根深 {spec.rootDepth.toFixed(1)} 格 · 抗拔 {spec.pullout.toFixed(2)} · 截雨{" "}
                {Math.round(spec.canopy * 100)}%
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="segmented preset-row">
        <button onClick={() => applyPreset("grass")}>等覆盖：一片浅根草</button>
        <button onClick={() => applyPreset("deep")}>等覆盖：深根乔灌</button>
      </div>
      <dl>
        <div>
          <dt>存活深根植株</dt>
          <dd>{alive.length}</dd>
        </div>
        <div>
          <dt>临界可能拔出</dt>
          <dd data-testid="at-risk" className={atRisk.length ? "warning" : ""}>
            {atRisk.length}
          </dd>
        </div>
        <div>
          <dt>已拔起（实际起动）</dt>
          <dd data-testid="uprooted">{uprooted}</dd>
        </div>
      </dl>
      <p>
        长期浸水会削弱根土结合（结合力随根盘饱和衰减）；草坡只减速冲刷，深根植株在安全系数跌破临界时整株拔起、根盘带走真实土体并可能横槽挡水。补种不能恢复已流失的土体。
      </p>
    </section>
  );
}
