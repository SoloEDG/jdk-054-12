import type { Landscape } from "../../../shared/document";
import { total } from "../../../shared/grid";
export function landscapeBudget(state: Landscape, initial: Landscape) {
  const logSoil = state.logs.reduce((sum, log) => sum + log.soil, 0);
  const logWater = state.logs.reduce((sum, log) => sum + log.water, 0);
  const initialSolid = total(initial.bed) + total(initial.sediment);
  const initialWater = total(initial.water);
  return {
    water: total(state.water) + logWater,
    sediment: total(state.sediment),
    logSoil,
    erosion: total(initial.bed) - total(state.bed) - logSoil,
    uprootCount: state.events.length,
    intercepted: state.intercepted,
    // 固体 = 床面 + 悬沙 + 根盘携土 + 出库泥沙，应与初始相等
    solidError:
      total(state.bed) +
      total(state.sediment) +
      logSoil +
      state.outSediment -
      initialSolid,
    // 水量 = 地面积水 + 根盘携水 + 出库水 + 实际蒸发 + 冠层截雨，应与累计降雨相等
    waterError:
      total(state.water) +
      logWater +
      state.outWater +
      state.evapActual +
      state.intercepted -
      initialWater -
      state.rainIn,
  };
}
