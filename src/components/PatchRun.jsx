import React from "react";
import { Campaign } from "./Repair";
import {
  Heart,
  Pause,
  Braces,
  Check,
  Flag,
  ArrowRight,
  Bug,
  Trophy,
  Play,
  RotateCcw,
  MapPin,
  Terminal,
  ShieldCheck,
} from "lucide-react";

export function RunPanel({
  repository,
  game,
  start,
  quit,
  resume,
  next,
  best,
  count,
  begin,
}) {
  const phase = game.paused ? "pause" : game.phase;
  if (phase === "drive") return null;
  const task = game.tasks?.[game.index];
  const titles = {
    intro: "Patch Run",
    pause: "Run paused",
    won: "City restored",
    lost: "Out of lives",
    cleared: "Patch verified",
  };
  const Icon = {
    intro: Terminal,
    pause: Pause,
    won: Trophy,
    lost: Bug,
    cleared: ShieldCheck,
  }[phase];
  return (
    <div className="runShade shade">
      <section className="runPanel" role="dialog" aria-label={titles[phase]}>
        <header>
          <Icon />
          <span>CODECITY / {phase === "intro" ? "ARCADE" : "PATCH RUN"}</span>
          <b>BEST {best}</b>
        </header>
        {phase === "intro" &&
          (repository || <Campaign count={count} begin={begin} />)}
        <h1 style={phase === "intro" ? { fontSize: 24 } : undefined}>
          {titles[phase]}
        </h1>
        {phase === "intro" ? (
          <>
            <p>
              Visit three stops, read the code and pass all three checks before
              you run out of lives.
            </p>
            <div className="steps">
              <div>
                <MapPin />
                Drive to the yellow pin. Press E to enter.
              </div>
              <div>
                <Braces />
                Use the lift to find the requested function.
              </div>
              <div>
                <Check />
                Inspect the source and choose the correct answer.
              </div>
            </div>
            <p>
              Earn 100 points per check, 25 more for each previous correct
              answer in a row and 25 for driving manually. Each mistake costs
              one life.
            </p>
          </>
        ) : (
          <>
            <div className="resultScore">
              {game.score} <small>PTS</small>
              {["won", "cleared"].includes(phase) && <em>+{game.earned}</em>}
            </div>
            {phase === "pause" ? (
              <p>
                Stop {game.index + 1} of 3 · {task.file.path} · {task.symbol}
              </p>
            ) : (
              <>
                <p>
                  <b>{task.question}</b>
                </p>
                <p>
                  Answer <strong>{task.answer}</strong> {task.explanation}
                </p>
                {phase === "cleared" && (
                  <div className="nextFile">
                    Next stop · {game.tasks[game.index + 1].file.path}
                  </div>
                )}
              </>
            )}
          </>
        )}
        <button
          className="runAction"
          onClick={
            phase === "pause" ? resume : phase === "cleared" ? next : start
          }
        >
          {phase === "pause" ? (
            <>
              <Play />
              Resume
            </>
          ) : phase === "cleared" ? (
            <>
              Next stop
              <ArrowRight />
            </>
          ) : phase === "intro" ? (
            <>
              <Play />
              Start run
            </>
          ) : (
            <>
              <RotateCcw />
              Play again
            </>
          )}
        </button>
        <button className="quitRun" onClick={quit}>
          {phase === "pause" ? "Quit run" : "Free explore"}
        </button>
      </section>
    </div>
  );
}
export function RunHUD({ game, pause }) {
  if (game.repair)
    return (
      <div className="runHud">
        <b>{game.repository ? "BUG HUNT" : "CITY REPAIRS"}</b>
        <span>
          {game.repository
            ? game.tasks[game.index].title
            : "Level " + (game.index + 1) + " / 3"}
        </span>
        <button aria-label="Pause game" onClick={pause}>
          <Pause />
        </button>
      </div>
    );
  return (
    <div className="runHud">
      <b>PATCH RUN</b>
      <span>{game.index + 1} / 3</span>
      <div>
        {[1, 2, 3].map((n) => (
          <Heart
            key={n}
            fill={n <= game.lives ? "#ff755f" : "none"}
            color={n <= game.lives ? "#ff755f" : "#798895"}
          />
        ))}
      </div>
      <strong>{game.score} pts</strong>
      <button aria-label="Pause game" onClick={pause}>
        <Pause />
      </button>
    </div>
  );
}
export function TerminalTask({ game, floor, solve }) {
  const task = game.tasks[game.index];
  const correctFloor = floor === task.floor;
  const [open, show] = React.useState(false);
  return (
    <div className="terminalTask card">
      {correctFloor && open ? (
        <>
          <small>
            CHECK {game.index + 1} / 3 · {game.lives}{" "}
            {game.lives === 1 ? "LIFE" : "LIVES"}
          </small>
          <b>{task.question}</b>
          {task.question.includes("local imports") && (
            <small>
              Resolved links · {task.file.deps.join(", ") || "None"}
            </small>
          )}
          <div>
            {task.choices.map((choice) => (
              <button
                key={choice}
                disabled={game.misses.includes(choice)}
                onClick={() => solve(choice)}
              >
                {choice}
              </button>
            ))}
          </div>
          {game.misses.length > 0 && (
            <span role="alert">Incorrect. Check the source and try again.</span>
          )}
          <button onClick={() => show(false)}>Review code</button>
        </>
      ) : (
        <>
          <small>
            {correctFloor ? "FUNCTION FOUND" : "USE THE LIFT"} · STOP{" "}
            {game.index + 1} / 3
          </small>
          <b>
            {task.symbol} · L{task.line}
          </b>
          {correctFloor ? (
            <button className="runAction" onClick={() => show(true)}>
              Run check <ArrowRight />
            </button>
          ) : (
            <span>Select the matching function above.</span>
          )}
        </>
      )}
    </div>
  );
}
