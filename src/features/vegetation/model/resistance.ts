import type { Landscape } from "../../../shared/document";
import { clamp } from "../../../shared/grid";
import { plantPlateCells, SPECIES } from "../lib/species";

/**
 * 逐格抗蚀系数（乘在侵蚀速率上，越小越抗冲刷）。
 * 草坡：沿用覆盖度关系；深根植物：按根深在根盘内加筋；倒木：物理压盖床面。
 * 系数同时受当前根土结合力影响 —— 长期浸水后锚固效果随 bond 一起减弱。
 */
export function vegetationResistance(state: Landscape) {
  const resistance = state.plants.map((cover) => 1 - cover * 0.87);
  for (const plant of state.plantsDeep) {
    if (!plant.alive) continue;
    const spec = SPECIES[plant.species];
    const reinforcement = clamp(0.35 + spec.rootDepth * 0.16) * plant.bond;
    for (const index of plantPlateCells(plant, state.size)) {
      resistance[index] = Math.min(resistance[index], 1 - reinforcement);
    }
  }
  state.logs.forEach((log) => {
    for (const index of log.cells) {
      resistance[index] = Math.min(resistance[index], log.moving ? 0.45 : 0.12);
    }
  });
  return resistance;
}
