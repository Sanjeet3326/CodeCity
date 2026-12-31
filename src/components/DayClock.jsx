import React, { useState, useEffect, useRef } from "react";
import { Sun, Moon, Sunset, Pause, Play, ChevronDown } from "lucide-react";

export function DayClock({ world }) {
  const [opened, open] = useState(false);
  const [, render] = useState(0);
  const root = useRef();
  const clock = world.current;
  useEffect(() => {
    const interval = setInterval(() => render((v) => v + 1), 300);
    const outside = (e) => {
      if (!root.current?.contains(e.target)) open(false);
    };
    const close = (e) => {
      if (e.key === "Escape") open(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", close);
    return () => {
      clearInterval(interval);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", close);
    };
  }, []);
  function set(changes) {
    Object.assign(clock, changes);
    render((v) => v + 1);
  }
  const hour = clock.hour,
    Icon =
      hour < 5.5 || hour > 18.6 ? Moon : hour < 7 || hour > 17 ? Sunset : Sun;
  const time = [Math.floor(hour), Math.floor(hour * 60) % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return (
    <div ref={root} className="clock">
      <button
        aria-label="City time"
        aria-expanded={opened}
        onClick={() => open(!opened)}
      >
        <Icon />
        {time}
        <ChevronDown />
      </button>
      {opened && (
        <div className="clockPanel card">
          <div>
            <b>City time</b>
            <time>{time}</time>
          </div>
          <input
            type="range"
            aria-label="Time of day"
            min="0"
            max="23.99"
            step=".01"
            value={hour}
            onChange={(e) => set({ hour: +e.target.value, running: false })}
          />
          <div>
            {[
              ["Dawn", 6.15],
              ["Day", 12],
              ["Dusk", 17.9],
              ["Night", 22],
            ].map(([name, h]) => (
              <button
                key={name}
                onClick={() => set({ hour: h, running: false })}
              >
                {name}
              </button>
            ))}
          </div>
          <button
            className="wide"
            onClick={() => set({ running: !clock.running })}
          >
            {clock.running ? <Pause /> : <Play />}
            {clock.running ? "Pause cycle" : "Resume cycle"}
          </button>
          <label>
            <input
              type="checkbox"
              checked={clock.life}
              onChange={(e) => set({ life: e.target.checked })}
            />
            Cars and pedestrians
          </label>
          <label>
            <input
              type="checkbox"
              checked={!!clock.lowPower}
              onChange={(e) => set({ lowPower: e.target.checked })}
            />
            Lower render resolution
          </label>
          <small>
            One day lasts three minutes. Pink vehicles show recorded calls.
          </small>
        </div>
      )}
    </div>
  );
}
