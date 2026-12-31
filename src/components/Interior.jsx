import React, { useRef, useState, useEffect } from "react";
import {
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Code2,
  X,
  Crosshair,
} from "lucide-react";
import { TerminalTask } from "./PatchRun";
import { room } from "../city/room";
import { RepairEditor } from "./Repair";
import { RepoEditor } from "./RepoMissions";

export default function Interior({
  file,
  leave,
  initialFloor = 0,
  game,
  solve,
  pause,
  editor,
}) {
  const [editing, openEditor] = useState(false);
  const repair = game?.repair && game.tasks[game.index];
  const host = useRef(),
    space = useRef(),
    source = useRef(),
    dispatch = useRef();
  const [floor, setFloor] = useState(initialFloor),
    [reading, read] = useState(false);
  const frozen = game && (game.paused || game.phase !== "drive");
  const lobby = game?.repository && repair.floor === -1;
  const count = lobby ? file.functions.length + 1 : file.functions.length || 1,
    line = floor === -1 ? repair.line : file.functions[floor] || 1;
  const shift = (d) =>
    setFloor(
      (i) => ((i + d + count + Number(!!lobby)) % count) - Number(!!lobby),
    );
  const Editor = game?.repository ? RepoEditor : RepairEditor;
  dispatch.current = (action) => {
    if (action === "exit") leave();
    else if (action === "source" || count === 1) read(true);
    else {
      shift(action === "next" ? 1 : -1);
      space.current.reset();
    }
  };
  useEffect(() => {
    space.current = room(host.current, (a) => dispatch.current(a));
    return () => space.current.destroy();
  }, []);
  useEffect(() => {
    space.current.show(file, floor, floor === -1 ? line : null);
    if (reading) source.current.scrollTop = Math.max(0, (line - 3) * 22);
  }, [floor, reading]);
  useEffect(() => {
    space.current.pause(reading || frozen || editing);
  }, [reading, frozen, editing]);
  useEffect(() => {
    function press(e) {
      if (editing) return;
      if (frozen) {
        if (e.key === "Escape" && game.paused && !e.repeat) pause();
        return;
      }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") {
        if (reading) read(false);
        else leave();
        return;
      }
      if (e.target.tagName === "SELECT") return;
      if (e.code === "KeyE") read(!reading);
      if (e.key === "PageUp" || e.key === "PageDown") {
        e.preventDefault();
        shift(e.key === "PageUp" ? 1 : -1);
        space.current.reset();
      }
    }
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });
  return (
    <div className="interior">
      <div className="room" ref={host} />
      {editing && (
        <Editor game={game} close={() => openEditor(false)} {...editor} />
      )}
      {repair && !reading && !editing && (
        <div className="terminalTask card">
          <small>
            BUG REPORT ·{" "}
            {game.repository ? repair.title : "LEVEL " + (game.index + 1)}
          </small>
          <b>
            {repair.symbol} · L{repair.line}
          </b>
          {repair.floor === floor ? (
            <button className="runAction" onClick={() => openEditor(true)}>
              {game.repository ? "Debug file" : "Debug function"}
            </button>
          ) : (
            <span>Use the lift to find this function.</span>
          )}
        </div>
      )}
      {game && !repair && !reading && (
        <TerminalTask key={floor} game={game} floor={floor} solve={solve} />
      )}
      <div className="lift card">
        {game && <button onClick={pause}>Pause</button>}
        <button onClick={leave}>
          <DoorOpen />
          Exit building
        </button>
        <div title={file.path}>{file.path}</div>
        <button
          title="Previous floor"
          disabled={count === 1}
          onClick={() => dispatch.current("prev")}
        >
          <ArrowDown />
        </button>
        <select
          aria-label="Function floor"
          value={floor}
          onChange={(e) => {
            setFloor(+e.target.value);
            space.current.reset();
          }}
        >
          {lobby && <option value={-1}>File lobby · L{repair.line}</option>}
          {Array.from({ length: lobby ? count - 1 : count }, (_, i) => (
            <option value={i} key={i}>
              {i + 1} / {count} · {file.symbols?.[i] || "Source file"} · L
              {file.functions[i] || 1}
            </option>
          ))}
        </select>
        <button
          title="Next floor"
          disabled={count === 1}
          onClick={() => dispatch.current("next")}
        >
          <ArrowUp />
        </button>
      </div>
      {!reading ? (
        <div className="walking card">
          <span>Drag to look · WASD to move</span>
          <div>
            {[
              ["ArrowLeft", ChevronLeft],
              ["KeyW", ArrowUp],
              ["KeyS", ArrowDown],
              ["ArrowRight", ChevronRight],
            ].map(([k, Icon]) => (
              <button
                aria-label={k}
                key={k}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  space.current.move(k, true);
                }}
                onLostPointerCapture={() => space.current.move(k, false)}
              >
                <Icon />
              </button>
            ))}
          </div>
          <button
            title="Face code display"
            onClick={() => space.current.reset()}
          >
            <Crosshair />
          </button>
          <button className="primary" onClick={() => read(true)}>
            <Code2 />
            Read source
          </button>
        </div>
      ) : (
        <div className="reader card">
          <div className="title">
            <Code2 />
            {file.symbols?.[floor] || file.path.split("/").pop()}
            <button aria-label="Close source" onClick={() => read(false)}>
              <X />
            </button>
          </div>
          <pre ref={source}>
            {file.source.split("\n").map((str, i) => (
              <div key={i} className={i + 1 === line ? "marked" : ""}>
                <small>{i + 1}</small>
                {str}
              </div>
            ))}
          </pre>
        </div>
      )}
    </div>
  );
}
