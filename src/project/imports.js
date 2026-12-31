import { examples } from "../missions/missions.mjs";
import { levels } from "../missions/repairs.mjs";
const dirs = [
  "components",
  "services",
  "hooks",
  "pages",
  "core",
  "store",
  "styles",
  "utils",
  "tests",
];
const names = [
  "Button Card Modal Navbar Avatar Badge Input Tabs Menu",
  "auth billing users search mail analytics client orders cache",
  "useAuth useCart useForm useApi useData useUser useTheme useKey useStore",
  "Home Profile Settings Catalog Checkout Login Products Account Orders",
  "router engine parser runtime scheduler config events loader kernel",
  "actions cart state session reducers selectors data mutations context",
  "spacing theme palette fonts shadows layout tokens sizes reset",
  "format date math arrays objects strings validate errors paths",
  "routes login forms api payments views events storage helpers",
];
const paths = dirs.flatMap((d, i) =>
  names[i].split(" ").map((n) => "src/" + d + "/" + n + ".ts"),
);
export function sample(index, patches) {
  const sources = {};
  paths.forEach((p, i) => {
    const rank = (i * 37) % 81;
    if (rank > 20 + index * 6) return;
    let count =
      1 +
      Math.floor((((i * 73) % 101) / 101) ** 2 * (i >= 36 && i < 45 ? 18 : 10));
    if (i === 40 || i === 13 || i === 31) count = 16;
    if (i >= 54 && i < 63) count = 2 + (i % 3);
    if (i >= 72) count = 1 + (i % 5);
    let dep = paths[(i + 80) % 81],
      s = "";
    if (((i + 80) * 37) % 81 <= 20 + index * 6)
      s = "import { step0 as prepare } from '../" + dep.slice(4, -3) + "'\n\n";
    for (let k = 0; k < count; k++) {
      let guard = i % 3 !== 0 || k % 2 === 0;
      s +=
        "export function step" +
        k +
        "(value: number) {\n" +
        (guard ? "  if (value < 0) return 0\n" : "") +
        (i % 4 === 1 ? "  if (!Number.isFinite(value)) return 0\n" : "") +
        "  return " +
        (!k && s && i ? "prepare(value)" : "value") +
        " + " +
        (k + i + 1) +
        "\n}\n\n";
    }
    const sampleTask = examples.find((e) => e.path === p);
    sources[p] = s + (sampleTask?.source || "");
    const n = levels.findIndex((l) => l.path === p);
    if (index === 10 && n >= 0)
      sources[p] += "export " + (patches[n] || levels[n].code);
  });
  return { files: sources };
}
const history = [
  "Initialize project",
  "Add components",
  "Build services",
  "Add user flows",
  "Create store",
  "Connect modules",
  "Add theme",
  "Expand utilities",
  "Add tests",
  "Update routes",
  "Release preview",
].map((label, i) => ({
  label,
  date: "2025-06-" + String(5 + i * 2).padStart(2, "0"),
  id: "demo" + i,
}));
export const demo = {
  name: "orbit / storefront",
  branch: "main",
  history,
  demo: true,
};
export async function api(d) {
  let res;
  try {
    res = await fetch("/api", {
      method: "POST",
      headers: {
        "Content-Type":
          d instanceof File ? "application/zip" : "application/json",
      },
      body: d instanceof File ? d : JSON.stringify(d),
    });
  } catch {
    throw Error("Cannot reach CodeCity. Start the local server and retry.");
  }
  if (!res.ok)
    throw Error(
      "Import failed. Open CodeCity on localhost port 4173 and retry.",
    );
  const data = await res.json();
  if (data.error) throw Error(data.error);
  return data;
}

export async function readFolder(e, load, setProgress) {
  const all = Array.from(e.target.files);
  e.target.value = "";
  let src = {},
    size = 0,
    skipped = 0,
    count = 0;
  for (const f of all) {
    let path = f.webkitRelativePath.split("/").slice(1).join("/");
    if (
      !/\.(?:[cm]?[jt]s|[jt]sx|py|java|go|rs|c|h|cpp|hpp|cc|cxx|cs|php|rb|kts?|swift|html?|css)$/i.test(
        path,
      ) ||
      /(^|\/)(node_modules|dist|vendor|build|target|coverage|\.deps|\.next|\.git|\.venv)\/|\.min\.(js|css)$|\.d\.ts$/.test(
        path,
      )
    )
      continue;
    if (f.size > 150000 || size + f.size > 12000000 || count >= 1000) {
      skipped++;
      continue;
    }
    size += f.size;
    count++;
    if (count % 20 === 0)
      setProgress(
        "Reading file " + count + " of up to " + Math.min(all.length, 1000),
      );
    try {
      src[path] = await f.text();
    } catch {
      skipped++;
    }
  }
  if (all.length)
    await load(
      {
        name: all[0].webkitRelativePath.split("/")[0],
        branch: "local",
        local: src,
        skipped,
        history: [{ label: "Local snapshot", date: "Local" }],
      },
      0,
      true,
    );
}
