// Serves the factory dashboard on this machine only. See spec/02-factory.md.
import { join } from "node:path";

const root = import.meta.dir;

// Job ids and file names use only [a-z0-9-], so a path can never hold "..".
const JOB_FILE = /^\/jobs\/\d{3}-[a-z0-9-]{1,40}\/(round-\d+\/)?[a-z0-9-]+\.md$/;

const TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  json: "application/json",
  // Plain text, so a browser never renders a job file as markup.
  md: "text/plain; charset=utf-8",
};

/** The file a request path may read, or null for a 404. */
export function route(path: string): string | null {
  if (["/dashboard.html", "/board.json", "/backlog.md"].includes(path) || JOB_FILE.test(path)) {
    return join(root, path);
  }
  return null;
}

function respond(body: BodyInit | null, status: number, type: string): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function handle(request: Request): Promise<Response> {
  const path = route(new URL(request.url).pathname);
  const file = path === null ? null : Bun.file(path);
  if (request.method !== "GET" || file === null || !(await file.exists())) {
    return respond("Not found", 404, TYPES.md);
  }
  const extension = path?.split(".").pop() ?? "md";
  return respond(file, 200, TYPES[extension] ?? TYPES.md);
}

export function start(port = 8084): ReturnType<typeof Bun.serve> {
  return Bun.serve({ hostname: "127.0.0.1", port, fetch: handle });
}

if (import.meta.main) {
  const server = start();
  console.log(`Factory dashboard: ${server.url.href}dashboard.html`);
}
