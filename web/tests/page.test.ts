import { afterAll, beforeAll, expect, test } from "bun:test";
import { encode } from "uqr";
import fixture from "../../api/tests/fixtures/profile.json";
import { shareLinks } from "../src/lib/share";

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

  const links = await select(html, "main section a");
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

test("C4 renders the avatar photo when avatar_url is set", async () => {
  const { html } = await load(() => Response.json(fixture));
  const images = await select(html, "header img.avatar");
  expect(images).toHaveLength(1);
  expect(images[0]?.attrs.src).toBe(fixture.avatar_url);
  expect(images[0]?.attrs.alt).toBe("Aravindh Varadharaju");
  expect(images[0]?.attrs.width).toBe("96");
  expect(images[0]?.attrs.height).toBe("96");
  expect(await select(html, "header .monogram")).toEqual([]);
  const header = (await select(html, "header")).map((h) => h.text).join("");
  expect(header).not.toMatch(/\bAV\b/);
});

test("C5 falls back to the AV monogram when avatar_url is null", async () => {
  const profile = { ...structuredClone(fixture), avatar_url: null };
  const { html } = await load(() => Response.json(profile));
  expect(await select(html, "header img")).toEqual([]);
  expect((await select(html, "header .monogram"))[0]?.text.trim()).toBe("AV");
});

test("renders the header and descriptions only where they exist", async () => {
  const { html } = await load(() => Response.json(fixture));
  expect((await select(html, "header .location"))[0]?.text).toBe(
    fixture.location,
  );
  expect(await select(html, "main a p")).toHaveLength(4);
});

