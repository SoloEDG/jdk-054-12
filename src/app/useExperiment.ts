import { useEffect, useRef, useState } from "react";
import type { Brush, Experiment, Landscape, Weather } from "../shared/document";
import { copyLandscape } from "../shared/grid";
import { applyDeepPreset, applyGrassPreset, initialLandscape, sculpt } from "../features/terrain";
import { addRain } from "../features/rainfall";
import { driftLogs, erode, transport } from "../features/river";
import {
  evaluateUproot,
  updateMoisture,
  vegetationResistance,
} from "../features/vegetation";
import { appendFrame, replayFrame } from "../features/replay";
const DT = 0.4;
export function useExperiment() {
  const [initial, setInitial] = useState(initialLandscape);
  const [frames, setFrames] = useState<Landscape[]>(() => [copyLandscape(initial)]);
  const [cursor, setCursor] = useState(0);
  const [running, setRunning] = useState(false);
  const [weather, setWeather] = useState<Weather>({ rain: 0.065, evaporation: 0.002 });
  const [saved, setSaved] = useState<Experiment>();
  const current = useRef(frames[0]);
  function step() {
    // 降雨与冠层截雨 → 含水/根土结合演化 → 径流输移（沿既有阻塞分流）→
    // 失稳拔起评估（新根盘先落入原坑挡水）→ 倒木漂移与河槽阻塞更新 → 床面侵蚀
    let next = addRain(current.current, weather, DT);
    next = updateMoisture(next, DT);
    next = transport(next, DT);
    next = evaluateUproot(next, DT);
    next = driftLogs(next, DT);
    next = erode(next, vegetationResistance(next), DT);
    next = { ...next, time: next.time + DT };
    current.current = next;
    setFrames((previous) => {
      const updated = appendFrame(previous, next);
      setCursor(updated.length - 1);
      return updated;
    });
  }
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(step, 90);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, weather]);
  function reset(base = initial) {
    setRunning(false);
    current.current = copyLandscape(base);
    setFrames([copyLandscape(base)]);
    setCursor(0);
  }
  function paint(x: number, y: number, radius: number, tool: Brush) {
    if (running || current.current.time > 0) return;
    const next = sculpt(current.current, x, y, radius, 0.25, tool);
    current.current = next;
    setInitial(copyLandscape(next));
    setFrames([next]);
  }
  function applyPreset(kind: "grass" | "deep") {
    if (running || current.current.time > 0) return;
    const next =
      kind === "grass" ? applyGrassPreset(current.current) : applyDeepPreset(current.current);
    current.current = next;
    setInitial(copyLandscape(next));
    setFrames([next]);
  }
  return {
    initial,
    frames,
    cursor,
    running,
    weather,
    saved,
    state: replayFrame(frames, cursor),
    toggle: () => setRunning((value) => !value),
    step,
    setWeather,
    paint,
    applyPreset,
    seek: (index: number) => {
      setRunning(false);
      setCursor(index);
    },
    reset: () => reset(),
    fresh: () => {
      const next = initialLandscape();
      setInitial(next);
      reset(next);
    },
    save: () =>
      setSaved({
        name: "实验 A",
        initial: copyLandscape(initial),
        frames: copyLandscape(frames),
        weather: { ...weather },
      }),
  };
}
