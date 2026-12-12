import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import fixture from "../../api/tests/fixtures/profile.json";
import { getProfile } from "../src/lib/api";

let respond: (request: Request) => Response;
const api = Bun.serve({ port: 0, fetch: (request) => respond(request) });

beforeEach(() => {
  process.env.API_URL = api.url.href;
});
afterAll(() => {
  delete process.env.API_URL;
  return api.stop(true);
});

describe("getProfile", () => {
  test("W1 parses the API fixture without losing a field", async () => {
    respond = () => Response.json(fixture);
    expect<unknown>(await getProfile("avaradharaju")).toEqual({
      state: "ok",
      profile: fixture,
    });
  });

  test("C3 accepts a null avatar_url", async () => {
    const profile = { ...structuredClone(fixture), avatar_url: null };
    respond = () => Response.json(profile);
    expect<unknown>(await getProfile("avaradharaju")).toEqual({
      state: "ok",
      profile,
    });
  });

  test("encodes the username into one path segment", async () => {
    let path = "";
    respond = (request) => {
      path = new URL(request.url).pathname;
      return Response.json({}, { status: 404 });
    };
    await getProfile("a/b?c");
    expect(path).toBe("/api/profiles/a%2Fb%3Fc");
  });

  test("W2 maps 404 to not_found", async () => {
    respond = () =>
      Response.json({ error: "profile_not_found" }, { status: 404 });
    expect(await getProfile("nobody")).toEqual({ state: "not_found" });
  });

  const withUrl = (url: string) => {
    const copy = structuredClone(fixture);
    copy.groups[0]!.links[0]!.url = url;
    return copy;
  };

  test.each<[string, () => Response]>([
    ["500", () => new Response("boom", { status: 500 })],
    ["503", () => new Response("boom", { status: 503 })],
    ["malformed JSON", () => new Response("{")],
    ["the wrong shape", () => Response.json({ username: "x" })],
    ["a script URL", () => Response.json(withUrl("javascript:alert(1)"))],
    [
      "an http avatar_url",
      () =>
        Response.json({
          ...fixture,
          avatar_url: "http://github.com/avaradharaju.png",
        }),
    ],
  ])("W2 maps %s to unavailable", async (_name, handler) => {
    respond = handler;
    expect((await getProfile("avaradharaju")).state).toBe("unavailable");
  });

  test("W2 maps a network failure to unavailable", async () => {
    const closed = Bun.serve({ port: 0, fetch: () => new Response() });
    process.env.API_URL = closed.url.href;
    await closed.stop(true);
    expect((await getProfile("avaradharaju")).state).toBe("unavailable");
  });
});
