import { parse } from "acorn";

export const levels = [
  {
    name: "Street lighting",
    path: "src/utils/math.ts",
    symbol: "lampPower",
    difficulty: "Easy",
    args: ["lamps", "watts"],
    problem:
      "The avenue goes dark when demand is miscalculated. Return the total watts used by identical lamps.",
    hint: "Each lamp draws the same number of watts. What happens with zero lamps?",
    code: "function lampPower(lamps, watts) {\n  return lamps + watts\n}",
    inputs: [
      [3, 40],
      [0, 60],
      [1, 15],
      [12, 0],
      [8, 25],
    ],
    expected: (n, w) => n * w,
  },
  {
    name: "Tram gates",
    path: "src/services/billing.ts",
    symbol: "tramFare",
    difficulty: "Medium",
    args: ["age", "fare"],
    problem:
      "Children under 6 travel free. Riders aged 65 or older pay half price. Everyone else pays full fare.",
    hint: "Check the two birthdays at which the price changes. A half fare can be fractional.",
    code: "function tramFare(age, fare) {\n  if (age <= 6) return 0\n  if (age > 65) return fare * 2\n  return fare\n}",
    inputs: [
      [5, 8],
      [6, 8],
      [64, 6],
      [65, 10],
      [78, 5],
      [0, 4],
      [34, 12],
    ],
    expected: (a, f) => (a < 6 ? 0 : a >= 65 ? f / 2 : f),
  },
  {
    name: "Power grid",
    path: "src/core/engine.ts",
    symbol: "gridSupply",
    difficulty: "Hard",
    args: ["readings", "limit"],
    problem:
      "Sum the positive generator readings. Cap each generator at its individual limit before adding it. Ignore zero and negative readings.",
    hint: "Start with an empty total. Accumulate each contribution with += and use Math.min on each positive reading.",
    code: "function gridSupply(readings, limit) {\n  let total = 1\n  for (const power of readings) {\n    if (power > 0) total = Math.max(power, limit)\n  }\n  return total\n}",
    inputs: [
      [[], 10],
      [[3, 4], 5],
      [[-1, 0, 6], 4],
      [[9, 4, 12], 6],
      [[5, -3, 2], 0],
      [[2, 2, 2], 2],
      [[5, -7, 3, 1], 4],
    ],
    expected: (xs, l) =>
      xs.reduce((s, n) => s + Math.max(0, Math.min(l, n)), 0),
  },
];

