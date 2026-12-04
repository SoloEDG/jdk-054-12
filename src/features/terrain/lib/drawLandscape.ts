import type { Landscape } from "../../../shared/document";
import { SPECIES } from "../../vegetation/lib/species";
import { plantSafety } from "../../vegetation/model/uproot";

function disc(context: CanvasRenderingContext2D, x: number, y: number, r: number) {
  context.beginPath();
  context.arc(x, y, r, 0, Math.PI * 2);
  context.fill();
}

function ring(context: CanvasRenderingContext2D, x: number, y: number, r: number) {
  context.beginPath();
  context.arc(x, y, r, 0, Math.PI * 2);
  context.stroke();
}

export function drawLandscape(canvas: HTMLCanvasElement, state: Landscape, layer: string) {
  const scale = 8;
  canvas.width = state.size * scale;
  canvas.height = state.size * scale;
  const context = canvas.getContext("2d")!;
  const { size, bed, water, plants, flow } = state;

  // 1. 底图：地形晕渲 + 草被 + 积水/流路
  for (let index = 0; index < bed.length; index++) {
    const x = index % size;
    const y = Math.floor(index / size);
    const east = bed[y * size + Math.min(size - 1, x + 1)];
    const south = bed[Math.min(size - 1, y + 1) * size + x];
    const shade = Math.max(
      0.55,
      Math.min(1.3, 1 + (bed[index] - east) * 0.9 + (bed[index] - south) * 0.6),
    );
    const height = Math.min(1, bed[index] / 8);
    let color = [151 + height * 63, 156 + height * 45, 119 + height * 49];
    if (plants[index] > 0.03)
      color = color.map(
        (value, channel) =>
          value * (1 - plants[index] * 0.65) + [53, 113, 79][channel] * plants[index] * 0.65,
      );
    const wet =
      layer === "flow" ? Math.min(0.95, flow[index] * 9) : Math.min(0.85, water[index] * 7);
    color = color.map((value, channel) => value * (1 - wet) + [40, 119, 158][channel] * wet);
    context.fillStyle = `rgb(${color.map((value) => Math.round(value * shade)).join(",")})`;
    context.fillRect(x * scale, y * scale, scale, scale);
    if (Math.floor(bed[index] * 5) !== Math.floor(east * 5)) {
      context.fillStyle = "rgba(45,66,48,.18)";
      context.fillRect(x * scale + 7, y * scale, 1, scale);
    }
  }

  // 2. 专题图层
  if (layer === "moisture") {
    for (let i = 0; i < state.moisture.length; i++) {
      const m = state.moisture[i];
      if (m <= 0.02) continue;
      context.fillStyle = `rgba(36,96,140,${0.15 + m * 0.55})`;
      context.fillRect((i % size) * scale, Math.floor(i / size) * scale, scale, scale);
    }
  }
  if (layer === "stability") {
    for (const plant of state.plantsDeep) {
      if (!plant.alive) continue;
      const { safety } = plantSafety(state, plant);
      const risk = Math.max(0, Math.min(1, 1.4 - safety)); // safety<=0.4 全红
      context.fillStyle = `rgba(${Math.round(190 + risk * 55)},${Math.round(
        120 - risk * 90,
      )},60,0.4)`;
      disc(context, plant.x * scale + 4, plant.y * scale + 4, plant.plateRadius * scale);
    }
  }
  if (layer === "blockage") {
    for (let i = 0; i < state.blockage.length; i++) {
      const b = state.blockage[i];
      if (b <= 0.02) continue;
      context.fillStyle = `rgba(122,84,42,${0.25 + b * 0.6})`;
      context.fillRect((i % size) * scale, Math.floor(i / size) * scale, scale, scale);
    }
  }

  // 3. 失稳疤痕：拔起后留在坡面的根盘坑（bed 明显低于邻格且无植被）
  for (const event of state.events) {
    const px = event.x * scale + 4;
    const py = event.y * scale + 4;
    context.fillStyle = "rgba(74,52,36,.55)";
    disc(context, px, py, (SPECIES[event.species].plateRadius + 0.4) * scale);
    context.strokeStyle = "rgba(214,124,78,.9)";
    context.lineWidth = 1.4;
    ring(context, px, py, (SPECIES[event.species].plateRadius + 0.4) * scale);
  }

  // 4. 存活深根植物：根盘轮廓 + 冠层标记，轮廓颜色表示当前安全度
  for (const plant of state.plantsDeep) {
    if (!plant.alive) continue;
    const px = plant.x * scale + 4;
    const py = plant.y * scale + 4;
    const { safety } = plantSafety(state, plant);
    const spec = SPECIES[plant.species];
    context.fillStyle = spec.color;
    disc(context, px, py, plant.species === "tree" ? 5 : 3.4);
    context.lineWidth = 1.2;
    if (safety < 0.95) context.strokeStyle = "#d96c45";
    else if (safety < 1.25) context.strokeStyle = "#d8b34a";
    else context.strokeStyle = "rgba(236,245,232,.85)";
    ring(context, px, py, plant.plateRadius * scale);
  }

  // 5. 倒木 / 根盘：横在河槽里的阻塞体，移动中带方向
  for (const log of state.logs) {
    const px = log.x * scale + 4;
    const py = log.y * scale + 4;
    context.fillStyle = log.moving ? "rgba(107,72,40,.9)" : "rgba(74,49,28,.95)";
    disc(context, px, py, Math.max(5, Math.sqrt(log.cells.length) * 3.2));
    context.strokeStyle = log.moving ? "#e0b184" : "#b98a5e";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(px - Math.cos(log.angle) * 9, py - Math.sin(log.angle) * 9);
    context.lineTo(px + Math.cos(log.angle) * 9, py + Math.sin(log.angle) * 9);
    context.stroke();
  }
}
