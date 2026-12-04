import type { SpeciesId } from "../../../shared/document";
import { plateCells } from "../../../shared/grid";

export type SpeciesSpec = {
  id: SpeciesId;
  label: string;
  rootDepth: number;
  pullout: number;
  canopy: number;
  plateRadius: number;
  color: string;
};

/**
 * 三类植被的教学参数：
 * - 草坡：浅根、无个体，只通过覆盖度降低可蚀性
 * - 灌木：中等根深与抗拔，根盘小
 * - 乔木：深根、抗拔强、冠层截雨多，根盘大且带土深
 */
export const SPECIES: Record<SpeciesId, SpeciesSpec> = {
  shrub: {
    id: "shrub",
    label: "深根灌木",
    rootDepth: 1.6,
    pullout: 0.55,
    canopy: 0.18,
    plateRadius: 1.4,
    color: "#3d7a52",
  },
  tree: {
    id: "tree",
    label: "乔木",
    rootDepth: 3.1,
    pullout: 1.15,
    canopy: 0.38,
    plateRadius: 2.1,
    color: "#24503a",
  },
};

/** 根盘几何内的平均量 */
export function plateAverage(field: number[], cells: number[]) {
  if (!cells.length) return 0;
  return cells.reduce((sum, index) => sum + field[index], 0) / cells.length;
}

export function plantPlateCells(plant: { x: number; y: number; plateRadius: number }, size: number) {
  return plateCells(plant.x, plant.y, plant.plateRadius, size);
}
