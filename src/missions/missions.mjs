// The sample tasks are paired with the functions shown in the demo. Imported
// code only supplies text and metadata and is never evaluated.
export const examples = [
  {
    path: "src/tests/routes.ts",
    name: "retryDelay",
    source: `export function retryDelay(attempt: number) {
  const seconds = 2 ** attempt
  return Math.min(seconds, 30)
}`,
    quiz: (seed) => {
      const n = 2 + (seed % 3);
      return [
        "What does retryDelay(" + n + ") return?",
        2 ** n,
        [n, 2 ** (n + 1), 30, 1].filter((x) => x !== 2 ** n),
        "Raise 2 to the power of " + n + ", then cap the result at 30.",
      ];
    },
  },
  {
    path: "src/store/cart.ts",
    name: "cartTotal",
    source: `export function cartTotal(price: number, qty: number) {
  const subtotal = price * qty
  const discount = subtotal >= 50 ? 10 : 0
  return subtotal - discount
}`,
    quiz: (seed) => {
      const price = 17 + (seed % 6);
      return [
        "What does cartTotal(" + price + ", 3) return?",
        price * 3 - 10,
        [price * 3, price * 3 + 10, price * 2],
        "Three items cost " +
          price * 3 +
          ". The subtotal qualifies for a discount of 10.",
      ];
    },
  },
  {
    path: "src/services/mail.ts",
    name: "sendWindow",
    source: `export function sendWindow(queue: number[]) {
  return queue
    .filter(size => size <= 5)
    .map(size => size * 2)
    .reduce((total, size) => total + size, 0)
}`,
    quiz: (seed) => {
      const n = 1 + (seed % 4);
      return [
        "What does sendWindow([" + n + ", 7, 5]) return?",
        (n + 5) * 2,
        [n + 5, (n + 12) * 2, n * 2],
        "Keep " + n + " and 5. Double both values, then add them.",
      ];
    },
  },
];
function choices(answer, others, seed) {
  const list = [...new Set(others.map(String))]
    .filter((v) => v !== String(answer))
    .slice(0, 2);
  list.splice(seed % 3, 0, String(answer));
  return list;
}
export function missions(files, demo, seed) {
  if (!files.length) return [];
  return examples.map((ex, i) => {
    const sample =
      demo &&
      files.find((f) => f.path === ex.path && f.symbols.includes(ex.name));
    const file =
      sample ||
      files[(seed + Math.floor((files.length * i) / 3)) % files.length];
    const floor = sample
      ? file.symbols.indexOf(ex.name)
      : (seed + i) % Math.max(1, file.functions.length);
    const symbol = file.symbols?.[floor] || "Source file";
    const line = file.functions[floor] || 1;
    let quiz;
    if (sample) quiz = ex.quiz(seed);
    else {
      const lines = file.source.split("\n");
      const tokens = [
        ...new Set((lines[line - 1] || "").match(/[A-Za-z_$][\w$]*/g) || []),
      ];
      const options = [
        [
          "How many lines are in this file?",
          file.lines,
          [file.lines + 1, Math.max(0, file.lines - 1)],
          "The final line number gives the file length.",
        ],
        [
          "How many functions did CodeCity detect here?",
          file.functions.length,
          [file.functions.length + 1, file.functions.length + 2],
          "Each detected function has its own floor. A file with no functions has a single source floor.",
        ],
        [
          "How many local imports did CodeCity resolve?",
          file.deps.length,
          [file.deps.length + 1, file.deps.length + 2],
          "Only links to other loaded files count.",
        ],
      ];
      if (tokens.length) {
        const token = tokens[(seed + i) % tokens.length];
        const alternatives = [
          "return",
          "const",
          "class",
          "async",
          "function",
          "public",
          "def",
          "value",
          "import",
          "type",
          "module",
          "export",
          "data",
          "result",
        ].filter((t) => !tokens.includes(t));
        if (alternatives.length >= 2)
          options[i] = [
            "Which token appears on line " + line + "?",
            token,
            alternatives,
            "Line " + line + " contains the token “" + token + "”.",
          ];
      }
      quiz = options[i];
    }
    const [question, answer, others, explanation] = quiz;
    return {
      file,
      floor,
      symbol,
      line,
      question,
      answer: String(answer),
      choices: choices(answer, others, Math.floor(seed / 3 ** i)),
      explanation,
    };
  });
}
export function newRun(tasks) {
  return {
    tasks,
    index: 0,
    lives: 3,
    score: 0,
    streak: 0,
    misses: [],
    phase: "drive",
    assist: false,
    paused: false,
  };
}
export function answerTask(g, choice) {
  const task = g.tasks[g.index];
  if (
    g.phase !== "drive" ||
    g.paused ||
    g.misses.includes(choice) ||
    !task.choices.includes(choice)
  )
    return g;
  if (choice !== task.answer) {
    return {
      ...g,
      misses: [...g.misses, choice],
      streak: 0,
      lives: g.lives - 1,
      phase: g.lives === 1 ? "lost" : "drive",
    };
  }
  const earned = 100 + g.streak * 25 + (g.assist ? 0 : 25);
  return {
    ...g,
    score: g.score + earned,
    earned,
    streak: g.streak + 1,
    phase: g.index === g.tasks.length - 1 ? "won" : "cleared",
  };
}
export function advance(g) {
  if (g.phase !== "cleared") return g;
  return {
    ...g,
    index: g.index + 1,
    misses: [],
    phase: "drive",
    assist: false,
  };
}
