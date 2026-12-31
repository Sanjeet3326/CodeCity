import React, { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  X,
  Crosshair,
  Copy,
  Check,
} from "lucide-react";
export default function Inspector({
  enter,
  route,
  file,
  files,
  follow,
  index,
  count,
  metric,
  step,
  close,
  back,
  focus,
  query,
}) {
  const incoming = files
    .filter((f) => f.deps.includes(file.path))
    .map((f) => f.path);
  const [floor, jump] = useState(
    query
      ? (file.symbols?.findIndex((s) =>
          s.toLowerCase().includes(query.toLowerCase()),
        ) ?? -1)
      : -1,
  );
  const line = file.functions[floor];
  const [copied, copy] = useState(false);
  const source = useRef();
  useEffect(() => {
    if (line && source.current)
      source.current.scrollTop = Math.max(0, (line - 4) * 21.6);
  }, [line]);
  return (
    <article className="card">
      <div className="title">
        <FileCode2 />
        {file.path.split("/").pop()}
        <button aria-label="Close file" onClick={close}>
          <X />
        </button>
      </div>
      <div className="inspectNav">
        {back && (
          <button onClick={back} title="Back">
            <ArrowLeft />
          </button>
        )}
        <button title="Explore this folder" onClick={focus}>
          <Crosshair />
          {file.path.split("/").at(-2) || "root"}
        </button>
        <button title="Previous file" onClick={() => step(-1)}>
          <ChevronLeft />
        </button>
        <small>
          {index + 1} / {count}
        </small>
        <button title="Next file" onClick={() => step(1)}>
          <ChevronRight />
        </button>
      </div>
      <p>{file.path}</p>
      <div className="directions">
        <button className="primary" onClick={enter}>
          Enter building
        </button>
        <button onClick={() => route(floor < 0 ? null : floor)}>
          GPS {floor < 0 ? "route" : "· Floor " + (floor + 1)}
        </button>
      </div>
      <div className="metrics">
        {[
          [file.lines, "Lines"],
          [file.functions.length, "Functions"],
          [file.score, "Complexity"],
        ].map(([n, k]) => (
          <div key={k} className={metric === k ? "highlight" : ""}>
            <strong>{n}</strong>
            {k}
          </div>
        ))}
      </div>
      <div className="relations">
        {[
          [file.deps, "Imports", ArrowRight],
          [incoming, "Used by", ArrowLeft],
        ].map(([paths, name, Icon]) => (
          <details key={name} open={paths.length > 0 && paths.length <= 3}>
            <summary>
              {name} ({paths.length})
            </summary>
            {paths.length ? (
              paths.map((p) => (
                <button key={p} className="dep" onClick={() => follow(p)}>
                  <Icon />
                  {p}
                </button>
              ))
            ) : (
              <small>No resolved links</small>
            )}
          </details>
        ))}
      </div>
      <div className="jump">
        <select
          aria-label="Jump to function"
          value={floor < 0 ? "" : floor}
          onChange={(e) =>
            jump(e.target.value === "" ? -1 : Number(e.target.value))
          }
        >
          <option value="">Jump to function</option>
          {file.functions.map((n, i) => (
            <option key={i} value={i}>
              {file.symbols?.[i] || "Function"} · L{n}
            </option>
          ))}
        </select>
        <button
          title="Copy source"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(file.source);
              copy(true);
              setTimeout(() => copy(false), 1600);
            } catch {
              window.getSelection().selectAllChildren(source.current);
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
        </button>
      </div>
      <pre ref={source}>
        {file.source.split("\n").map((l, i) => (
          <div className={line === i + 1 ? "marked" : ""} key={i}>
            <small>{i + 1}</small>
            {l}
          </div>
        ))}
      </pre>
    </article>
  );
}
