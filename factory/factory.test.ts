// Keeps the factory's files consistent with spec/02-factory.md (F1 to F5).
import { afterAll, describe, expect, test } from "bun:test";
import { start } from "./serve";

const repo = new URL("..", import.meta.url).pathname;
const read = (path: string): Promise<string> => Bun.file(repo + path).text();

// The Agents table in the spec.
const AGENTS: Record<string, { model: string; tools: string }> = {
  "spec-writer": { model: "opus", tools: "Read, Grep, Glob, Write" },
  builder: { model: "inherit", tools: "Read, Grep, Glob, Bash, Edit, Write" },
  "review-security": { model: "opus", tools: "Read, Grep, Glob, Bash, Write" },
  "review-ux": { model: "sonnet", tools: "Read, Grep, Glob, Bash, Write" },
  "review-ui": { model: "sonnet", tools: "Read, Grep, Glob, Bash, Write" },
  "review-code": { model: "sonnet", tools: "Read, Grep, Glob, Bash, Write" },
  approver: { model: "inherit", tools: "Read, Grep, Glob, Bash, Write" },
};
const STAGES = ["queued", "spec", "build", "review", "approver", "merged", "pr-open", "needs-human"];
const COMMANDS = ["/factory <feature>", "/factory next [n]", "/factory approve <job-id>", "/factory rework <job-id> <note>"];

function frontmatter(text: string): Record<string, string> {
  const block = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? "";
  return Object.fromEntries(
    block.split("\n").map((line) => {
      const at = line.indexOf(":");
      return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
    }),
  );
}

function declarations(css: string): Map<string, string> {
  return new Map([...css.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]));
}

describe("F1 agent files", () => {
  for (const [name, expected] of Object.entries(AGENTS)) {
    test(`${name} matches the Agents table`, async () => {
      const meta = frontmatter(await read(`.claude/agents/${name}.md`));
      expect(meta.name).toBe(name);
      expect(meta.model).toBe(expected.model);
      expect(meta.tools).toBe(expected.tools);
      expect(meta.description?.length).toBeGreaterThan(0);
    });
  }
});

describe("F2 SKILL.md", () => {
  test("only a person can start it", async () => {
    const meta = frontmatter(await read(".claude/skills/factory/SKILL.md"));
    expect(meta.name).toBe("factory");
    expect(meta["disable-model-invocation"]).toBe("true");
  });

  test("names every agent, stage and command", async () => {
    const skill = await read(".claude/skills/factory/SKILL.md");
    for (const word of [...Object.keys(AGENTS), ...COMMANDS]) expect(skill).toContain(word);
    for (const stage of STAGES) expect(skill).toContain(`\`${stage}\``);
  });

  test("argument-hint takes next [n]", async () => {
    expect(frontmatter(await read(".claude/skills/factory/SKILL.md"))["argument-hint"]).toContain("next [n]");
  });

  test("runs up to 3 jobs, ships one at a time and tracks progress", async () => {
    const skill = await read(".claude/skills/factory/SKILL.md");
    expect(skill).not.toContain("run one job at a time");
    expect(skill).toContain("at most 3");
    expect(skill).toContain("`history`");
    expect(skill).toContain("`title`");
    expect(skill).toMatch(/Shipping runs for one job at a time\./);
  });

  test("holds the spec's loop diagram unchanged", async () => {
    const diagram = /## The loop\n[\s\S]*?(```text\n[\s\S]*?```)/.exec(await read("spec/02-factory.md"))?.[1];
    expect(diagram).toBeDefined();
    expect(await read(".claude/skills/factory/SKILL.md")).toContain(diagram ?? "missing");
  });
});

