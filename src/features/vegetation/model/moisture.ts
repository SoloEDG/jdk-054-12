import type { Landscape, Plant } from "../../../shared/document";
import { clamp, plateCells } from "../../../shared/grid";
import { plantPlateCells } from "../lib/species";

/**
 * 土壤含水状态与根土结合力演化。
 * 含水率向当地积水深度对应的饱和目标松弛：浸水时上升较慢（需要长期饱和），
 * 退水时回落。根土结合力只在持续饱和下缓慢衰减，并在土体排干后缓慢恢复。
 */
export function updateMoisture(state: Landscape, dt: number): Landscape {
  const moisture = state.moisture.map((value, index) => {
    const target = clamp(state.water[index] / 0.22);
    // 吸水慢（~3h 时间常数），排水相对快（~1.5h）
    const rate = target > value ? 0.32 : 0.62;
    return clamp(value + (target - value) * rate * dt);
  });

  const bondAt = (plant: Plant) => {
    const cells = plantPlateCells(plant, state.size);
    const wet =
      cells.reduce((sum, index) => sum + moisture[index], 0) / Math.max(1, cells.length);
    if (wet > 0.55) {
      // 长期浸水：结合力向残余强度（0.32）缓慢衰减
      const decay = 0.16 * dt * ((wet - 0.55) / 0.45);
      return Math.max(0.32, plant.bond - decay);
    }
    // 退水恢复：速度更慢，体现根系重新固土需要时间
    return Math.min(1, plant.bond + 0.05 * dt * (1 - wet));
  };

  const plantsDeep = state.plantsDeep.map((plant) =>
    plant.alive ? { ...plant, bond: bondAt(plant) } : plant,
  );
  return { ...state, moisture, plantsDeep };
}

/** 供图层显示：根盘平均含水率 */
export function plantWetness(state: Landscape, plant: Plant) {
  const cells = plateCells(plant.x, plant.y, plant.plateRadius, state.size);
  return cells.reduce((sum, index) => sum + state.moisture[index], 0) / Math.max(1, cells.length);
}
