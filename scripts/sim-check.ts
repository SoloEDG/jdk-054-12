/**
 * 无头仿真校验：不依赖 DOM，直接跑模型管线。
 * 运行：node --experimental-strip-types scripts/sim-check.ts
 */
import { initialLandscape } from "../src/features/terrain/model/initial.ts";
import { applyDeepPreset, applyGrassPreset, sculpt } from "../src/features/terrain/model/sculpt.ts";
import { addRain } from "../src/features/rainfall/model/rain.ts";
import { transport } from "../src/features/river/model/transport.ts";
import { driftLogs } from "../src/features/river/model/driftLogs.ts";
import { erode } from "../src/features/river/lib/erosion.ts";
import { evaluateUproot, plantSafety } from "../src/features/vegetation/model/uproot.ts";
import { updateMoisture } from "../src/features/vegetation/model/moisture.ts";
import { vegetationResistance } from "../src/features/vegetation/model/resistance.ts";
import { landscapeBudget } from "../src/features/river/lib/budget.ts";
import { total } from "../src/shared/grid.ts";

const DT = 0.4;
function run(state: ReturnType<typeof initialLandscape>, rain: number, steps: number, label: string) {
  const weather = { rain, evaporation: 0.002 };
  let s = state;
  let firstUproot: number | undefined;
  for (let i = 0; i < steps; i++) {
    s = addRain(s, weather, DT);
    s = updateMoisture(s, DT);
    s = transport(s, DT);
    const before = s.events.length;
    s = evaluateUproot(s, DT);
    if (s.events.length > before && firstUproot === undefined) firstUproot = s.time + DT;
    s = driftLogs(s, DT);
    s = erode(s, vegetationResistance(s), DT);
    s = { ...s, time: s.time + DT };
  }
  const b = landscapeBudget(s, state);
  const alive = s.plantsDeep.filter((p) => p.alive);
  const minSafety = alive.length ? Math.min(...alive.map((p) => plantSafety(s, p).safety)) : NaN;
  console.log(`\n=== ${label} ===`);
  console.log(`时长 ${(steps * DT).toFixed(1)}h, 雨强 ${Math.round(rain * 300)} mm/h`);
  console.log(`深根植株 存活 ${alive.length}/${s.plantsDeep.length}, 拔起 ${s.events.length}, 首次起动 t=${firstUproot?.toFixed(1) ?? "—"}h`);
  console.log(`最低安全系数 ${minSafety.toFixed(2)}, 倒木 ${s.logs.length}, 阻塞格 ${s.blockage.filter((v) => v > 0).length}`);
  console.log(`床面侵蚀(不含根盘) ${b.erosion.toFixed(3)}, 根盘携土 ${b.logSoil.toFixed(3)}, 输出泥沙 ${s.outSediment.toFixed(3)}`);
  console.log(`截雨 ${b.intercepted.toFixed(2)}, 地表存水 ${b.water.toFixed(2)}`);
  console.log(`固体残差 ${b.solidError.toExponential(1)}, 水量残差 ${b.waterError.toExponential(1)}`);
  if (s.events[0]) {
    const e = s.events[0];
    console.log(`首事件: ${e.species} #${e.plantId} reason=${e.reason} safety=${e.safety.toFixed(2)} bond=${e.bond.toFixed(2)} soil=${e.soil.toFixed(2)} water=${e.water.toFixed(2)}`);
  }
  return s;
}

// 场景 A：等覆盖浅根草 —— 短暴雨
const grassShort = applyGrassPreset(initialLandscape());
run(grassShort, 0.14, 12, "A1 浅根草 · 短暴雨(4.8h)");
// 场景 A2：浅根草 —— 长时间饱和小雨
const grassLong = applyGrassPreset(initialLandscape());
run(grassLong, 0.04, 80, "A2 浅根草 · 长饱和(32h)");

// 场景 B：等覆盖深根乔灌 —— 短暴雨
const deepShort = applyDeepPreset(initialLandscape());
run(deepShort, 0.14, 12, "B1 深根乔灌 · 短暴雨(4.8h)");
// 场景 B2：深根 —— 长时间饱和
const deepLong = applyDeepPreset(initialLandscape());
run(deepLong, 0.04, 80, "B2 深根乔灌 · 长饱和(32h)");

// 场景 C：无植被对照
run(initialLandscape(), 0.14, 12, "C 裸坡 · 短暴雨(4.8h)");

// 场景 D：拔起后补种不能恢复土体
const d0 = applyDeepPreset(initialLandscape());
let d = d0;
const w = { rain: 0.14, evaporation: 0.002 };
for (let i = 0; i < 20; i++) {
  d = addRain(d, w, DT); d = updateMoisture(d, DT); d = transport(d, DT);
  d = evaluateUproot(d, DT); d = driftLogs(d, DT); d = erode(d, vegetationResistance(d), DT); d = { ...d, time: d.time + DT };
}
const bedBeforeReplant = total(d.bed);
d = sculpt(d, 20, 20, 6, 0.25, "plant");
const bedAfterReplant = total(d.bed);
console.log(`\n=== D 补种守恒 ===`);
console.log(`补种前 bed=${bedBeforeReplant.toFixed(3)}, 补种后 bed=${bedAfterReplant.toFixed(3)}, 差值=${(bedAfterReplant - bedBeforeReplant).toExponential(1)} (须为 0)`);

// 场景 E：倒木挡水→绕流→出库/解体 链路追踪
let e: any = applyDeepPreset(initialLandscape());
const eInitial = e;
const ew = { rain: 0.05, evaporation: 0.002 };
let maxBlocked = 0; let settled = 0;
for (let i = 0; i < 150; i++) {
  e = addRain(e, ew, DT); e = updateMoisture(e, DT); e = transport(e, DT);
  e = evaluateUproot(e, DT); e = driftLogs(e, DT); e = erode(e, vegetationResistance(e), DT);
  e = { ...e, time: e.time + DT };
  maxBlocked = Math.max(maxBlocked, e.blockage.filter((v: number) => v > 0).length);
  settled = Math.max(settled, e.logs.filter((l: any) => !l.moving).length);
}
const logsLeft = e.logs.length;
const soilInLogs = e.logs.reduce((a: number, l: any) => a + l.soil, 0);
const uprootSoil = e.events.reduce((a: number, ev: any) => a + ev.soil, 0);
console.log(`\n=== E 倒木链路（60h）===`);
console.log(`峰值阻塞格 ${maxBlocked}, 峰值沉降倒木 ${settled}, 残留倒木 ${logsLeft}/${e.events.length}, 根盘残土 ${soilInLogs.toFixed(2)}`);
console.log(`拔起携土合计 ${uprootSoil.toFixed(2)}；已蚀解/出库离账 ${(uprootSoil - soilInLogs).toFixed(2)}（守恒：残土+离账=携土）`);
console.log(`最终固体残差 ${landscapeBudget(e, eInitial).solidError.toExponential(1)}`);
