import React, { useRef, useState } from "react";
import {
  BookMarked,
  ArrowRight,
  FolderOpen,
  FileArchive,
  Box,
} from "lucide-react";
import { demo } from "../project/imports";
export function recentNames() {
  try {
    const names = JSON.parse(localStorage.getItem("city-recent"));
    return Array.isArray(names)
      ? names.filter((n) => typeof n === "string").slice(0, 5)
      : [];
  } catch {
    return [];
  }
}
export function remember(name) {
  try {
    localStorage.setItem(
      "city-recent",
      JSON.stringify(
        [name, ...recentNames().filter((n) => n !== name)].slice(0, 5),
      ),
    );
  } catch {
    /* History is optional. */
  }
}
export default function ImportPanel({ loading, load, fail, local }) {
  const folder = useRef(),
    zip = useRef();
  const [recent, setRecent] = useState(recentNames);
  return (
    <>
      <p>Enter a public GitHub repository or choose a local project folder.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          load(
            {
              name: e.target.repo.value
                .trim()
                .replace(/^https?:\/\/github.com\//, "")
                .replace(/\/$/, "")
                .replace(/\.git$/, ""),
              github: true,
            },
            0,
            true,
          );
        }}
      >
        <label>
          <BookMarked />
          <input name="repo" required placeholder="owner/repository" />
        </label>
        <button disabled={loading} className="primary">
          Build city <ArrowRight />
        </button>
      </form>
      {recent.length > 0 && (
        <details>
          <summary>Recent GitHub projects</summary>
          {recent.map((name) => (
            <button
              key={name}
              className="wide"
              disabled={loading}
              onClick={() => load({ name, github: true }, 0, true)}
            >
              {name}
            </button>
          ))}
          <button
            onClick={() => {
              try {
                localStorage.removeItem("city-recent");
              } catch {
                /* unavailable */
              }
              setRecent([]);
            }}
          >
            Clear history
          </button>
        </details>
      )}
      <button
        className="wide"
        disabled={loading}
        onClick={() => folder.current.click()}
      >
        <FolderOpen />
        Choose local folder
      </button>
      <button
        className="wide"
        disabled={loading}
        onClick={() => zip.current.click()}
      >
        <FileArchive />
        Open ZIP archive
      </button>
      <input
        hidden
        type="file"
        accept=".zip"
        ref={zip}
        onChange={(e) => {
          const file = e.target.files[0];
          e.target.value = "";
          if (!file) return;
          if (file.size > 20000000)
            return fail("Choose an archive under 20 MB.");
          load(
            {
              name: file.name,
              zip: file,
              branch: "ZIP",
              history: [{ label: "Archive snapshot", date: "Local" }],
            },
            0,
            true,
          );
        }}
      />
      <input
        hidden
        ref={folder}
        type="file"
        webkitdirectory=""
        multiple
        onChange={local}
      />
      <button
        className="wide"
        disabled={loading}
        onClick={() => load(demo, 10, true)}
      >
        <Box />
        Explore sample city
      </button>
      <p>
        JavaScript, TypeScript, Python, Java, C, C++, C#, Go, Rust, PHP, Ruby,
        Kotlin, Swift, HTML and CSS. Up to 1,000 files, 150 KB each, 12 MB
        total. ZIP limit 20 MB. Local files stay on this computer. GitHub
        history includes up to 12 commits.
      </p>
    </>
  );
}
