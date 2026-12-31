import { useEffect } from "react";
import { newRun, missions } from "./missions.mjs";
import { draftKey, readDraft } from "../project/drafts.mjs";
export function useGameRoute({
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
}) {
  const inRun = !!game && game.phase !== "intro";
  const task = game?.tasks?.[game.index];
  const suspended = !!game && (game.paused || game.phase !== "drive");
  useEffect(() => {
    world.current.playing = inRun;
    world.current.freeze = suspended;
    if (suspended) view.current?.park();
  }, [inRun, suspended]);
  function pause() {
    if (game?.phase === "drive") setGame((g) => ({ ...g, paused: !g.paused }));
  }
  function gameRoute(g) {
    const t = g.tasks[g.index];
    setGame(g);
    setInside(null);
    drive(false);
    beginRoute({
      name: t.file.path.split("/").pop(),
      file: t.file,
      floor: null,
    });
  }
  function start() {
    view.current?.resetCar();
    gameRoute(
      newRun(missions(files, project.demo, Math.floor(Math.random() * 10000))),
    );
  }
  function repoMission(index) {
    const task = repoTasks[index];
    if (!task) return;
    gameRoute({
      repair: true,
      repository: true,
      index,
      tasks: repoTasks,
      phase: "drive",
      draft:
        readDraft(
          draftKey(project, rev, task.file.path),
          task.file.original ?? task.file.source,
        )?.draft ?? task.file.source,
    });
  }
  return { task, inRun, suspended, pause, gameRoute, start, repoMission };
}
