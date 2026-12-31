import React, { useState } from "react";
import { Bug, Check, Lock, Play, X, Wrench } from "lucide-react";
import { levels, testPatch } from "../missions/repairs.mjs";
import "../styles/repair.css";

export function Campaign({ count, begin }) {
  return (
    <div className="campaign">
      <strong>
        <Wrench size={17} /> City repairs <span>{count} / 3 restored</span>
      </strong>
      {begin ? (
        <>
          <p>
            Follow GPS or press P for Autopilot. Press E to enter, take the lift
            to the faulty function and pass every test to turn the rooftop
            beacon green.
          </p>
          {levels.map((l, i) => (
            <button key={l.path} disabled={i > count} onClick={() => begin(i)}>
              {i < count ? <Check /> : i > count ? <Lock /> : <Bug />}
              {i + 1} · {l.name}
              <span>
                {i < count ? "Replay" : i > count ? "Locked" : l.difficulty}
              </span>
            </button>
          ))}
        </>
      ) : (
        <p>
          Open the latest sample city from Import repository to play the repair
          campaign.
        </p>
      )}
    </div>
  );
}
export function RepairResult({ game, resume, quit, begin }) {
  const paused = game.paused,
    i = game.index,
    l = levels[i];
  return (
    <div className="runShade shade">
      <section className="runPanel">
        <header>
          <Wrench />
          CITY REPAIRS · LEVEL {i + 1}
        </header>
        <h1>
          {paused
            ? "Repair paused"
            : i === 2
              ? "City restored"
              : "Building restored"}
        </h1>
        <p>
          {paused
            ? l.problem
            : l.name +
              " online. All " +
              l.inputs.length +
              " tests passed. " +
              (i < 2
                ? "Next level unlocked."
                : "All three city services are online.")}
        </p>
        {!paused && game.unsaved && (
          <p>Browser storage unavailable. Repairs last for this session.</p>
        )}
        <button
          className="runAction"
          onClick={paused ? resume : () => begin((i + 1) % 3)}
        >
          {paused ? "Resume" : i === 2 ? "Replay campaign" : "Next level"}
        </button>
        <button className="quitRun" onClick={quit}>
          {paused ? "Quit repair" : "Explore city"}
        </button>
      </section>
    </div>
  );
}
export function RepairEditor({ game, edit, close, apply, busy, error }) {
  const level = levels[game.index],
    code = game.draft;
  const [result, setResult] = useState(() => testPatch(level, code));
  const [hint, setHint] = useState(false);
  function change(value) {
    edit(value);
    setResult(null);
  }
  function run() {
    setResult(testPatch(level, code));
  }
  return (
    <div
      className="workbench"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" && !busy) close();
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          run();
        }
      }}
    >
      <section role="dialog" aria-label="Repair console">
        <div className="benchBar">
          <Bug size={19} /> LEVEL 0{game.index + 1} /{" "}
          {level.difficulty.toUpperCase()}{" "}
          <button disabled={busy} aria-label="Close editor" onClick={close}>
            <X />
          </button>
        </div>
        <h2>{level.name}</h2>
        <p>{level.problem}</p>
        <div className="benchGrid">
          <div>
            <div className="benchBar">
              {level.path}
              <button disabled={busy} onClick={() => change(level.code)}>
                Reset code
              </button>
            </div>
            <textarea
              autoFocus
              aria-label="Function code"
              spellCheck={false}
              autoCapitalize="off"
              maxLength={1500}
              disabled={busy}
              value={code}
              onChange={(e) => change(e.target.value)}
            />
            <small>
              JavaScript subset · arithmetic, comparisons, if, ternary, let,
              const, for…of, Math.min and Math.max
            </small>
          </div>
          <div className="cases" aria-live="polite">
            <div className="benchBar">
              {result?.rows.length
                ? result.rows.filter((r) => r.ok).length +
                  " / " +
                  result.rows.length +
                  " passed"
                : "Test results"}
            </div>
            {!result ? (
              <p>Run tests to check your changes.</p>
            ) : result.error ? (
              <p className="bad">{result.error}</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Input</th>
                    <th>Expected</th>
                    <th>Actual</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r) => (
                    <tr key={r.input}>
                      <td>{r.input}</td>
                      <td>{r.expected}</td>
                      <td className={r.ok ? "good" : "bad"}>
                        {r.ok ? "✓" : "✕"} {r.actual}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {result?.passed && (
              <p className="good">All tests passed. Ready to restore.</p>
            )}
          </div>
        </div>
        {hint && <p>{level.hint}</p>}
        {error && <p className="bad">{error}</p>}
        <div className="benchActions">
          <button onClick={() => setHint(!hint)}>
            {hint ? "Hide hint" : "Hint"}
          </button>
          <button disabled={busy} onClick={run}>
            <Play size={15} /> Run tests
          </button>
          <button disabled={busy || !result?.passed} onClick={apply}>
            {busy ? "Saving…" : "Restore building"}
          </button>
        </div>
      </section>
    </div>
  );
}
