import type { Landscape } from "../../../shared/document";
import { SPECIES } from "../../vegetation/lib/species";

/**
 * 失稳事件日志：记录每株植物的实际起动时刻、安全系数、结合力与去向，
 * 点击可在回放时间轴上跳转到该时刻。
 */
export function EventLog({
  frames,
  cursor,
  seek,
}: {
  frames: Landscape[];
  cursor: number;
  seek: (index: number) => void;
}) {
  const state = frames[cursor];
  const events = state.events;
  const frameAt = (time: number) =>
    Math.max(0, Math.min(frames.length - 1, Math.round(time / 0.4)));
  return (
    <section className="event-log">
      <h2>
        失稳事件 <span>{events.length} 次根盘拔起</span>
      </h2>
      {events.length === 0 ? (
        <p>尚无拔起事件。切到「根盘稳定」图层可查看各根盘当前安全系数。</p>
      ) : (
        <ol>
          {events.map((event) => (
            <li key={event.id}>
              <button
                className="subtle"
                onClick={() => seek(frameAt(event.time))}
                title="跳转到起动时刻"
              >
                <span className="mono">t={event.time.toFixed(1)}h</span>
                <span>
                  {SPECIES[event.species].label} #{event.plantId} · 格({event.x},{event.y})
                </span>
                <span className={event.safety < 0.7 ? "warning" : ""}>
                  安全系数 {event.safety.toFixed(2)} · 结合力 {event.bond.toFixed(2)}
                </span>
                <span>
                  {event.reason === "saturation" ? "饱和失稳" : "径流拔起"} · 携土{" "}
                  {event.soil.toFixed(2)} · 携水 {event.water.toFixed(2)}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