// Interpret a bounded arithmetic subset. No eval, host object access or user calls.
const ops = new Map(
  Object.entries({
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "*": (a, b) => a * b,
    "/": (a, b) => a / b,
    "%": (a, b) => a % b,
    ">": (a, b) => a > b,
    "<": (a, b) => a < b,
    ">=": (a, b) => a >= b,
    "<=": (a, b) => a <= b,
    "===": (a, b) => a === b,
    "!==": (a, b) => a !== b,
  }),
);
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
function compile(level, code) {
  check(
    typeof code === "string" && code.length <= 1500,
    "Keep the function under 1,500 characters.",
  );
  const body = parse(code, { ecmaVersion: 2022 }).body;
  const fn = body[0];
  check(
    body.length === 1 &&
      fn?.type === "FunctionDeclaration" &&
      !fn.async &&
      !fn.generator &&
      fn.id.name === level.symbol &&
      fn.params.length === level.args.length &&
      fn.params.every(
        (p, i) => p.type === "Identifier" && p.name === level.args[i],
      ),
    "Keep the original function name and parameters.",
  );
  return (inputs) => {
    let budget = 600;
    const scope = new Map(level.args.map((k, i) => [k, { value: inputs[i] }]));
    function run(n, env = scope) {
      check(--budget > 0, "Too many operations. Simplify the loop.");
      const read = (x) => run(x, env);
      const fail =
        "Unsupported syntax on line " +
        code.slice(0, n.start).split("\n").length;
      switch (n.type) {
        case "Literal":
          if (typeof n.value === "number") return n.value;
          break;
        case "Identifier":
          check(env.has(n.name), "Unknown variable " + n.name);
          return env.get(n.name).value;
        case "BinaryExpression":
          if (ops.has(n.operator))
            return ops.get(n.operator)(read(n.left), read(n.right));
          break;
        case "LogicalExpression":
          if (n.operator === "&&") return read(n.left) && read(n.right);
          if (n.operator === "||") return read(n.left) || read(n.right);
          break;
        case "UnaryExpression":
          if (n.operator === "-") return -read(n.argument);
          if (n.operator === "!") return !read(n.argument);
          break;
        case "ConditionalExpression":
          return read(n.test) ? read(n.consequent) : read(n.alternate);
        case "CallExpression": {
          const c = n.callee;
          if (
            c.type === "MemberExpression" &&
            !c.computed &&
            c.object.name === "Math" &&
            ["min", "max"].includes(c.property.name) &&
            !env.has("Math")
          )
            return Math[c.property.name](...n.arguments.map(read));
          break;
        }
        case "BlockStatement": {
          const local = new Map(env);
          for (const stmt of n.body) {
            const result = run(stmt, local);
            if (result) return result;
          }
          return;
        }
        case "VariableDeclaration":
          for (const d of n.declarations) {
            check(
              n.kind !== "var" &&
                d.id.type === "Identifier" &&
                d.init &&
                !env.has(d.id.name),
              "Use a unique let or const with a starting value.",
            );
            env.set(d.id.name, {
              value: read(d.init),
              mutable: n.kind === "let",
            });
          }
          return;
        case "IfStatement":
          if (read(n.test)) return read(n.consequent);
          if (n.alternate) return read(n.alternate);
          return;
        case "ForOfStatement": {
          const d = n.left.declarations,
            items = read(n.right);
          check(
            Array.isArray(items) &&
              d?.length === 1 &&
              d[0].id.type === "Identifier" &&
              n.left.kind !== "var",
            "Use for (const item of readings).",
          );
          for (const item of items) {
            const result = run(
              n.body,
              new Map(env).set(d[0].id.name, {
                value: item,
                mutable: n.left.kind === "let",
              }),
            );
            if (result) return result;
          }
          return;
        }
        case "ExpressionStatement": {
          const x = n.expression;
          if (x.type !== "AssignmentExpression" || x.left.type !== "Identifier")
            break;
          const entry = env.get(x.left.name);
          check(entry?.mutable, "Assign only to a let variable.");
          if (x.operator === "=") entry.value = read(x.right);
          else if (["+=", "-=", "*=", "/="].includes(x.operator))
            entry.value = ops.get(x.operator[0])(entry.value, read(x.right));
          else throw Error(fail);
          return;
        }
        case "ReturnStatement":
          check(n.argument, "Return a number.");
          return { value: read(n.argument) };
        case "EmptyStatement":
          return;
      }
      throw Error(fail);
    }
    return run(fn.body)?.value;
  };
}
export function testPatch(level, code) {
  try {
    const evaluate = compile(level, code);
    const rows = level.inputs.map((args) => {
      const expected = level.expected(...args),
        actual = evaluate(args);
      return {
        input: JSON.stringify(args).slice(1, -1),
        expected,
        actual: String(actual),
        ok: actual === expected,
      };
    });
    return { rows, passed: rows.every((r) => r.ok) };
  } catch (e) {
    return { rows: [], passed: false, error: e.message };
  }
}
export function savedPatches() {
  const valid = [];
  try {
    const data = JSON.parse(localStorage.getItem("city-repairs-v1"));
    for (const level of levels) {
      const code = data?.[valid.length];
      if (!code || !testPatch(level, code).passed) break;
      valid.push(code);
    }
  } catch {
    /* Storage can be unavailable in private browsing. */
  }
  return valid;
}
