import { expect, test } from "bun:test";
import { Glob } from "bun";

const root = new URL("../..", import.meta.url).pathname;
const read = (path: string) => Bun.file(root + path).text();

test("tokens.css holds every CSS token in design.md", async () => {
  const tokens = await read("web/src/styles/tokens.css");
  const declared = [
    ...(await read("design.md")).matchAll(/^\s+(--[\w-]+: .+?;)/gm),
  ].map((match) => match[1] ?? "");
  expect(declared.length).toBeGreaterThan(30);
  expect(declared.filter((token) => !tokens.includes(token))).toEqual([]);
});

test("components use tokens, never raw values", async () => {
  const files = [...new Glob("**/*.astro").scanSync(`${root}web/src`)];
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const source = await read(`web/src/${file}`);
    const styles = source.match(/<style[\s\S]*?<\/style>/g)?.join("") ?? "";
    const raw = styles.match(/#[\da-f]{3,8}\b|\b[\d.]+(px|r?em|m?s)\b|rgba?\(/gi);
    expect({ file, raw }).toEqual({ file, raw: null });
  }
});

test("C7 the avatar photo is a token-styled circle with a soft shadow", async () => {
  const source = await read("web/src/pages/[username].astro");
  const style = (selector: string) =>
    source.match(new RegExp(`\\n  ${selector} \\{([^}]*)\\}`))?.[1] ?? "";
  expect(style("\\.avatar")).toContain("border-radius: var(--radius-pill);");
  expect(style("\\.avatar")).toContain("width: var(--avatar-size);");
  expect(style("img\\.avatar")).toContain("object-fit: cover;");
  expect(style("img\\.avatar")).toContain("box-shadow: var(--shadow-soft);");
});
