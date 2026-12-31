import { useEffect, useState } from "react";
import { draftKey, saveDraft } from "./drafts.mjs";
export function useDrafts(project, rev) {
  const [dirty, setDirty] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  function saveFile(file, applied, draft) {
    const ok = saveDraft(
      draftKey(project, rev, file.path),
      file.original ?? file.source,
      applied,
      draft,
    );
    if (!ok) setSaveFailed(true);
    setDirty(true);
  }
  useEffect(() => {
    if (!dirty) return;
    function warn(e) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return { dirty, setDirty, saveFailed, setSaveFailed, saveFile };
}