test("sets the title and meta description and ships one script", async () => {
  const { html } = await load(() => Response.json(fixture));
  expect((await select(html, "title"))[0]?.text).toBe("Aravindh Varadharaju | Links");
  const [meta] = await select(html, 'meta[name="description"]');
  expect(meta?.attrs.content).toBe(fixture.bio);
  expect(await select(html, "script")).toHaveLength(1);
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

const profileUrl = () => `${origin}/avaradharaju`;

test("C2 a Share pill opens a labelled dialog popover", async () => {
  const { html } = await load(() => Response.json(fixture));
  const buttons = (await select(html, "button")).filter(
    (button) => button.text.trim() === "Share",
  );
  expect(buttons).toHaveLength(1);
  expect(buttons[0]?.attrs.popovertarget).toBe("share");
  expect(buttons[0]?.attrs.type).toBe("button");

  const [panel] = await select(html, "#share");
  expect(panel?.attrs.popover).toBeDefined();
  expect(panel?.attrs.role).toBe("dialog");
  const labelId = panel?.attrs["aria-labelledby"] ?? "";
  const [heading] = await select(html, `[id="${labelId}"]`);
  expect(heading?.text.trim()).toBe("Share this page");
});

test("C3 the four share links match shareLinks for the request origin", async () => {
  const { html } = await load(() => Response.json(fixture));
  const links = await select(html, "#share a");
  const expected = shareLinks(profileUrl(), fixture.name);
  expect(links.map((link) => link.text.trim())).toEqual([
    "X",
    "LinkedIn",
    "WhatsApp",
    "Email",
  ]);
  // HTMLRewriter returns attribute values as written, so `&` is still `&amp;`.
  expect(links.map((link) => link.attrs.href?.replaceAll("&amp;", "&"))).toEqual(
    expected.map((link) => link.href),
  );
  for (const { attrs } of links) {
    expect(attrs.rel).toBe("noopener noreferrer");
    expect(attrs.target).toBeUndefined();
  }
});

test("C4 the URL field, Copy link, status region and Close", async () => {
  const { html } = await load(() => Response.json(fixture));
  const [input] = await select(html, "#share input[readonly]");
  expect(input?.attrs.value).toBe(profileUrl());
  const [label] = await select(html, `#share label[for="${input?.attrs.id}"]`);
  expect(label?.text.trim()).toBeTruthy();

  const buttons = await select(html, "#share button");
  expect(buttons.filter((b) => b.text.trim() === "Copy link")).toHaveLength(1);
  expect(await select(html, '#share [role="status"]')).toHaveLength(1);
  const close = buttons.filter((b) => b.attrs.popovertargetaction === "hide");
  expect(close).toHaveLength(1);
  expect(close[0]?.attrs.popovertarget).toBe("share");
  expect(close[0]?.attrs["aria-label"]).toBe("Close");
});

test("C5 the QR code draws one rect per dark module", async () => {
  const { html } = await load(() => Response.json(fixture));
  const [svg] = await select(html, '#share svg[role="img"]');
  expect(svg?.attrs["aria-label"]).toContain(profileUrl());
  const dark = encode(profileUrl(), { border: 0 })
    .data.flat()
    .filter(Boolean).length;
  expect(dark).toBeGreaterThan(0);
  expect(await select(html, '#share svg[role="img"] rect')).toHaveLength(dark);
  // The quiet zone is at least 4 modules on every side.
  const [minX, minY, width] = (svg?.attrs.viewbox ?? "").split(" ").map(Number);
  expect(minX).toBeLessThanOrEqual(-4);
  expect(minY).toBeLessThanOrEqual(-4);
  expect(width).toBeGreaterThanOrEqual(encode(profileUrl()).size - 2 + 8);
});

test.each<[string, () => Response]>([
  ["404", () => Response.json({ error: "profile_not_found" }, { status: 404 })],
  ["503", () => new Response("boom", { status: 500 })],
])("C8 the %s page has no share modal and no script", async (_name, handler) => {
  const { html } = await load(handler);
  expect(await select(html, "#share")).toEqual([]);
  expect(await select(html, "script")).toEqual([]);
});

test("an untrusted Host header does not reach the share URL", async () => {
  respond = () => Response.json(fixture);
  const response = await fetch(`${origin}/avaradharaju`, {
    headers: { Host: "evil.example" },
  });
  const html = await response.text();
  expect(html).not.toContain("evil.example");
  const [input] = await select(html, "#share input[readonly]");
  expect(input?.attrs.value).toMatch(/^http:\/\/localhost:\d+\/avaradharaju$/);
});

const faviconFile = () => Bun.file(`${webDir}public/favicon.svg`).text();

test("favicon C1 is an svg root with the svg namespace and a square viewBox", async () => {
  const svg = await faviconFile();
  const [root] = await select(svg, "svg");
  expect(svg.trimStart().startsWith("<svg")).toBe(true);
  expect(root?.attrs.xmlns).toBe("http://www.w3.org/2000/svg");
  const [, , width, height] = (root?.attrs.viewbox ?? "").split(/\s+/).map(Number);
  expect(width).toBeGreaterThan(0);
  expect(width).toBe(height);
});

test("favicon C2 uses only mint and navy", async () => {
  const colors = (await faviconFile()).match(/#[0-9a-f]{3,8}\b/gi) ?? [];
  expect(new Set(colors.map((color) => color.toUpperCase()))).toEqual(
    new Set(["#30FFB4", "#131F60"]),
  );
});

test("favicon C3 has no script, foreignObject, handlers or external refs", async () => {
  const svg = await faviconFile();
  expect(svg).not.toMatch(/<script/i);
  expect(svg).not.toMatch(/<foreignObject/i);
  expect(svg).not.toMatch(/\son[a-z]+\s*=/i);
  expect(svg).not.toMatch(/href\s*=\s*["']?\s*(https?:|\/\/)/i);
});

test("favicon C4 the server serves the checked-in file as svg", async () => {
  const response = await fetch(`${origin}/favicon.svg`);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type") ?? "").toMatch(/^image\/svg\+xml/);
  expect(await response.text()).toBe(await faviconFile());
});

test.each<[string, number, () => Response]>([
  ["profile", 200, () => Response.json(fixture)],
  ["404", 404, () => Response.json({ error: "profile_not_found" }, { status: 404 })],
  ["503", 503, () => new Response("boom", { status: 500 })],
])("favicon C5 the %s page links the icon once in head", async (_name, code, handler) => {
  const { status, html } = await load(handler);
  expect(status).toBe(code);
  const icons = await select(html, 'head link[rel="icon"]');
  expect(icons).toHaveLength(1);
  expect(icons[0]?.attrs.href).toBe("/favicon.svg");
  expect(icons[0]?.attrs.type).toBe("image/svg+xml");
  expect(await select(html, 'link[rel="icon"]')).toHaveLength(1);
});
