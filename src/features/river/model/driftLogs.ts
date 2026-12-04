import type { DebrisLog, Landscape } from "../../../shared/document";
import { clamp, neighbours, plateCells } from "../../../shared/grid";

function rebuildBlockage(size: number, logs: DebrisLog[]) {
  const blockage = Array(size * size).fill(0) as number[];
  for (const log of logs) {
    // 挡水强度随根盘土体被剥蚀而衰减 —— 倒木坝是临时性的
    const strength = (log.moving ? 0.55 : 0.85) * Math.max(0.25, log.soil / Math.max(0.001, log.soil0));
    for (const index of log.cells) {
      blockage[index] = clamp(blockage[index] + strength);
    }
  }
  return blockage;
}

/**
 * 倒木 / 根盘漂移：
 * - 沿局部水头落差方向逐格移动，移动时不断重建根盘格子与河槽阻塞场
 * - 流速不足或进入浅水区即沉降，横在河槽里暂时挡水（下一轮 transport 围绕它分流）
 * - 后续大水流可重新起动；携带土体在漂移中被水流缓慢剥离，作为输出泥沙离账
 * - 飘出南边界即出库
 */
export function driftLogs(state: Landscape, dt: number): Landscape {
  if (!state.logs.length) return state;
  const water = [...state.water];
  const logs: DebrisLog[] = [];
  let outSediment = state.outSediment;
  let outWater = state.outWater;
  const size = state.size;

  for (const incoming of state.logs) {
    const log: DebrisLog = { ...incoming, cells: [...incoming.cells] };
    const center = Math.round(log.y) * size + Math.round(log.x);
    const head = state.bed[center] + water[center];
    // 局部最陡降方向
    let best = -1;
    let bestDrop = 0;
    for (const index of neighbours(center, size)) {
      const drop = head - (state.bed[index] + water[index]);
      if (drop > bestDrop) {
        bestDrop = drop;
        best = index;
      }
    }
    const localFlow = state.flow[center];
    const mobility = localFlow * 0.9 + Math.max(0, bestDrop) * 1.4;

    if (log.moving) {
      if (mobility < 0.16 || water[center] < 0.02) {
        log.moving = false; // 沉降横槽
      } else if (best >= 0) {
        const nx = best % size;
        const ny = Math.floor(best / size);
        log.angle = Math.atan2(ny - log.y, nx - log.x);
        log.x = nx;
        log.y = ny;
        log.cells = plateCells(nx, ny, Math.sqrt(log.cells.length / Math.PI), size);
      }
    } else if (mobility > 0.42) {
      log.moving = true; // 洪水重新起动
    }

    // 携带土体被水流持续剥离（剥蚀量守恒地转入输出泥沙）；沉降的根盘也会缓慢崩解
    if (log.soil > 0) {
      const wear = Math.min(
        log.soil,
        (log.moving ? 0.12 : 0.05) * localFlow * dt + (log.moving ? 0.004 : 0.05) * dt,
      );
      log.soil -= wear;
      outSediment += wear;
    }

    // 出库：根盘与残余土体、携带水一起离开沙盘
    if (log.y >= size - 1) {
      outSediment += log.soil;
      outWater += log.water;
      continue;
    }
    // 根盘土体被剥蚀殆尽：倒木解体，河槽阻塞解除（残余量已计入输出泥沙）
    if (log.soil <= 0.02) {
      outSediment += log.soil;
      outWater += log.water;
      continue;
    }
    // 沉降时把携带水释回河槽
    if (!log.moving && log.water > 0) {
      const release = Math.min(log.water, 0.5 * dt);
      log.water -= release;
      for (const index of log.cells) water[index] += release / Math.max(1, log.cells.length);
    }
    logs.push(log);
  }

  return {
    ...state,
    water,
    logs,
    blockage: rebuildBlockage(size, logs),
    outSediment,
    outWater,
  };
}
