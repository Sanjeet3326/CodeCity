import React, { useMemo, useState } from "react";
import { cycles, replacements } from "../project/tools.mjs";
import { api } from "../project/imports";
import "../styles/project.css";
export default function ProjectTools({
  files,
  demo,
  inspect,
  apply,
  busy,
  loading,
}) {
  const [find, search] = useState(""),
    [replace, setReplace] = useState(""),
    [error, fail] = useState("");
  const groups = useMemo(() => cycles(files), [files]);
  const preview = useMemo(() => {
    try {
      return { changes: replacements(files, find, replace) };
    } catch (e) {
      return { changes: [], message: e.message };
    }
  }, [files, find, replace]);
  const { changes, message } = preview;
  async function update() {
    if (!changes.length || loading) return;
    busy(true);
    fail("");
    try {
      const data = await api({
        files: Object.fromEntries(changes.map((c) => [c.file.path, c.source])),
        knownPaths: files.map((f) => f.path),
      });
      if (data.files.length !== changes.length)
        throw Error("Some files could not be checked. No changes applied.");
      const invalid = data.files.find((f) =>
        f.bugs.some((b) => b.rule === "syntax"),
      );
      if (invalid)
        throw Error(
          "Check syntax in " + invalid.path + ". No changes applied.",
        );
      apply(data.files);
    } catch (e) {
      fail(e.message);
    } finally {
      busy(false);
    }
  }
  return (
    <div className="projectTools">
      <details>
        <summary>Circular imports · {groups.length} groups</summary>
        {groups.length === 0 && <p>No cycles found in resolved imports.</p>}
        {groups.map((g, i) => (
          <div key={i}>
            <b>Group {i + 1}</b>
            {g.map((path) => (
              <button
                disabled={loading}
                key={path}
                onClick={() => inspect(files.find((f) => f.path === path))}
              >
                {path}
              </button>
            ))}
          </div>
        ))}
      </details>
      {demo ? (
        <p>Import a repository to edit local copies.</p>
      ) : (
        <>
          <h3>Find and replace</h3>
          <p>
            Literal, case-sensitive text across loaded files. Review each change
            before applying it to the local copy.
          </p>
          <label>
            Find
            <input
              aria-label="Find text"
              disabled={loading}
              value={find}
              onChange={(e) => {
                search(e.target.value);
                fail("");
              }}
            />
          </label>
          <label>
            Replace
            <input
              aria-label="Replacement text"
              disabled={loading}
              value={replace}
              onChange={(e) => {
                setReplace(e.target.value);
                fail("");
              }}
            />
          </label>
          {message && <p role="alert">{message}</p>}
          {find && !message && !changes.length && <p>No changes found.</p>}
          {changes.map(({ file, source, count }) => (
            <Comparison
              key={file.path}
              path={file.path}
              before={file.source}
              after={source}
              count={count}
            />
          ))}
          {error && <p role="alert">{error}</p>}
          <button
            className="wide"
            disabled={loading || !changes.length}
            onClick={update}
          >
            Apply locally to {changes.length}{" "}
            {changes.length === 1 ? "file" : "files"}
          </button>
          {files.some((f) => f.edited) && (
            <>
              <h3>Unpublished edits</h3>
              {files
                .filter((f) => f.edited)
                .map((f) => (
                  <Comparison
                    key={f.path}
                    path={f.path}
                    before={f.original}
                    after={f.source}
                  />
                ))}
              <p>
                Open Play to download your edits or review them for a pull
                request.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
function Comparison({ path, before, after, count }) {
  const [expanded, toggle] = useState(false);
  return (
    <details onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>
        {path} {count && " · " + count + " matches"}
      </summary>
      {expanded && (
        <>
          <b>Before</b>
          <pre>{before}</pre>
          <b>After</b>
          <pre>{after}</pre>
        </>
      )}
    </details>
  );
}