describe("F7 spec 02", async () => {
  const spec = await read("spec/02-factory.md");

  test("no longer rules out running jobs side by side", () => {
    const out = /^Out: .*$/m.exec(spec)?.[0] ?? "";
    expect(out.length).toBeGreaterThan(0);
    expect(out).not.toContain("running two jobs at once");
  });

  test("its board table has title, history and queued", () => {
    const table = /### `factory\/board.json`[\s\S]*?\n\| Field \| Values \|\n([\s\S]*?)\n\n/.exec(spec)?.[1] ?? "";
    const rows = new Map(table.split("\n").map((line) => [/^\| `(\w+)`/.exec(line)?.[1] ?? "", line]));
    expect(rows.has("title")).toBe(true);
    expect(rows.has("history")).toBe(true);
    expect(rows.get("stage")).toContain("`queued`");
  });
});

describe("F3 ignored files", () => {
  const ignored = (path: string): boolean =>
    Bun.spawnSync(["git", "check-ignore", "-q", "--no-index", path], { cwd: repo }).exitCode === 0;

  test.each(["factory/board.json", "factory/jobs/x/spec.md", ".worktrees/x"])("%s is ignored", (path) => {
    expect(ignored(path)).toBe(true);
  });

  test.each([
    "factory/dashboard.html",
    "factory/serve.ts",
    "factory/backlog.md",
    "factory/factory.test.ts",
    ".claude/skills/factory/SKILL.md",
    ...Object.keys(AGENTS).map((name) => `.claude/agents/${name}.md`),
  ])("%s is tracked", (path) => {
    expect(ignored(path)).toBe(false);
  });
});

