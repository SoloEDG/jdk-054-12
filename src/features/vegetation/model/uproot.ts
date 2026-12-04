import type { DebrisLog, Landscape, Plant, UprootEvent } from "../../../shared/document";
import { plateCells } from "../../../shared/grid";
import { plateAverage, plantPlateCells, SPECIES } from "../lib/species";

/**
 * 单株稳定安全系数：
 *   抗拔力 = 抗拔系数 × (0.4 + 0.6 × 根深) × 当前根土结合力
 *   驱动力 = 根盘平均径流冲刷 + 积水浮托，再被高饱和软化放大
 * 短期暴雨时结合力尚强，深根植物 safety 明显大于 1；
 * 长期饱和使 bond 持续衰减、软化系数上升，safety 才逐步跌破临界。
 */
export function plantSafety(state: Landscape, plant: Plant) {
  const cells = plantPlateCells(plant, state.size);
  const flow = plateAverage(state.flow, cells);
  const water = plateAverage(state.water, cells);
  const wet = plateAverage(state.moisture, cells);
  const anchorage = plant.pullout * (0.4 + 0.6 * plant.rootDepth) * plant.bond;
  const softening = 1 + 0.8 * wet * wet;
  const drive = (0.85 * flow + 0.35 * water) * softening;
  return { safety: anchorage / Math.max(0.05, drive), flow, water, wet, drive, anchorage };
}

/**
 * 在原有种植流程上逐株评估，标记可能拔出的根盘（safety）与实际起动时刻。
 * 拔起时根盘按几何与根深带走一块真实土体：bed 被削低、水被舀走、
 * 草被剥离，全部量转入倒木对象，保证土 / 水 / 根盘去向可对账。
 */
export function evaluateUproot(state: Landscape, dt: number): Landscape {
  const bed = [...state.bed];
  const water = [...state.water];
  const plants = [...state.plants];
  const blockage = [...state.blockage];
  const plantsDeep: Plant[] = [];
  const logs = [...state.logs];
  const events = [...state.events];
  let eventId = events.reduce((max, event) => Math.max(max, event.id), 0);

  for (const plant of state.plantsDeep) {
    if (!plant.alive) {
      plantsDeep.push(plant);
      continue;
    }
    const metrics = plantSafety(state, plant);
    const safety = metrics.safety;
    // 实际起动：安全系数跌破临界，并且存在明确的物理诱因
    //   径流拔起——主槽里水流足够强；饱和失稳——长期高饱和软化后即使水流不强也会倒
    const byFlow = safety < 1.1 && metrics.flow > 0.18;
    const bySaturation = safety < 1 && metrics.wet > 0.82 && metrics.water > 0.08;
    const triggered = byFlow || bySaturation;
    if (!triggered) {
      plantsDeep.push({ ...plant, safety });
      continue;
    }

    const cells = plateCells(plant.x, plant.y, plant.plateRadius, state.size);
    // 根盘取土深度：根深 × 结合力（结合越弱，拔出时带起的完整土体越浅、越松散）
    const depth = Math.min(0.5, plant.rootDepth * 0.14) * (0.55 + 0.45 * plant.bond);
    let soil = 0;
    let carriedWater = 0;
    for (const index of cells) {
      const take = Math.min(bed[index], depth);
      bed[index] -= take;
      soil += take;
      carriedWater += water[index];
      water[index] = 0;
      plants[index] = 0;
    }
    const event: UprootEvent = {
      id: ++eventId,
      time: state.time + dt,
      plantId: plant.id,
      species: plant.species,
      index: Math.round(plant.y) * state.size + Math.round(plant.x),
      x: plant.x,
      y: plant.y,
      safety,
      bond: plant.bond,
      soil,
      water: carriedWater,
      reason: bySaturation && !byFlow ? "saturation" : "flow",
    };
    events.push(event);
    const log: DebrisLog = {
      id: plant.id,
      species: plant.species,
      x: plant.x,
      y: plant.y,
      angle: 0,
      soil,
      soil0: soil,
      water: carriedWater,
      cells,
      moving: true,
      eventId: event.id,
    };
    logs.push(log);
    // 刚拔起的根盘先在原坑位置形成初始阻塞
    for (const index of cells) blockage[index] = Math.min(1, blockage[index] + 0.8);
    plantsDeep.push({ ...plant, alive: false, safety });
  }

  return { ...state, bed, water, plants, blockage, plantsDeep, logs, events };
}

export { SPECIES };
