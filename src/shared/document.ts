export type Field = number[];
export type SpeciesId = "shrub" | "tree";
/** 单株深根植物（灌木 / 乔木），携带自己的根盘与含水状态 */
export type Plant = {
  id: number;
  species: SpeciesId;
  x: number;
  y: number;
  /** 根深（格），决定根盘深度与锚固力 */
  rootDepth: number;
  /** 抗拔基准系数 */
  pullout: number;
  /** 冠层截雨比例 0~1 */
  canopy: number;
  /** 根盘半径（格） */
  plateRadius: number;
  /** 根土结合力 0~1，长期浸水衰减、退水恢复 */
  bond: number;
  /** 最近一步的稳定安全系数，供回放与绘制 */
  safety: number;
  alive: boolean;
};
/** 倒伏后的倒木 / 根盘，带走一块真实土体并可能横在河槽里 */
export type DebrisLog = {
  id: number;
  species: SpeciesId;
  x: number;
  y: number;
  /** 漂移方向（单位向量） */
  angle: number;
  /** 根盘内携带的土体总量（守恒口径，与被削去的 bed 相等） */
  soil: number;
  /** 拔起瞬间的携土量，用于计算挡水强度衰减 */
  soil0: number;
  /** 携带水量 */
  water: number;
  /** 根盘覆盖的格子 */
  cells: number[];
  moving: boolean;
  /** 拔起事件编号，用于溯源 */
  eventId: number;
};
export type UprootEvent = {
  id: number;
  time: number;
  plantId: number;
  species: SpeciesId;
  /** 拔起时根盘中心格 */
  index: number;
  x: number;
  y: number;
  /** 起动瞬间的稳定安全系数 */
  safety: number;
  /** 起动瞬间根土结合力 */
  bond: number;
  /** 带走的土体与水量 */
  soil: number;
  water: number;
  reason: "flow" | "saturation";
};
export type Landscape = {
  size: number;
  bed: Field;
  water: Field;
  sediment: Field;
  /** 浅根草覆盖度 0~1 */
  plants: Field;
  flow: Field;
  /** 逐格土壤含水状态 0~1，长期饱和会削弱根土结合 */
  moisture: Field;
  /** 河槽被倒木占据的阻塞强度 0~1，影响分流 */
  blockage: Field;
  plantsDeep: Plant[];
  logs: DebrisLog[];
  events: UprootEvent[];
  time: number;
  rainIn: number;
  /** 冠层累计截雨量（未到达地面） */
  intercepted: number;
  /** 实际蒸发量 */
  evapActual: number;
  outWater: number;
  outSediment: number;
};
export type Weather = { rain: number; evaporation: number };
export type Experiment = {
  initial: Landscape;
  frames: Landscape[];
  weather: Weather;
  name: string;
};
export type Brush = "raise" | "lower" | "plant" | "clear" | "shrub" | "tree";
