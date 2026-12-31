import React, { useRef, useState } from "react";
import { GitPullRequest, X } from "lucide-react";
import "../styles/delivery.css";

async function request(payload) {
  const r = await fetch("/delivery", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CodeCity": "review" },
    body: JSON.stringify(payload),
  });
  if (!r.ok)
    throw Error(
      "Delivery service unavailable. Restart CodeCity and open it on localhost.",
    );
  const data = await r.json();
  if (data.error && !data.pending) throw Error(data.error);
  return data;
}

export default function Delivery({ delivery, candidate }) {
  const dialog = useRef();
  const [job, setJob] = useState({}),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const [trusted, trust] = useState(false),
    [suite, select] = useState(""),
    [title, setTitle] = useState(""),
    [head, setHead] = useState(""),
    [body, setBody] = useState(""),
    [confirmed, confirm] = useState(false);
  if (!delivery) return null;
  const { repo, branch, sha, files, complete } = delivery;
  const changes = Object.fromEntries(
    files.filter((f) => f.edited).map((f) => [f.path, f.source]),
  );
  if (candidate) changes[candidate.path] = candidate.source;
  if (!Object.keys(changes).length) return null;
  async function act(label, fn) {
    if (busy) return;
    setBusy(label);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  function open() {
    dialog.current.showModal();
    setJob({});
    setHead("codecity/fix-" + crypto.randomUUID().slice(0, 8));
    setTitle(
      "Fix " +
        Object.keys(changes)[0].split("/").pop() +
        (Object.keys(changes).length > 1 ? " and related files" : ""),
    );
    setBody("");
    trust(false);
    confirm(false);
    act("Fetching project…", async () => {
      const plan = await request({
        action: "prepare",
        repo,
        branch,
        sha,
        changes,
      });
      select(Object.keys(plan.commands)[0]);
      setJob(plan);
    });
  }
  function test() {
    confirm(false);
    setJob({ ...job, passed: false, log: "" });
    act("Running tests…", async () => {
      const result = await request({
        action: "test",
        token: job.token,
        suite,
        trusted,
      });
      setJob({ ...job, ...result });
      if (result.passed && !body)
        setBody("Tested with `" + job.commands[suite] + "`.");
    });
  }
  const validHead =
    head.toLowerCase() !== branch.toLowerCase() &&
    !head.startsWith("refs/") &&
    !head.includes("..") &&
    head
      .split("/")
      .every(
        (part) =>
          /^[a-z0-9_][a-z0-9_.-]*$/i.test(part) &&
          !part.endsWith(".") &&
          !part.endsWith(".lock"),
      );
  function openPR() {
    if (!confirmed || !job.passed) return;
    act("Opening pull request…", async () => {
      const result = await request({
        action: "pull_request",
        token: job.token,
        confirm: repo + "@" + head + "->" + branch,
        head,
        title: title.trim(),
        body,
      });
      if (result.pending) {
        setJob({
          ...job,
          pending: result.pending,
          committed: result.committed,
        });
        confirm(false);
        throw Error(result.error);
      }
      dialog.current.close();
      complete(result, candidate);
    });
  }
  return (
    <>
      <button className="reviewChanges" onClick={open}>
        <GitPullRequest size={16} />
        Test &amp; open PR
      </button>
      <dialog
        className="deliveryDialog"
        ref={dialog}
        onKeyDown={(e) => e.stopPropagation()}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <div className="deliveryTitle">
          GITHUB / REVIEW{" "}
          <button
            disabled={!!busy}
            onClick={() => dialog.current.close()}
            aria-label="Close review"
          >
            <X size={18} />
          </button>
        </div>
        <h2>{repo}</h2>
        <div className="branchInfo">
          {branch} · {sha.slice(0, 8)} · {Object.keys(changes).length}{" "}
          {Object.keys(changes).length === 1 ? "edited file" : "edited files"}
        </div>
        {job.token && (
          <>
            <details open={!job.log}>
              <summary>Review changes</summary>
              <pre>
                {job.diff.split("\n").map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.startsWith("+")
                        ? "added"
                        : line.startsWith("-")
                          ? "removed"
                          : ""
                    }
                  >
                    {line || " "}
                  </div>
                ))}
              </pre>
            </details>
            <label>
              Project tests
              <select
                value={suite}
                disabled={!!busy || !!job.pending}
                onChange={(e) => {
                  select(e.target.value);
                  trust(false);
                  confirm(false);
                  setJob({ ...job, passed: false, log: "" });
                }}
              >
                {Object.entries(job.commands).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            {job.commands[suite].length > 40 && (
              <code>{job.commands[suite]}</code>
            )}
            <label className="checkLine">
              <input
                type="checkbox"
                checked={trusted}
                disabled={!!busy}
                onChange={(e) => trust(e.target.checked)}
              />
              I trust this revision.{" "}
              {job.runner === "docker"
                ? "Tests run offline in Docker. npm ci can use the network to install dependencies."
                : "Tests run with my user permissions in a temporary copy. They can access files and the network."}
            </label>
            <button
              className="deliverAction"
              disabled={!trusted || !!busy || !!job.pending}
              onClick={test}
            >
              Run project tests
            </button>
            {job.log && (
              <>
                <h3 className={job.passed ? "added" : "removed"}>
                  {job.passed ? "Tests passed" : "Tests failed"}
                </h3>
                <pre>{job.log}</pre>
              </>
            )}
            {job.passed && (
              <>
                <label>
                  New branch
                  <input
                    type="text"
                    maxLength={120}
                    value={head}
                    disabled={!!busy || !!job.pending}
                    onChange={(e) => {
                      setHead(e.target.value);
                      confirm(false);
                    }}
                  />
                </label>
                {!validHead && (
                  <p className="removed">
                    Use a new branch name such as codecity/fix-clock.
                  </p>
                )}
                <label>
                  Pull request title
                  <input
                    type="text"
                    maxLength={160}
                    disabled={!!busy}
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      confirm(false);
                    }}
                  />
                </label>
                <label>
                  Description
                  <textarea
                    aria-label="Description"
                    rows={3}
                    maxLength={10000}
                    disabled={!!busy}
                    value={body}
                    onChange={(e) => {
                      setBody(e.target.value);
                      confirm(false);
                    }}
                  />
                </label>
                {job.pending && (
                  <p>
                    Branch {job.pending} created
                    {job.committed ? " and committed" : ""}. Retry here to
                    continue or{" "}
                    <a
                      href={
                        "https://github.com/" + repo + "/tree/" + job.pending
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      view branch
                    </a>
                    .
                  </p>
                )}
                <label className="checkLine">
                  <input
                    type="checkbox"
                    disabled={!!busy}
                    checked={confirmed}
                    onChange={(e) => confirm(e.target.checked)}
                  />
                  {job.pending ? "Continue" : "Create"} {head} and open a pull
                  request into {repo} / {branch}. This will not merge the
                  changes.
                </label>
                <button
                  className="deliverAction"
                  disabled={!!busy || !title.trim() || !confirmed || !validHead}
                  onClick={openPR}
                >
                  {job.pending ? "Retry pull request" : "Create pull request"}
                </button>
              </>
            )}
          </>
        )}
        <div role="status">{busy}</div>
        {error && (
          <p role="alert" className="removed">
            {error}
          </p>
        )}
      </dialog>
    </>
  );
}
