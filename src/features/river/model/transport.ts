import type { Landscape } from "../../../shared/document";
import { neighbours } from "../../../shared/grid";
export function transport(state: Landscape, dt: number): Landscape {
  const water = [...state.water];
  const sediment = [...state.sediment];
  const flow = state.flow.map((value) => value * 0.8);
  let outWater = state.outWater;
  let outSediment = state.outSediment;
  for (let i = 0; i < water.length; i++) {
    const head = state.bed[i] + state.water[i];
    const candidates = neighbours(i, state.size).map((index) => ({
      index,
      drop: Math.max(0, head - state.bed[index] - state.water[index]),
    }));
    const downhill = candidates.reduce((sum, edge) => sum + edge.drop, 0);
    const boundary = i >= water.length - state.size;
    const drain = boundary ? Math.min(state.water[i] * 0.45, state.water[i]) : 0;
    // 倒木横槽：阻塞越强，通过该格的流量越小，水被迫绕流、上游壅高
    const routing = 1 - state.blockage[i] * 0.72;
    const discharge = Math.min(
      state.water[i] - drain,
      downhill * dt * 0.32 * routing,
    );
    const concentration = state.water[i] > 0 ? state.sediment[i] / state.water[i] : 0;
    for (const edge of candidates) {
      const amount = downhill ? (discharge * edge.drop) / downhill : 0;
      water[edge.index] += amount;
      sediment[edge.index] += amount * concentration;
    }
    water[i] -= discharge + drain;
    sediment[i] -= (discharge + drain) * concentration;
    flow[i] += discharge;
    outWater += drain;
    outSediment += drain * concentration;
  }
  return { ...state, water, sediment, flow, outWater, outSediment };
}