describe("F4 dashboard.html", async () => {
  const html = await read("factory/dashboard.html");

  test("loads nothing from another host", () => {
    expect(html).not.toMatch(/(src|href)\s*=\s*["']?(https?:)?\/\//i);
    expect(html).not.toMatch(/@import|url\(/i);
    expect(html).not.toMatch(/fetch\(\s*["'`]https?:/i);
  });

  test("never uses innerHTML", () => {
    expect(html).not.toContain("innerHTML");
    expect(html).not.toContain("outerHTML");
    expect(html).not.toContain("insertAdjacentHTML");
  });

  test("every color in :root matches design.md", async () => {
    const root = /:root\s*{([^}]*)}/.exec(html)?.[1] ?? "";
    const design = declarations(await read("design.md"));
    const colors = [...declarations(root)].filter(([, value]) => /#|rgb|var\(--color-/.test(value));
    expect(colors.length).toBeGreaterThan(10);
    for (const [name, value] of colors) expect(`${name}: ${design.get(name)}`).toBe(`${name}: ${value}`);
  });

  test("has no hex color outside :root", () => {
    const style = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? "";
    expect(style.length).toBeGreaterThan(0);
    expect(style.replace(/:root\s*{[^}]*}/, "")).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  test("knows every stage, in its STAGES list and its stage filter", () => {
    expect(JSON.parse(/const STAGES = (\[[^\]]*\]);/.exec(html)?.[1] ?? "[]")).toEqual(STAGES);
    const select = /<select id="stage">([\s\S]*?)<\/select>/.exec(html)?.[1] ?? "";
    expect([...select.matchAll(/<option>([^<]+)<\/option>/g)].map((m) => m[1])).toEqual(STAGES);
  });
});

type Job = { id: string; stage: string; round: number; title: string | null; history: { stage: string; at: string }[] };
type Pure = {
  formatDuration: (ms: number) => string;
  steps: (job: unknown) => Record<string, string>;
  queuePosition: (job: unknown, all: unknown[]) => number | null;
  stageDurations: (job: unknown, now: number) => Record<string, { ms: number; running: boolean }>;
  clean: (raw: unknown) => Job[];
};

describe("F9 dashboard.html pure functions", async () => {
  const html = await read("factory/dashboard.html");
  const code = /\/\/ pure:start\n([\s\S]*?)\/\/ pure:end/.exec(html)?.[1] ?? "";
  // Runs with no DOM: `document` and `window` are undefined in this scope.
  const pure = new Function(
    "document",
    "window",
    `"use strict";\n${code}\nreturn { formatDuration, steps, queuePosition, stageDurations, clean };`,
  )(undefined, undefined) as Pure;
  const job = (id: string, stage: string, extra = {}) => ({ id, stage, round: 0, reviews: {}, ...extra });

  test("formatDuration", () => {
    expect(pure.formatDuration(45_000)).toBe("45s");
    expect(pure.formatDuration(190_000)).toBe("3m 10s");
    expect(pure.formatDuration(3_900_000)).toBe("1h 5m");
    expect(pure.formatDuration(183_600_000)).toBe("2d 3h");
  });

  test("steps of a queued job all wait, and of a build job as before", () => {
    expect(Object.values(pure.steps(job("004-a", "queued")))).toEqual(["wait", "wait", "wait", "wait", "wait"]);
    const build = pure.steps(job("004-a", "build"));
    expect(build.spec).toBe("done");
    expect(build.build).toBe("now");
    expect(build.review).toBe("wait");
  });

  test("queuePosition", () => {
    const all = [job("006-c", "build"), job("005-b", "queued"), job("004-a", "queued")];
    expect(pure.queuePosition(all[2], all)).toBe(1);
    expect(pure.queuePosition(all[1], all)).toBe(2);
    expect(pure.queuePosition(all[0], all)).toBeNull();
  });

  test("stageDurations", () => {
    const history = [
      { stage: "queued", at: "2026-12-12T10:00:00Z" },
      { stage: "spec", at: "2026-12-12T10:00:30Z" },
      { stage: "build", at: "2026-12-12T10:02:00Z" },
    ];
    const times = pure.stageDurations(job("004-a", "build", { history }), Date.parse("2026-12-12T10:05:00Z"));
    expect(times.spec).toEqual({ ms: 90_000, running: false });
    expect(times.build).toEqual({ ms: 180_000, running: true });
  });

  test("clean", () => {
    const [old, messy] = pure.clean({
      jobs: [
        job("001-old", "merged"),
        job("002-new", "build", {
          title: 42,
          history: [
            { stage: "queued", at: "2026-12-12T10:00:00Z" },
            { stage: "nope", at: "2026-12-12T10:00:10Z" },
            { stage: "spec", at: "not a date" },
            { stage: "build", at: "2026-12-12T10:02:00Z" },
          ],
        }),
      ],
    });
    expect(old?.id).toBe("001-old");
    expect(old?.title).toBeNull();
    expect(old?.history).toEqual([]);
    expect(messy?.title).toBeNull();
    expect(messy?.history.map((e) => e.stage)).toEqual(["queued", "build"]);
    expect(pure.clean({ jobs: [job("003-titled", "queued", { title: "Add a favicon" })] })[0]?.title).toBe("Add a favicon");
  });
});

describe("F5 serve.ts", () => {
  const server = start(0);
  afterAll(() => server.stop(true));
  const get = (path: string): Promise<Response> => fetch(new URL(path, server.url));

  test("binds to this machine only", () => {
    expect(server.hostname).toBe("127.0.0.1");
  });

  test("serves the dashboard without caching", async () => {
    const response = await get("/dashboard.html");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  // Bun resolves ".." before the handler sees the path, so these test where it lands.
  test.each(["/serve.ts", "/factory.test.ts", "/jobs/../serve.ts", "/jobs/../../AGENTS.md", "/"])(
    "%s is a 404",
    async (path) => {
      const response = await get(path);
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("no-store");
    },
  );

  test("serves the backlog as plain text", async () => {
    const response = await get("/backlog.md");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toStartWith("text/plain");
    expect(await response.text()).toContain("# Factory backlog");
  });

  test("serves job markdown as plain text", async () => {
    const jobs = `${repo}factory/jobs`;
    const dir = `${jobs}/999-serve-test`;
    await Bun.write(`${dir}/round-1/review-ux.md`, "VERDICT: PASS\n<script>alert(1)</script>\n");
    try {
      const response = await get("/jobs/999-serve-test/round-1/review-ux.md");
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toStartWith("text/plain");
      expect(await response.text()).toContain("<script>");
    } finally {
      Bun.spawnSync(["rm", "-r", dir]);
      Bun.spawnSync(["rmdir", jobs]); // Only removes it if it is now empty.
    }
  });
});
