import { useEffect } from "react";
import { city } from "./city";
export function useCity({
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
}) {
  useEffect(() => {
    if (!files.length) return;
    try {
      view.current = city(
        ref.current,
        files,
        choose,
        tip,
        traces,
        focusDir,
        world.current,
        enterBuilding,
        pilotChanged,
      );
    } catch (e) {
      fail("3D view unavailable. Enable WebGL 2 in your browser. " + e.message);
      return;
    }
    return () => {
      view.current.destroy();
      view.current = null;
    };
  }, [files, traces]);
  useEffect(() => {
    view.current?.navigate(target);
  }, [target, files, traces]);
  useEffect(
    () =>
      view.current?.update(
        selected,
        links,
        traffic,
        scope,
        mode,
        orbit,
        subset,
      ),
    [files, traces, selected, links, traffic, scope, mode, orbit, subset],
  );
}
