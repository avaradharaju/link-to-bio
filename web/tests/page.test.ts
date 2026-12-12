import { afterAll, beforeAll, expect, test } from "bun:test";
import fixture from "../../api/tests/fixtures/profile.json";

// Builds the site and runs the real server against a stub API.
const webDir = new URL("..", import.meta.url).pathname;
let respond: () => Response;
const api = Bun.serve({ port: 0, fetch: () => respond() });
let server: Bun.Subprocess | undefined;
let origin = "";

async function freePort(): Promise<number> {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() });
  const { port } = probe;
  await probe.stop(true);
  if (port === undefined) throw new Error("no free port");
  return port;
}

beforeAll(async () => {
  const build = Bun.spawnSync(["bun", "run", "build"], { cwd: webDir });
  if (!build.success) throw new Error(build.stderr.toString());

  const port = await freePort();
  origin = `http://127.0.0.1:${port}`;
  respond = () => Response.json(fixture);
  server = Bun.spawn(["bun", "run", "start"], {
    cwd: webDir,
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: String(port),
      API_URL: api.url.href,
    },
    stdout: "ignore",
    stderr: "ignore",
  });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await fetch(origin).catch(() => null)) return;
    await Bun.sleep(50);
  }
  throw new Error("web server did not start");
}, 60_000);

afterAll(async () => {
  server?.kill();
  await server?.exited;
  await api.stop(true);
});

async function load(handler: () => Response) {
  respond = handler;
  const response = await fetch(`${origin}/avaradharaju`);
  return { status: response.status, html: await response.text() };
}

async function select(html: string, selector: string) {
  const found: { attrs: Record<string, string>; text: string }[] = [];
  await new HTMLRewriter()
    .on(selector, {
      element(element) {
        found.push({ attrs: Object.fromEntries(element.attributes), text: "" });
      },
      text(chunk) {
        const last = found.at(-1);
        if (last) last.text += chunk.text;
      },
    })
    .transform(new Response(html))
    .text();
  return found;
}

test("W4 renders the 8 links in order with href and rel", async () => {
  const { status, html } = await load(() => Response.json(fixture));
  expect(status).toBe(200);

  const links = await select(html, "main a");
  const expected = fixture.groups.flatMap<{ url: string }>((group) => group.links);
  expect(expected).toHaveLength(8);
  expect(links.map((link) => link.attrs.href)).toEqual(
    expected.map((link) => link.url),
  );
  for (const { attrs } of links) {
    expect(attrs.rel).toBe("noopener noreferrer nofollow ugc");
    expect(attrs.target).toBeUndefined();
  }
});

test("W3 social icons are named by the link title", async () => {
  const { html } = await load(() => Response.json(fixture));
  const icons = await select(html, ".icons a");
  expect(icons.map((icon) => icon.attrs["aria-label"])).toEqual([
    "LinkedIn",
    "X",
    "GitHub",
    "Instagram",
  ]);
  expect(await select(html, ".icons a svg")).toHaveLength(4);
});

test("an unknown social id falls back to its title as text", async () => {
  const profile = structuredClone(fixture);
  profile.groups[0]!.links[0]!.id = "mastodon";
  profile.groups[0]!.links[0]!.title = "Mastodon";
  const { html } = await load(() => Response.json(profile));
  const [first] = await select(html, ".icons a");
  expect(first?.attrs["aria-label"]).toBeUndefined();
  expect((await select(html, ".icons .title"))[0]?.text).toBe("Mastodon");
});

test("renders the header and descriptions only where they exist", async () => {
  const { html } = await load(() => Response.json(fixture));
  expect((await select(html, "header .avatar"))[0]?.text.trim()).toBe("AV");
  expect((await select(html, "header .location"))[0]?.text).toBe(
    fixture.location,
  );
  expect(await select(html, "main a p")).toHaveLength(4);
});

test("sets the title and meta description and ships no JavaScript", async () => {
  const { html } = await load(() => Response.json(fixture));
  expect((await select(html, "title"))[0]?.text).toBe("Aravindh Varadharaju | Links");
  const [meta] = await select(html, 'meta[name="description"]');
  expect(meta?.attrs.content).toBe(fixture.bio);
  expect(await select(html, "script")).toEqual([]);
});

test("does not render a group with no links", async () => {
  const profile = structuredClone(fixture);
  profile.groups[1]!.links = [];
  const { html } = await load(() => Response.json(profile));
  const headings = await select(html, "h2");
  expect(headings.map((heading) => heading.text)).toEqual([
    "Find me online",
    "Experience",
  ]);
});

test("W5 unknown username is a 404 page", async () => {
  const { status, html } = await load(() =>
    Response.json({ error: "profile_not_found" }, { status: 404 }),
  );
  expect(status).toBe(404);
  expect((await select(html, "h1"))[0]?.text).toBe("Profile not found");
});

test("W5 API failure is a 503 page with no internal detail", async () => {
  const { status, html } = await load(
    () => new Response("secret stack trace", { status: 500 }),
  );
  expect(status).toBe(503);
  expect((await select(html, "h1"))[0]?.text).toBe(
    "This page is unavailable. Try again shortly.",
  );
  expect(html).not.toContain("secret");
  expect(html).not.toContain("API returned");
});
