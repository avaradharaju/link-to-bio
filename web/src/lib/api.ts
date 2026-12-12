import { z } from "astro/zod";

const linkSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  url: z.url({ protocol: /^(https?|mailto)$/ }),
});

const groupSchema = z.object({
  id: z.string(),
  title: z.string(),
  layout: z.enum(["icons", "featured", "cards"]),
  links: z.array(linkSchema),
});

const profileSchema = z.object({
  username: z.string(),
  name: z.string(),
  bio: z.string(),
  location: z.string(),
  avatar_url: z.url({ protocol: /^https$/ }).nullable(),
  groups: z.array(groupSchema),
});

export type Link = z.infer<typeof linkSchema>;
export type Group = z.infer<typeof groupSchema>;
export type Profile = z.infer<typeof profileSchema>;

export type ProfileResult =
  | { state: "ok"; profile: Profile }
  | { state: "not_found" }
  | { state: "unavailable"; cause: unknown };

const TIMEOUT_MS = 5000;

export async function getProfile(username: string): Promise<ProfileResult> {
  const base = process.env.API_URL ?? "http://127.0.0.1:8083";
  try {
    const response = await fetch(
      new URL(`/api/profiles/${encodeURIComponent(username)}`, base),
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (response.status === 404) return { state: "not_found" };
    if (!response.ok) throw new Error(`API returned ${response.status}`);
    return { state: "ok", profile: profileSchema.parse(await response.json()) };
  } catch (cause) {
    return { state: "unavailable", cause };
  }
}
