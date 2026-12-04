import type { Brush, Landscape, Plant, SpeciesId } from "../../../shared/document";
import { plateCells } from "../../../shared/grid";
import { SPECIES } from "../../vegetation/lib/species";

function nextPlantId(state: Landscape) {
  const used = state.plantsDeep.reduce((max, plant) => Math.max(max, plant.id), 0);
  const usedLogs = state.logs.reduce((max, log) => Math.max(max, log.id), 0);
  return Math.max(used, usedLogs) + 1;
}

function overlaps(state: Landscape, x: number, y: number, radius: number, ignoreId = -1) {
  return state.plantsDeep.some(
    (plant) =>
      plant.alive &&
      plant.id !== ignoreId &&
      Math.hypot(plant.x - x, plant.y - y) < plant.plateRadius + radius,
  );
}

function addDeepPlant(state: Landscape, x: number, y: number, species: SpeciesId): Landscape {
  const spec = SPECIES[species];
  if (x < spec.plateRadius || y < spec.plateRadius) return state;
  if (x > state.size - spec.plateRadius - 1 || y > state.size - spec.plateRadius - 1) return state;
  if (overlaps(state, x, y, spec.plateRadius)) return state;
  const plant: Plant = {
    id: nextPlantId(state),
    species,
    x,
    y,
    rootDepth: spec.rootDepth,
    pullout: spec.pullout,
    canopy: spec.canopy,
    plateRadius: spec.plateRadius,
    bond: 1,
    safety: 1,
    alive: true,
  };
  return { ...state, plantsDeep: [...state.plantsDeep, plant] };
}

/**
 * 塑形与种植都只允许在降雨开始前（time = 0）进行。
 * 注意：种植 / 补种只写植被字段，绝不补回 bed —— 已经流失的土体不能靠重新种植恢复。
 */
export function sculpt(
  state: Landscape,
  x: number,
  y: number,
  radius: number,
  strength: number,
  tool: Brush,
): Landscape {
  if (tool === "shrub" || tool === "tree") {
    return addDeepPlant(state, Math.round(x), Math.round(y), tool);
  }
  const field = tool === "raise" || tool === "lower" ? [...state.bed] : [...state.plants];
  for (
    let row = Math.max(0, Math.floor(y - radius));
    row < Math.min(state.size, y + radius + 1);
    row++
  ) {
    for (
      let col = Math.max(0, Math.floor(x - radius));
      col < Math.min(state.size, x + radius + 1);
      col++
    ) {
      const distance = Math.hypot(col - x, row - y);
      if (distance > radius) continue;
      const index = row * state.size + col;
      const delta = strength * (1 - distance / radius);
      if (tool === "raise") field[index] += delta;
      if (tool === "lower") field[index] = Math.max(0, field[index] - delta);
      if (tool === "plant") field[index] = Math.min(1, field[index] + delta);
      if (tool === "clear") field[index] = Math.max(0, field[index] - delta);
    }
  }
  if (tool === "raise" || tool === "lower") return { ...state, bed: field };
  if (tool === "clear") {
    // 移除笔刷范围内的整株深根植物
    const plantsDeep = state.plantsDeep
      .map((plant) =>
        Math.hypot(plant.x - x, plant.y - y) <= radius + plant.plateRadius
          ? { ...plant, alive: false }
          : plant,
      )
      .filter((plant) => plant.alive);
    return { ...state, plants: field, plantsDeep };
  }
  return { ...state, plants: field };
}

function clearVegetation(state: Landscape): Landscape {
  return {
    ...state,
    plants: state.plants.map(() => 0),
    plantsDeep: [],
    logs: [],
    blockage: state.blockage.map(() => 0),
  };
}

/** 等覆盖率对照 A：一片连续浅根草坡 */
export function applyGrassPreset(state: Landscape, coverage = 0.22): Landscape {
  const cleared = clearVegetation(state);
  return { ...cleared, plants: cleared.plants.map(() => coverage) };
}

/** 等覆盖率对照 B：同样占地面积的若干深根植物（默认乔灌混交） */
export function applyDeepPreset(state: Landscape, coverage = 0.22, trees = true): Landscape {
  let next = clearVegetation(state);
  const targetCells = coverage * state.size * state.size;
  let occupied = 0;
  // 规则网格布点，保证与草坡占地面积一致但互不重叠
  const spacing = trees ? 7 : 5;
  for (let y = spacing; y < state.size - 2 && occupied < targetCells; y += spacing) {
    for (let x = spacing; x < state.size - 2 && occupied < targetCells; x += spacing) {
      const jitterX = x + ((y * 7) % 3) - 1;
      const jitterY = y + ((x * 5) % 3) - 1;
      const useTree = trees && (x / spacing + y / spacing) % 2 < 1;
      next = addDeepPlant(next, jitterX, jitterY, useTree ? "tree" : "shrub");
      const added = next.plantsDeep.reduce(
        (sum, plant) => sum + plateCells(plant.x, plant.y, plant.plateRadius, state.size).length,
        0,
      );
      if (added > occupied) occupied = added;
    }
  }
  return next;
}
