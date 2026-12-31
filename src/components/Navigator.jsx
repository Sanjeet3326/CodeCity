import React, { useState, useMemo, useEffect, useRef } from "react";
import { Navigation, Search, X, Braces, FileCode2, MapPin } from "lucide-react";

export function Finder({ files, seed, start, close }) {
  const [text, setText] = useState(seed),
    [active, setActive] = useState(0),
    [limit, more] = useState(60);
  const list = useRef();
  const hits = useMemo(() => {
    const q = text.toLowerCase().trim().replace(/\(\)$/, "");
    const terms = q.split(/\s+/);
    const rows = [];
    for (const file of files) {
      const path = file.path.toLowerCase();

      function add(name, floor) {
        const s = name.toLowerCase(),
          full = s + " " + path;
        if (!terms.every((term) => full.includes(term))) return;
        const score =
          s === q || path === q
            ? 0
            : s.startsWith(q)
              ? 1
              : s.includes(q)
                ? 2
                : 3;
        rows.push({ file, floor, name, score });
      }
      add(file.path.split("/").pop(), null);
      if (q)
        file.symbols?.forEach((symbol, i) => {
          if (
            !terms.every((term) => path.includes(term)) ||
            symbol.toLowerCase().includes(q)
          )
            add(symbol, i);
        });
    }
    return rows.sort(
      (a, b) => a.score - b.score || a.file.path.localeCompare(b.file.path),
    );
  }, [files, text]);
  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, text]);
  return (
    <div
      className="shade gpsShade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <main className="card finder" role="dialog" aria-label="GPS search">
        <div className="title">
          <Navigation />
          Where to?
          <button onClick={close} aria-label="Close GPS">
            <X />
          </button>
        </div>
        <label>
          <Search />
          <input
            autoFocus
            value={text}
            placeholder="File or function, e.g. mail.ts step1"
            aria-label="Search GPS"
            onChange={(e) => {
              setText(e.target.value);
              setActive(0);
              more(60);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && hits[active]) start(hits[active]);
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const next = Math.max(
                  0,
                  Math.min(
                    hits.length - 1,
                    active + (e.key === "ArrowDown" ? 1 : -1),
                  ),
                );
                if (next >= limit) more(limit + 60);
                setActive(next);
              }
            }}
          />
        </label>
        <p>
          {hits.length
            ? hits.length + " destinations · Select one to start driving"
            : "No matches. Try a shorter name or a file path."}
        </p>
        <div ref={list} className="hits">
          {hits.slice(0, limit).map((hit, i) => {
            const { file, floor, name } = hit;
            return (
              <button
                key={file.path + "-" + floor}
                className={active === i ? "active" : ""}
                onClick={() => start(hit)}
              >
                {floor === null ? <FileCode2 /> : <Braces />}
                <span>
                  <b>{name}</b>
                  <small>{file.path}</small>
                </span>
                <em>
                  {floor === null
                    ? "File"
                    : "Floor " + (floor + 1) + " · L" + file.functions[floor]}
                </em>
                <Navigation />
              </button>
            );
          })}
          {limit < hits.length && (
            <button onClick={() => more(limit + 60)}>Show more</button>
          )}
        </div>
      </main>
    </div>
  );
}
export function Guidance({
  mission,
  target,
  change,
  cancel,
  driving,
  status,
  togglePilot,
}) {
  const active = !!status && status !== "Parked";
  const { file, name, floor } = target;
  return (
    <div className="guidance card">
      <div>
        <MapPin />
        {mission ? (
          <b className="missionName">{name}</b>
        ) : (
          <>
            <button onClick={change} title={file.path}>
              {name}
            </button>
            <button onClick={cancel} aria-label="Cancel route">
              <X />
            </button>
          </>
        )}
      </div>
      <small title={file.path}>
        {mission
          ? "Find " + mission.symbol + " · L" + mission.line
          : floor === null
            ? file.path
            : file.path.split("/").pop() +
              " · Floor " +
              (floor + 1) +
              " · L" +
              file.functions[floor]}
      </small>
      <div className="direction">
        <b className="gpsStep" />
        <span className="gpsDistance" />
      </div>
      {driving && (
        <button
          className="pilot"
          aria-label="Autopilot"
          aria-pressed={active}
          disabled={status === "Parked"}
          onClick={togglePilot}
        >
          <span>
            {status === "Parked"
              ? "Parked"
              : active
                ? "Autopilot on"
                : "Autopilot"}
          </span>
          <i />
        </button>
      )}
      {active && (
        <small className="pilotStatus" role="status">
          {status}
        </small>
      )}
    </div>
  );
}
