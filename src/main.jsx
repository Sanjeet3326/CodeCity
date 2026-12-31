import { useCity } from "./city/useCity";
import { useDrafts } from "./project/useDrafts";
import { useGameRoute } from "./missions/useGameRoute";
import ImportPanel, { remember } from "./components/ImportPanel";
import { answerTask, advance } from "./missions/missions.mjs";
import { RunHUD, RunPanel } from "./components/PatchRun";
import { levels, savedPatches, testPatch } from "./missions/repairs.mjs";
import { RepairResult } from "./components/Repair";
import { getTasks, RepoList, RepoResult } from "./components/RepoMissions";
import { Gamepad2 } from "lucide-react";
import { Finder, Guidance } from "./components/Navigator";
import { Navigation } from "lucide-react";

import { Car, DoorOpen, RotateCcw, SquareParking } from "lucide-react";
import { DayClock } from "./components/DayClock";
import React, { useState as state, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Wrench,
  Plus,
  Minus,
  Scan,
  Folder,
  ChevronRight,
  ChevronDown,
  GitBranch,
  Search,
  Play,
  Pause,
  X,
  Network,
  Upload,
  FolderOpen,
  FileCode2,
  Box,
  CircleHelp,
  Route,
  History,
  Layers,
  PanelLeft,
  Footprints,
  ArrowUp,
  ArrowDown,
  Map as MapIcon,
  Orbit,
  Flame,
  ChevronLeft,
  Crosshair,
  Focus,
  ArrowLeft,
  Code2,
  GitCommitHorizontal,
  BookMarked,
} from "lucide-react";
import "@fontsource-variable/space-grotesk";
import "@fontsource/ibm-plex-mono/400.css";
import "./styles/style.css";
import { level, colors } from "./city/city";
import { sample, demo, api, readFolder } from "./project/imports";
const ProjectTools = React.lazy(() => import("./components/ProjectTools"));
const Interior = React.lazy(() => import("./components/Interior"));
const Inspector = React.lazy(() => import("./components/Inspector"));
import { draftKey, readDraft, saveDraft, recover } from "./project/drafts.mjs";
function App() {
  const [project, setProject] = state(demo),
    [files, setFiles] = state([]),
    [idx, setIdx] = state(10),
    [loading, busy] = state(false),
    [error, fail] = state(""),
    [popup, modal] = state(""),
    [selected, select] = state(null),
    [hover, tip] = state(null),
    [links, setLinks] = state(false),
    [play, animate] = state(false),
    [query, filter] = state(""),
    [expanded, expand] = state({}),
    [traces, trace] = state([]),
    [traffic, drive] = state(false),
    [scope, district] = state(""),
    [finder, find] = state(null),
    [pilotStatus, setPilotStatus] = state(""),
    [target, navigate] = state(null),
    [actorFloor, setActorFloor] = state(null),
    [inside, setInside] = state(null),
    [mode, setMode] = state("city"),
    [orbit, spin] = state(false),
    [metric, rank] = state("Folders"),
    [lang, setLang] = state(""),
    [severity, setSeverity] = state(-1),
    [trail, setTrail] = state([]),
    [skipped, setSkipped] = state(0),
    [panel, toggle] = state(innerWidth > 850);
  const [game, setGame] = state(null);
  const repoTasks = React.useMemo(
    () => (project.demo ? [] : getTasks(files)),
    [files, project.demo],
  );
  const [patches, setPatches] = state(savedPatches);
  const [repairError, setRepairError] = state("");
  const [best, record] = state(() => {
    try {
      return Number(localStorage.getItem("codecity-best")) || 0;
    } catch {
      return 0;
    }
  });
  const world = useRef({
    hour: 14.5,
    running: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    life: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
  useEffect(() => {
    const mobile = matchMedia("(max-width:850px)");
    const fold = () => {
      if (mobile.matches) toggle(false);
    };
    mobile.addEventListener("change", fold);
    return () => mobile.removeEventListener("change", fold);
  }, []);
  const ref = useRef(),
    view = useRef(),
    cache = useRef({}),
    traceInput = useRef(),
    search = useRef();
  const commits = project.history,
    rev = commits[idx],
    byDir = (f) => f.path.split("/").slice(0, -1).join("/") || "root";
  const { dirty, setDirty, saveFailed, setSaveFailed, saveFile } = useDrafts(
    project,
    rev,
  );
  const languages = [...new Set(files.map((f) => f.language))].sort();
  const matching = React.useMemo(() => {
    const q = query.toLowerCase().trim();
    return files
      .filter(
        (f) =>
          (!lang || lang === f.language) &&
          (!scope || scope === byDir(f)) &&
          (severity < 0 || level(f) === severity) &&
          (!q ||
            f.path.toLowerCase().includes(q) ||
            f.symbols?.some((s) => s.toLowerCase().includes(q))),
      )
      .sort((a, b) =>
        metric === "Complexity"
          ? b.score - a.score
          : metric === "Lines"
            ? b.lines - a.lines
            : metric === "Imports"
              ? b.deps.length - a.deps.length
              : 0,
      );
  }, [files, lang, scope, severity, query, metric]);
  const subset = React.useMemo(
    () =>
      matching.length === files.length
        ? null
        : new Set(matching.map((f) => f.path)),
    [matching, files],
  );
  const groups = Map.groupBy(matching, byDir);
  const ordered = matching.includes(selected) || !selected ? matching : files;
  const index = ordered.indexOf(selected);
  const { task, inRun, suspended, pause, gameRoute, start, repoMission } =
    useGameRoute({
      game,
      setGame,
      world,
      view,
      setInside,
      drive,
      beginRoute,
      files,
      project,
      repoTasks,
      rev,
    });
  async function scan(path, source) {
    const data = await api({
      files: { [path]: source },
      knownPaths: files.map((f) => f.path),
    });
    return data.files[0];
  }
  function applyBatch(updates) {
    const byPath = new Map(updates.map((f) => [f.path, f]));
    if (
      files.some(
        (f) =>
          byPath.has(f.path) &&
          readDraft(draftKey(project, rev, f.path), f.original ?? f.source)
            ?.draft != null,
      )
    )
      throw Error(
        "An editor draft exists. Finish or reset that draft before replacing text.",
      );
    const changed = files.map((file) => {
      const update = byPath.get(file.path);
      if (!update) return file;
      saveFile(file, update.source, null);
      return {
        ...update,
        original: file.original ?? file.source,
        edited: true,
        service: update.bugs.length ? "offline" : "online",
      };
    });
    cache.current[idx] = { ...cache.current[idx], files: changed };
    setFiles(changed);
    clear();
    navigate(null);
    setMode("city");
    open("");
  }
  function applyEdit(file) {
    const prior = task.file;
    saveFile(prior, file.source, null);
    const updated = {
      ...file,
      original: prior.original ?? prior.source,
      edited: true,
      service: file.bugs.length ? "offline" : "online",
    };
    const changed = files.map((f) => (f.path === updated.path ? updated : f));
    cache.current[idx] = { ...cache.current[idx], files: changed };
    setInside(null);
    navigate(null);
    setFiles(changed);
    setMode("city");
    setGame({ ...game, phase: "won", updated });
  }
  function reviewed(commit, candidate) {
    const changed = files.map((f) => {
      const item = candidate?.path === f.path ? candidate : f;
      if (!item.edited && item !== candidate) return f;
      saveDraft(draftKey(project, rev, item.path), null, null, null);
      return {
        ...item,
        edited: false,
        service: item.bugs.length ? "offline" : "online",
      };
    });
    // Keep the working copy visible without advancing the default branch history.
    cache.current[idx] = { ...cache.current[idx], files: changed };
    setDirty(
      Object.entries(cache.current).some(
        ([i, data]) => Number(i) !== idx && data.files.some((f) => f.edited),
      ),
    );
    setProject({ ...project, receipt: commit });
    setFiles(changed);
    if (game.repository) {
      setInside(null);
      navigate(null);
      setMode("city");
      setGame({
        ...game,
        phase: "won",
        commit,
        updated: candidate || game.updated,
      });
    }
  }
  const delivery =
    project.github && idx === commits.length - 1
      ? {
          repo: project.name,
          branch: project.branch,
          sha: rev.id,
          files,
          complete: reviewed,
          receipt: project.receipt,
        }
      : null;
  function repair(index) {
    if (index > patches.length || !project.demo || idx !== 10) return;
    const tasks = levels.map((l) => {
      const file = files.find((f) => f.path === l.path),
        floor = file.symbols.indexOf(l.symbol);
      return { file, floor, symbol: l.symbol, line: file.functions[floor] };
    });
    setRepairError("");
    gameRoute({
      repair: true,
      index,
      tasks,
      phase: "drive",
      draft: levels[index].code,
    });
  }
  async function restore() {
    const { index, draft } = game;
    if (loading || !testPatch(levels[index], draft).passed) return;
    const updated = patches.slice();
    updated[index] = draft;
    busy(true);
    try {
      const data = await api(sample(10, updated));
      decorate(data, updated);
      let unsaved = false;
      try {
        localStorage.setItem("city-repairs-v1", JSON.stringify(updated));
      } catch {
        unsaved = true;
      }
      cache.current[10] = data;
      setPatches(updated);
      setInside(null);
      navigate(null);
      setFiles(data.files);
      setMode("city");
      setGame({ ...game, phase: "won", unsaved });
    } catch (e) {
      setRepairError(e.message);
    } finally {
      busy(false);
    }
  }
  function decorate(data, fixes) {
    for (const file of data.files) {
      const n = levels.findIndex((l) => l.path === file.path);
      if (n >= 0) file.service = fixes[n] ? "online" : "offline";
    }
  }
  function quit() {
    if (inRun) {
      view.current?.park();
      navigate(null);
      setInside(null);
      setMode("city");
      toggle(innerWidth > 850);
      clear();
    }
    setGame(null);
  }
  function solve(choice) {
    const next = answerTask(game, choice);
    setGame(next);
    if (next.score > best) {
      record(next.score);
      try {
        localStorage.setItem("codecity-best", String(next.score));
      } catch {
        /* Storage can be unavailable in private browsing. */
      }
    }
  }
  function pilotChanged(status) {
    setPilotStatus(status);
    if (status && status !== "Parked")
      setGame((g) =>
        g?.phase === "drive" && !g.assist ? { ...g, assist: true } : g,
      );
  }
  function gps(seed = "") {
    animate(false);
    tip(null);
    view.current?.park();
    find(seed);
  }
  function beginRoute(hit) {
    clear();
    toggle(false);
    spin(false);
    setLinks(false);
    setMode("drive");
    find(null);
    navigate(hit);
  }
  function enterBuilding(file, floor = null) {
    setActorFloor(floor);
    animate(false);
    tip(null);
    setInside(file);
  }
  useEffect(() => {
    view.current?.interior(!!inside);
  }, [inside]);
  function choose(f) {
    select(f);
    tip(null);
    animate(false);
    spin(false);
    setTrail([]);
    if (f && innerWidth < 1050) toggle(false);
  }
  function clear() {
    district("");
    rank("Folders");
    filter("");
    setSeverity(-1);
    setLang("");
    choose(null);
  }
  function focusDir(d) {
    setMode("city");
    clear();
    district(d);
    expand({ [d]: true });
    if (innerWidth <= 850) toggle(false);
  }
  function step(delta) {
    if (ordered.length)
      choose(
        ordered[(Math.max(index, 0) + delta + ordered.length) % ordered.length],
      );
  }
  function follow(path) {
    const f = files.find((f) => f.path === path);
    if (f) {
      setTrail((t) => [...t.slice(-49), selected]);
      select(f);
    }
  }
  function hot() {
    clear();
    rank("Complexity");
    choose([...files].sort((a, b) => b.score - a.score)[0]);
  }
  async function load(p, i, newProject = false) {
    if (loading) return;
    if (
      newProject &&
      dirty &&
      !window.confirm(
        saveFailed
          ? "Autosave failed. Switching projects may discard edits. Continue?"
          : "You have unpublished edits. Download them before closing this tab. Switch projects?",
      )
    )
      return;
    busy(true);
    fail("");
    tip(null);
    try {
      let data = !newProject && cache.current[i];
      const fresh = !data;
      if (!data)
        data = await api(
          p.demo
            ? sample(i, patches)
            : p.zip
              ? p.zip
              : p.local
                ? { files: p.local }
                : { repo: p.name, sha: p.history?.[i]?.id },
        );
      if (p.demo && i === 10) decorate(data, patches);
      if (!p.demo)
        for (const f of data.files) if (f.bugs?.length) f.service = "offline";
      if (newProject) {
        if (data.history) {
          p = { ...p, branch: data.branch, history: data.history };
          i = data.history.length - 1;
        }
      }
      if (fresh && !p.demo)
        data.files = await recover(data.files, p, p.history[i], api);
      const restored = data.files.some(
        (f) =>
          f.edited ||
          (!p.demo &&
            readDraft(draftKey(p, p.history[i], f.path), f.original ?? f.source)
              ?.draft != null),
      );
      if (restored || newProject) setDirty(restored);
      if (newProject) {
        setSaveFailed(false);
        cache.current = {};
        expand({});
        filter("");
        setLinks(false);
        if (p.github) remember(p.name);
        delete p.local;
        delete p.zip;
        clear();
        setMode("city");
      }
      cache.current[i] = data;
      setInside(null);
      navigate(null);
      find(null);
      setFiles(data.files);
      setSkipped(data.skipped || p.skipped || 0);
      setTrail([]);
      district("");
      setProject(p);
      setIdx(i);
      select(null);
      if (files.length) modal("");
      drive(false);
      trace([]);
    } catch (e) {
      fail(e.message);
      animate(false);
    } finally {
      busy(false);
    }
  }
  useEffect(() => {
    load(demo, 10, true);
  }, []);
  useCity({
    ref,
    view,
    files,
    choose,
    tip,
    traces,
    focusDir,
    world,
    enterBuilding,
    pilotChanged,
    fail,
    target,
    selected,
    links,
    traffic,
    scope,
    mode,
    orbit,
    subset,
  });
  useEffect(() => {
    if (!play || loading) return;
    if (idx === commits.length - 1) {
      animate(false);
      return;
    }
    const id = setTimeout(() => load(project, idx + 1), 1250);
    return () => clearTimeout(id);
  }, [idx, loading, play]);
  useEffect(() => {
    const close = (e) => {
      if (game) {
        if (e.key === "Escape" && !inside && !e.repeat) {
          if (game.phase === "intro") quit();
          else pause();
        }
        return;
      }
      if (inside) return;
      if (finder !== null) {
        if (e.key === "Escape") find(null);
        return;
      }
      if (e.key === "Escape") {
        if (popup) {
          if (loading) return;
          modal("");
          return;
        }
        if (!selected) {
          clear();
          setMode("city");
        }
        spin(false);
        modal("");
        select(null);
        animate(false);
      }
      if (
        popup ||
        /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      if (e.key === "/") {
        e.preventDefault();
        if (mode === "drive" || mode === "walk") {
          gps();
          return;
        }
        toggle(true);
        setTimeout(() => search.current?.focus(), 40);
      }
      if (selected && e.key === "ArrowRight") step(1);
      if (selected && e.key === "ArrowLeft") step(-1);
      if (e.key === "Home") {
        clear();
        setMode("city");
        view.current?.reset();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  });
  function open(s) {
    modal(s);
    fail("");
    animate(false);
    tip(null);
  }
  async function local(e) {
    if (loading) return;
    busy(true);
    try {
      await readFolder(e, load, setProgress);
    } finally {
      busy(false);
      setProgress("");
    }
  }
  const [progress, setProgress] = state("");
  async function readTrace(e) {
    try {
      const data = JSON.parse(await e.target.files[0].text()),
        paths = new Set(files.map((f) => f.path));
      if (
        !Array.isArray(data) ||
        !data.length ||
        data.length > 2000 ||
        !data.every(
          (t) =>
            paths.has(t.from) &&
            paths.has(t.to) &&
            Number.isFinite(t.ms) &&
            t.ms >= 0,
        )
      )
        throw Error(
          "Use 1–2,000 events with matching file paths and nonnegative timestamps.",
        );
      trace(data.sort((a, b) => a.ms - b.ms));
      drive(true);
      setLinks(true);
      modal("");
      fail("");
    } catch (e) {
      fail(e.message);
    }
    e.target.value = "";
  }
  const total = (k) =>
    files.reduce((sum, f) => sum + k(f), 0).toLocaleString("en-US");
  const go = (i) => {
    animate(false);
    load(project, i);
  };
  return (
    <>
      <div className="scene" ref={ref} />
      {game?.repository && suspended && (
        <RepoResult
          delivery={delivery}
          game={game}
          quit={quit}
          resume={pause}
          tasks={repoTasks}
          begin={repoMission}
        />
      )}
      {game?.repair && !game.repository && suspended && (
        <RepairResult game={game} resume={pause} quit={quit} begin={repair} />
      )}
      {game && !game.repair && (
        <RunPanel
          repository={
            !project.demo && (
              <RepoList
                delivery={delivery}
                tasks={repoTasks}
                files={files}
                begin={repoMission}
              />
            )
          }
          count={patches.length}
          begin={project.demo && idx === 10 ? repair : null}
          game={game}
          start={start}
          quit={quit}
          resume={pause}
          next={() => gameRoute(advance(game))}
          best={best}
        />
      )}
      {saveFailed && (
        <div className="saveWarning" role="alert">
          Autosave unavailable. Download your edits before leaving.
        </div>
      )}
      <header className={inRun ? "runHeader" : ""}>
        <div className="logo">
          <svg width="34" height="36" viewBox="0 0 34 36">
            <g stroke="#172431" strokeWidth="1.6" strokeLinejoin="round">
              <path fill="#ff795d" d="M2 10 17 2 32 10 17 18Z" />
              <path fill="#ffe3c4" d="M2 10 17 18V34L2 26Z" />
              <path fill="#233344" d="M32 10 17 18V34L32 26Z" />
              <path
                fill="none"
                d="M7 13V23L12 26M22 15V25L27 22"
                stroke="#ff795d"
              />
            </g>
          </svg>
          CodeCity
        </div>
        {inRun ? (
          <RunHUD game={game} pause={pause} />
        ) : (
          <>
            <button
              className="repo"
              disabled={loading}
              onClick={() => open("Import repository")}
            >
              <BookMarked />
              {project.name}
              {project.demo && <em>Demo</em>}
              <ChevronDown />
            </button>
            <span className="branch">
              <GitBranch />
              {project.branch}
              {delivery?.receipt
                ? " · PR #" + delivery.receipt.number + " preview"
                : ""}
            </span>
            <button
              className="playGame"
              aria-label="Play"
              title={
                project.demo
                  ? "Play"
                  : repoTasks.length +
                    " repository warnings · Play to investigate"
              }
              disabled={loading || !files.length}
              onClick={() => {
                animate(false);
                view.current?.park();
                tip(null);
                setGame({ phase: "intro" });
              }}
            >
              <Gamepad2 />
              Play
              {!project.demo && (
                <span className="issueCount">{repoTasks.length}</span>
              )}
            </button>
            <button
              className="gpsButton"
              aria-label="GPS"
              title="Find a file or function to drive to"
              disabled={!files.length || loading}
              onClick={() => gps(query)}
            >
              <Navigation />
              GPS
            </button>
            <DayClock world={world} />
            <button
              className="help"
              aria-label="Help"
              onClick={() => open("City guide")}
            >
              <CircleHelp />
            </button>
            <button
              className="primary"
              disabled={loading}
              onClick={() => open("Import repository")}
            >
              <Plus />
              <span>Import repo</span>
            </button>
          </>
        )}
      </header>
      {!panel && !inRun && (
        <button
          className="restore card"
          aria-label="Show explorer"
          onClick={() => toggle(true)}
        >
          <PanelLeft />
        </button>
      )}
      {panel && (
        <aside className="card">
          <div className="title">
            <Layers />
            Explorer
            <button
              title="Project tools"
              aria-label="Project tools"
              disabled={loading || !!game}
              onClick={() => open("Project tools")}
            >
              <Wrench />
            </button>
            <button aria-label="Hide explorer" onClick={() => toggle(false)}>
              <PanelLeft />
            </button>
          </div>
          <div className="stats">
            {[
              [files.length, "Files"],
              [total((f) => f.functions.length), "Functions"],
              [total((f) => f.lines), "Lines"],
            ].map(([n, t]) => (
              <div key={t}>
                <strong>{n}</strong>
                {t}
              </div>
            ))}
          </div>
          <label>
            <Search />
            <input
              ref={search}
              placeholder="Find file or function   /"
              onKeyDown={(e) => {
                if (e.key === "Enter" && matching.length) choose(matching[0]);
              }}
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
            {query && (
              <button onClick={() => filter("")}>
                <X />
              </button>
            )}
          </label>
          {query && (
            <button className="routeSearch" onClick={() => gps(query)}>
              <Navigation />
              Find on GPS
            </button>
          )}
          <div className="sort">
            <select
              aria-label="Sort files"
              value={metric}
              onChange={(e) => rank(e.target.value)}
            >
              {["Folders", "Complexity", "Lines", "Imports"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              <option value="">All languages</option>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {l.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          {skipped > 0 && (
            <small>{skipped} files skipped by import limits</small>
          )}
          <section>
            {metric !== "Folders" ? (
              matching.map((f) => (
                <button
                  key={f.path}
                  title={f.path}
                  className={"row ranked " + (f === selected ? "active" : "")}
                  onClick={() => choose(f)}
                >
                  <i style={{ background: colors[level(f)] }} />
                  <span>{f.path.split("/").pop()}</span>
                  <small>
                    {metric === "Complexity"
                      ? f.score
                      : metric === "Lines"
                        ? f.lines
                        : f.deps.length}
                  </small>
                </button>
              ))
            ) : (
              <>
                {[...groups].map(([d, list]) => {
                  const show = expanded[d] ?? !!(query || scope);
                  return (
                    <React.Fragment key={d}>
                      <div className="folderline">
                        <button
                          className="row"
                          title={d}
                          onClick={() => expand({ ...expanded, [d]: !show })}
                        >
                          {show ? <ChevronDown /> : <ChevronRight />}
                          {show ? <FolderOpen /> : <Folder />}
                          <span>{d.replace(/^src\//, "")}</span>
                          <small>{list.length}</small>
                        </button>
                        <button
                          title={"Focus " + d}
                          onClick={() => focusDir(d)}
                        >
                          <Crosshair />
                        </button>
                      </div>
                      {show &&
                        list.map((f) => (
                          <button
                            key={f.path}
                            className={
                              "row file " + (selected === f ? "active" : "")
                            }
                            onClick={() => {
                              choose(f);
                              if (innerWidth < 850) toggle(false);
                            }}
                          >
                            <i style={{ background: colors[level(f)] }} />
                            {f.path.split("/").pop()}
                          </button>
                        ))}
                    </React.Fragment>
                  );
                })}
              </>
            )}
            {!groups.size && <p>No matching files</p>}
          </section>
        </aside>
      )}
      {!selected && !inRun && (
        <nav className="modes card">
          <button
            className={mode === "city" ? "current" : ""}
            onClick={() => {
              setMode("city");
              spin(false);
              view.current?.reset();
            }}
          >
            <Box />
            City
          </button>
          <button
            className={mode === "map" ? "current" : ""}
            onClick={() => {
              spin(false);
              setMode("map");
            }}
          >
            <MapIcon />
            Map
          </button>
          <button
            className={orbit ? "current" : ""}
            onClick={() => {
              setMode("city");
              spin(!orbit);
            }}
          >
            <Orbit />
            Orbit
          </button>
          <button
            className={mode === "walk" ? "current" : ""}
            onClick={() => {
              clear();
              spin(false);
              setMode("walk");
              toggle(false);
            }}
          >
            <Footprints />
            Walk
          </button>
          <button
            className={mode === "drive" ? "current" : ""}
            onClick={() => {
              clear();
              spin(false);
              setMode("drive");
              toggle(false);
            }}
          >
            <Car />
            Drive
          </button>
          <button onClick={hot} disabled={!files.length}>
            <Flame />
            Hotspots
          </button>
        </nav>
      )}
      {!selected && (subset || scope || metric !== "Folders") && (
        <button className="scope card" onClick={clear} title="Clear filters">
          {scope || "Results"} · {matching.length} files
          <X />
        </button>
      )}
      <div className="legend card">
        <b>Complexity</b>
        {["Low", "Medium", "High"].map((v, i) => (
          <button
            className={severity === i ? "active" : ""}
            key={v}
            title={"Filter " + v + " complexity"}
            onClick={() => {
              choose(null);
              setSeverity(severity === i ? -1 : i);
            }}
          >
            <i style={{ background: colors[i] }} />
            {v}
          </button>
        ))}
      </div>
      <div className="tools card">
        {[
          [Network, "Dependencies", () => setLinks(!links), links],
          [
            Route,
            "Runtime trace",
            () => (traces.length ? drive(!traffic) : open("Runtime trace")),
            traffic,
          ],
          [Plus, "Zoom in", () => view.current?.zoom(1.24)],
          [Minus, "Zoom out", () => view.current?.zoom(0.8)],
          [
            Scan,
            "Reset view",
            () => {
              clear();
              setMode("city");
              view.current?.reset();
            },
          ],
        ].map(([Icon, t, fn, a]) => (
          <button
            key={t}
            title={t}
            aria-label={t}
            className={a ? "active" : ""}
            onClick={fn}
          >
            <Icon />
          </button>
        ))}
      </div>
      {finder !== null && (
        <Finder
          files={files}
          seed={finder}
          close={() => find(null)}
          start={beginRoute}
        />
      )}
      {target &&
        !inside &&
        !selected &&
        (mode === "drive" || mode === "walk") && (
          <Guidance
            mission={task}
            driving={mode === "drive"}
            status={pilotStatus}
            togglePilot={() => view.current?.togglePilot()}
            target={target}
            change={() => gps(target.name)}
            cancel={() => navigate(null)}
          />
        )}
      {inside && (
        <React.Suspense fallback={<div role="status">Loading…</div>}>
          <Interior
            editor={{
              delivery,
              scan,
              edit: (draft) => {
                if (game.repository)
                  saveFile(
                    task.file,
                    task.file.edited ? task.file.source : null,
                    draft === task.file.source ? null : draft,
                  );
                setRepairError("");
                setGame((g) => ({ ...g, draft }));
              },
              apply: game?.repository ? applyEdit : restore,
              busy: loading,
              error: repairError,
            }}
            game={inRun ? game : null}
            solve={solve}
            pause={pause}
            file={inside}
            initialFloor={
              game?.repository && task.floor === -1
                ? -1
                : (actorFloor ??
                  (target?.file === inside ? (target.floor ?? 0) : 0))
            }
            leave={() => {
              if (!inRun && target?.file === inside) navigate(null);
              setInside(null);
            }}
          />
        </React.Suspense>
      )}
      {mode === "drive" && !selected && (
        <div className={"dashboard card" + (target ? " routing" : "")}>
          <canvas
            className="miniMap"
            width="240"
            height="240"
            aria-label="Road map"
          />
          <div className="meter">0 km/h</div>
          <button
            title="Reset car (R)"
            onClick={() => view.current?.resetCar()}
          >
            <RotateCcw />
            Reset
          </button>
        </div>
      )}
      {(mode === "drive" || mode === "walk") && !selected && !inside && (
        <button
          hidden={!!target && mode === "drive"}
          className="visit card"
          onClick={() => view.current?.enter()}
        >
          <DoorOpen />
          Enter <b className="visitName" /> <kbd>E</kbd>
        </button>
      )}
      {(mode === "drive" || mode === "walk") && !selected && (
        <div className="walking card">
          <span>
            {mode === "drive"
              ? "W/S accelerate & reverse · A/D steer · Space brakes"
              : "Drag to look · WASD to move · Click a building"}
          </span>
          <div>
            {[
              ["ArrowLeft", ChevronLeft, "Turn left"],
              ["KeyW", ArrowUp, "Forward"],
              ["KeyS", ArrowDown, "Backward"],
              ["ArrowRight", ChevronRight, "Turn right"],
            ].map(([k, Icon, title]) => (
              <button
                key={k}
                aria-label={title}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  view.current?.move(k, true);
                }}
                onLostPointerCapture={() => view.current?.move(k, false)}
              >
                <Icon />
              </button>
            ))}
          </div>
          {mode === "drive" && !inRun && (
            <button
              title="Park and walk"
              onClick={() => {
                view.current?.park();
                setMode("walk");
              }}
            >
              <SquareParking />
              Park
            </button>
          )}
          {inRun ? (
            <button onClick={pause}>Pause</button>
          ) : (
            <button
              onClick={() => {
                setMode("city");
                toggle(innerWidth > 850);
              }}
            >
              {mode === "drive" ? "Exit drive" : "Exit walk"}
              <X />
            </button>
          )}
        </div>
      )}
      <footer className="card">
        <div>
          <History />
          <b>
            {project.demo
              ? "Sample history"
              : commits.length === 1
                ? "Snapshot"
                : "Git history"}
          </b>
          <span title={rev.label}>{rev.label}</span>
          <time>{rev.date}</time>
        </div>
        {commits.length > 1 && (
          <div>
            <button
              disabled={loading}
              aria-label="Play history"
              onClick={() => {
                if (idx === commits.length - 1) load(project, 0);
                animate(!play);
              }}
            >
              {play ? <Pause /> : <Play fill="currentColor" />}
            </button>
            <div
              className="track"
              style={{ "--progress": (idx / (commits.length - 1)) * 100 + "%" }}
            >
              {commits.map((c, i) => (
                <button
                  key={i}
                  title={c.date + " · " + c.label}
                  disabled={loading}
                  onClick={() => go(i)}
                  className={i === idx ? "now" : i < idx ? "past" : ""}
                >
                  <i />
                </button>
              ))}
            </div>
            <small>
              {idx + 1} / {commits.length}
            </small>
          </div>
        )}
      </footer>
      {hover && !popup && (
        <div
          className="tooltip"
          style={{
            left: Math.min(hover.x + 14, innerWidth - 235),
            top: Math.min(hover.y + 15, innerHeight - 95),
          }}
        >
          {hover.f.path.split("/").pop()}
          <br />
          {hover.role ? (
            hover.role.label
          ) : (
            <>
              {hover.f.lines} lines · {hover.f.functions.length} functions
            </>
          )}
        </div>
      )}
      {selected && (
        <React.Suspense fallback={<div role="status">Loading…</div>}>
          <Inspector
            route={(floor) =>
              beginRoute({
                file: selected,
                floor,
                name:
                  floor === null
                    ? selected.path.split("/").pop()
                    : selected.symbols[floor],
              })
            }
            enter={() => enterBuilding(selected)}
            key={selected.path}
            file={selected}
            files={files}
            follow={follow}
            index={index}
            count={ordered.length}
            metric={metric}
            step={step}
            close={() => choose(null)}
            back={
              trail.length
                ? () => {
                    select(trail.at(-1));
                    setTrail(trail.slice(0, -1));
                  }
                : null
            }
            focus={() => focusDir(byDir(selected))}
            query={query}
          />
        </React.Suspense>
      )}

      {popup && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !loading) open("");
          }}
        >
          <main className="card">
            <div className="title">
              {popup}
              <button disabled={loading} onClick={() => open("")}>
                <X />
              </button>
            </div>
            {loading && <p role="status">{progress || "Analyzing project…"}</p>}
            {popup === "Project tools" ? (
              <React.Suspense fallback={<p>Loading tools…</p>}>
                <ProjectTools
                  files={files}
                  demo={project.demo}
                  inspect={(file) => {
                    open("");
                    choose(file);
                  }}
                  apply={applyBatch}
                  busy={busy}
                  loading={loading}
                />
              </React.Suspense>
            ) : popup === "Import repository" ? (
              <ImportPanel
                loading={loading}
                load={load}
                fail={fail}
                local={local}
              />
            ) : popup === "City guide" ? (
              <>
                <p>
                  In free exploration, click a pedestrian to visit a function or
                  a car to follow an import. Buildings show file names. Trees
                  grow with function count. Warm lamps mark blocks with local
                  imports, blue lamps mark blocks without them. Play starts a
                  three-stop coding game. Choose GPS to search by filename or
                  function. Enable Autopilot in the directions card or press P
                  to follow the route. Steering, braking or using a movement
                  control returns you to manual driving. Follow the cyan route
                  to the yellow marker and press E to enter on the requested
                  floor. Drive with WASD or arrow keys, brake with Space and
                  reset with R. Press E to enter the nearest building, or click
                  a tower while walking or driving. Use the lift or Page Up and
                  Page Down to change functions, E to read the source and Escape
                  to return. Walk lets you explore at street level. Drag to look
                  around and use WASD or the on-screen controls to move. Click a
                  district label to isolate its files. Choose Hotspots for the
                  highest complexity first. Use / to search, Enter to visit, ← →
                  to step through files, and Esc to go back. Click a legend
                  color to filter. Drag to orbit, right-drag to pan and scroll
                  to zoom. Click a building to inspect its source and connected
                  imports.
                </p>
                <p>
                  Each building is a file. Height scales with the square root of
                  line count. Window rows represent functions, capped at 30.
                  Blocks group files by folder.
                </p>
                <p>
                  Complexity starts at 1 and increases for branches, loops and
                  conditions. Green 1–5, amber 6–12, coral 13+.
                </p>
                <p>
                  Use the network button to show import links. Use the route
                  button to replay a recorded trace. The demo uses generated
                  TypeScript and illustrative revisions. Large cities show up to
                  3,000 dependency arcs and simplify roads from 350 files
                  onward.
                </p>
                <button className="wide" onClick={() => open("Runtime trace")}>
                  <Route />
                  Load runtime trace
                </button>
              </>
            ) : (
              <>
                <p>
                  Import a JSON array of recorded file-to-file calls. Use paths
                  relative to the repository and milliseconds from the start.
                  Vehicles replay in a loop.
                </p>
                <code>
                  {JSON.stringify([
                    { from: files[1]?.path, to: files[0]?.path, ms: 0 },
                  ])}
                </code>
                <input
                  hidden
                  type="file"
                  accept=".json"
                  ref={traceInput}
                  onChange={readTrace}
                />
                <button
                  className="wide"
                  onClick={() => traceInput.current.click()}
                >
                  <Upload />
                  Choose trace JSON
                </button>
              </>
            )}
          </main>
        </div>
      )}
      {(loading || error) && (
        <button className="toast" onClick={() => fail("")}>
          {loading ? "Building city…" : error}
        </button>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);

import "./styles/explore.css";
import "./styles/game.css";
