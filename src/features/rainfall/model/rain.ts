import type { Landscape, Weather } from "../../../shared/document";
import { clamp, plateCells } from "../../../shared/grid";

/**
 * 降雨 + 冠层截雨 + 蒸发。
 * 草被与每株深根植物的冠层各自拦截一部分降雨（被截留的水计入 intercepted，
 * 不进入地表水量，因此全流域水量仍可对账）。
 */
export function addRain(state: Landscape, weather: Weather, dt: number): Landscape {
  const gross = weather.rain * dt;
  const canopy = state.water.map(() => 0);
  // 草坡冠层：覆盖度按比例截雨
  state.plants.forEach((cover, index) => {
    canopy[index] += cover * 0.12;
  });
  // 深根植物冠层：根盘几何内截雨
  for (const plant of state.plantsDeep) {
    if (!plant.alive) continue;
    for (const index of plateCells(plant.x, plant.y, plant.plateRadius, state.size)) {
      canopy[index] = clamp(canopy[index] + plant.canopy);
    }
  }
  const water = state.water.map(() => 0);
  let intercepted = state.intercepted;
  let evapActual = state.evapActual;
  for (let i = 0; i < state.water.length; i++) {
    const through = gross * (1 - canopy[i]);
    const held = gross * canopy[i];
    intercepted += held;
    const evaporation = Math.min(state.water[i] + through, weather.evaporation * dt);
    evapActual += evaporation;
    water[i] = Math.max(0, state.water[i] + through - evaporation);
  }
  return {
    ...state,
    water,
    rainIn: state.rainIn + gross * state.water.length,
    intercepted,
    evapActual,
  };
}
