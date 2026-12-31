import React, { useState, useRef, useEffect } from "react";
import { Bug, X, Download } from "lucide-react";
import Delivery from "./Delivery";

function Receipt({ commit }) {
  return (
    <p>
      {commit.head} → {commit.base} ·{" "}
      <a
        className="commitLink"
        href={commit.url}
        target="_blank"
        rel="noreferrer"
      >
        View pull request #{commit.number}
      </a>
    </p>
  );
}

export function getTasks(files) {
  return files.flatMap((file) =>
    (file.bugs || []).map((b) => ({
      ...b,
      file,
      symbol: file.symbols[b.floor] || "File lobby",
    })),
  );
}
function DownloadFile({ file }) {
  function download() {
    const url = URL.createObjectURL(
      new Blob([file.source], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = file.path.split("/").pop();
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return (
    <button onClick={download}>
      <Download size={16} />
      Download {file.path.split("/").pop()}
    </button>
  );
}
export function RepoList({ tasks, files, begin, delivery }) {
  const [limit, setLimit] = useState(12);
  const edits = files.filter((f) => f.edited);
  return (
    <div className="campaign repoIssues">
      <strong>
        <Bug size={18} />
        Repository missions <span>{tasks.length} open</span>
      </strong>
      <p>
        {tasks.length
          ? "Pick a finding and follow GPS. Press E to enter, then use the lift to reach the reported line."
          : "No matching warnings in the loaded files. Other bugs may still exist."}
      </p>
      <div className="issueScroll">
        {tasks.slice(0, limit).map((t, i) => (
          <button key={i} onClick={() => begin(i)}>
            <b>
              {t.title}
              <small>
                {t.file.path} · L{t.line} · {t.symbol}
              </small>
            </b>
            <span>{t.floor < 0 ? "Lobby" : "F" + (t.floor + 1)}</span>
          </button>
        ))}
        {tasks.length > limit && (
          <button onClick={() => setLimit(limit + 25)}>Show more</button>
        )}
      </div>
      <p>
        Findings use static checks. Coverage varies by language.{" "}
        {delivery
          ? "Test your edits and open a pull request or download them before leaving."
          : "Open the latest GitHub revision to create a pull request. Download local fixes before leaving."}
      </p>
      {delivery?.receipt && <Receipt commit={delivery.receipt} />}
      <Delivery delivery={delivery} />
      {edits.map((f) => (
        <div key={f.path}>
          <small>{f.path}</small>
          <DownloadFile file={f} />
        </div>
      ))}
    </div>
  );
}
export function RepoResult({ game, quit, resume, tasks, begin, delivery }) {
  const file = game.updated;
  return (
    <div className="runShade shade">
      <section className="runPanel">
        <header>
          <Bug />
          REPOSITORY MISSIONS
        </header>
        {game.paused ? (
          <>
            <h1>Mission paused</h1>
            <button className="runAction" onClick={resume}>
              Resume
            </button>
          </>
        ) : (
          <>
            <h1>{game.commit ? "Pull request opened" : "Warning cleared"}</h1>
            <p>
              {file.path} · {file.bugs.length} remaining in this file.{" "}
              {tasks.length} open across the project.
            </p>
            {game.commit ? (
              <Receipt commit={game.commit} />
            ) : (
              <>
                <p>
                  Updated in this tab only.{" "}
                  {delivery
                    ? "Review and test all local edits before publishing."
                    : "Download the file to run your project tests."}
                </p>
                <Delivery delivery={delivery} />
              </>
            )}
            <div className="campaign">
              <DownloadFile file={file} />
            </div>
            {tasks.length > 0 && (
              <button className="runAction" onClick={() => begin(0)}>
                Next mission
              </button>
            )}
          </>
        )}
        <button className="quitRun" onClick={quit}>
          {game.paused ? "Quit mission" : "Explore city"}
        </button>
      </section>
    </div>
  );
}

function verify(task, updated) {
  const { file, rule, line, floor } = task;
  const before = file.bugs,
    after = updated.bugs;
  const syntax = after.find((b) => b.rule === "syntax");
  if (syntax) throw Error("Line " + syntax.line + " · " + syntax.detail);
  if (rule === "syntax") return;
  const symbol = file.symbols[floor];
  if (
    floor >= 0 &&
    updated.symbols.filter((s) => s === symbol).length <
      file.symbols.filter((s) => s === symbol).length
  )
    throw Error("Keep the target function in the file.");
  const old = file.source.split(/\r?\n/),
    next = updated.source.split(/\r?\n/);
  let start = 0,
    end = old.length;
  while (start < end && old[start] === next[start]) start++;
  while (
    end > start &&
    old[end - 1] === next[next.length - old.length + end - 1]
  )
    end--;
  const firstKey =
    rule === "duplicate" ? Number(task.detail.match(/line (\d+)/)?.[1]) : 0;
  if (![line, firstKey].some((n) => n > start && n <= end))
    throw Error("Change the reported line before rescanning.");
  const count = (list, r) => list.filter((b) => b.rule === r).length;
  const newEnd = end + next.length - old.length;
  const remains = after.find(
    (b) => b.rule === rule && b.line > start && b.line <= newEnd,
  );
  if (count(after, rule) >= count(before, rule) || remains)
    throw Error(
      "Check the " +
        task.title +
        " warning" +
        (remains ? " on line " + remains.line : "") +
        ".",
    );
  for (const b of after)
    if (count(after, b.rule) > count(before, b.rule))
      throw Error("New warning on line " + b.line + " · " + b.title);
}
export function RepoEditor({ game, edit, apply, scan, close, delivery }) {
  const task = game.tasks[game.index],
    { file, line } = task,
    area = useRef();
  const [status, setStatus] = useState({}),
    [selected, select] = useState(line);
  function locate() {
    const el = area.current,
      lines = el.value.split("\n");
    const pos = lines.slice(0, line - 1).reduce((n, s) => n + s.length + 1, 0);
    el.focus();
    el.setSelectionRange(pos, pos + (lines[line - 1]?.length || 0));
    el.scrollTop = Math.max(0, (line - 4) * 22);
  }
  useEffect(locate, []);
  async function check() {
    if (status.busy) return;
    setStatus({ busy: true });
    try {
      const source = game.draft.replace(
        /\r?\n/g,
        file.source.includes("\r\n") ? "\r\n" : "\n",
      );
      if (!source.trim() || source === file.source)
        throw Error("Edit the file before rescanning.");
      const updated = await scan(file.path, source);
      verify(task, updated);
      setStatus({ updated });
    } catch (e) {
      setStatus({ error: e.message });
    }
  }
  return (
    <div
      className="workbench"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" && !status.busy) close();
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          check();
        }
      }}
    >
      <section role="dialog" aria-label="Repository editor">
        <div className="benchBar">
          <Bug size={18} /> STATIC CHECK · L{line}
          <button
            aria-label="Close editor"
            disabled={status.busy}
            onClick={close}
          >
            <X />
          </button>
        </div>
        <h2>{task.title}</h2>
        <p>{task.detail}</p>
        <div className="benchBar">
          {file.path}
          <button onClick={locate}>Go to L{line}</button>
        </div>
        <textarea
          ref={area}
          aria-label="File code"
          spellCheck={false}
          wrap="off"
          style={{ lineHeight: "22px", height: "36dvh" }}
          autoCapitalize="off"
          disabled={status.busy}
          value={game.draft}
          onSelect={(e) =>
            select(
              e.target.value.slice(0, e.target.selectionStart).split("\n")
                .length,
            )
          }
          onChange={(e) => {
            edit(e.target.value);
            setStatus({});
          }}
        />
        <small>Line {selected} · Local copy · Rescan uses static checks</small>
        <div aria-live="polite">
          {status.error && <p className="bad">{status.error}</p>}
          {status.updated && (
            <p className="good">
              Warning cleared. {status.updated.bugs.length} other findings in
              this file. Behavior untested.
            </p>
          )}
        </div>
        {status.updated && (
          <Delivery delivery={delivery} candidate={status.updated} />
        )}
        <div className="benchActions">
          <button
            disabled={status.busy}
            onClick={() => {
              edit(file.source);
              setStatus({});
            }}
          >
            Reset file
          </button>
          <button disabled={status.busy} onClick={check}>
            {status.busy ? "Checking…" : "Rescan"}
          </button>
          <button
            disabled={!status.updated}
            onClick={() => apply(status.updated)}
          >
            Apply locally
          </button>
        </div>
      </section>
    </div>
  );
}
