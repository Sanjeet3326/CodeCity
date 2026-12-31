// Session-only recovery. Never write to the imported project.
export function draftKey(project, revision, path) {
  return (
    "codecity-edit-v1:" +
    JSON.stringify([
      project.github ? "github" : project.branch,
      project.name,
      revision.id,
      path,
    ])
  );
}
export function readDraft(key, original) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    return saved?.original === original ? saved : null;
  } catch {
    return null;
  }
}
export function saveDraft(key, original, applied, draft) {
  try {
    if (applied == null && draft == null) sessionStorage.removeItem(key);
    else
      sessionStorage.setItem(key, JSON.stringify({ original, applied, draft }));
    return true;
  } catch {
    return false;
  }
}
export async function recover(files, project, revision, api) {
  const updates = new Map();
  for (const file of files) {
    const saved = readDraft(
      draftKey(project, revision, file.path),
      file.source,
    );
    if (saved?.applied) updates.set(file.path, saved.applied);
  }
  if (!updates.size) return files;
  const data = await api({
    files: Object.fromEntries(updates),
    knownPaths: files.map((f) => f.path),
  });
  const byPath = new Map(data.files.map((f) => [f.path, f]));
  return files.map((file) => {
    const updated = byPath.get(file.path);
    return updated
      ? {
          ...updated,
          original: file.source,
          edited: true,
          service: updated.bugs.length ? "offline" : "online",
        }
      : file;
  });
}
