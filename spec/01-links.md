# Spec 01: Links page

One public page at `/avaradharaju` that shows Aravindh's social links, a featured project and his experience, in three groups.

Status: approved on 2026-12-12. Copy taken from Aravindh's LinkedIn profile and URLs checked on 2026-12-12.

## Scope

In: the public page, the links below, and the API route that serves them.

Out: sign-in, editing links, a database, click analytics, prices, an uploaded avatar, other users' profiles.

## Content

This section is the source for the copy. Groups and links appear in this order.

### Header

- Name: `Aravindh Varadharaju`
- Bio: `Senior Staff Data Engineer at BILL. I build scalable, governed, AI-ready data platforms.`
- Location: `San Jose, California`

- Avatar: `https://github.com/avaradharaju.png`, the public avatar of the GitHub link below.

The header shows the avatar photo as a circle with a soft shadow. When `avatar_url` is `null`, it shows the default avatar instead: a monogram of the name's initials, `AV`.

### Group 1: Find me online (`icons`)

| id | Title | URL |
| --- | --- | --- |
| `linkedin` | LinkedIn | https://www.linkedin.com/in/aravindhvaradharaju |
| `x` | X | https://x.com/avaradharaju |
| `github` | GitHub | https://github.com/avaradharaju |
| `instagram` | Instagram | https://www.instagram.com/aravindh03 |

### Group 2: Featured (`featured`)

| id | Title | URL |
| --- | --- | --- |
| `mindful-coach` | Mindful Coach | https://ai-engineering-challenge-kohl.vercel.app |

Description: `My first LLM-powered app: an AI wellness coach with four personas, built with Next.js, FastAPI and GPT-5.`

### Group 3: Experience (`cards`)

| id | Title | URL |
| --- | --- | --- |
| `bill` | Senior Staff Data Engineer at BILL | https://www.bill.com |
| `shutterfly` | Senior Data Operations Engineer at Shutterfly | https://www.shutterfly.com |
| `indiana-university` | MS in Computer Science, Indiana University | https://luddy.iu.edu |

Descriptions:

- `bill`: `Since 2022. Run the federated Starburst platform on Amazon EKS, enterprise Databricks and the AWS behind the data lake.`
- `shutterfly`: `2015 to 2021. Kept data pipelines and platforms running for six and a half years.`
- `indiana-university`: `2013 to 2015. Research on digital preservation at the Data to Insight Center.`

## Behavior

### API

`GET /api/profiles/{username}` returns the profile. The content lives in one Rust module until a later spec adds editing.

```json
{
  "username": "avaradharaju",
  "name": "Aravindh Varadharaju",
  "bio": "...",
  "location": "San Jose, California",
  "avatar_url": "https://github.com/avaradharaju.png",
  "groups": [
    {
      "id": "featured",
      "title": "Featured",
      "layout": "featured",
      "links": [
        {
          "id": "mindful-coach",
          "title": "Mindful Coach",
          "description": "...",
          "url": "https://ai-engineering-challenge-kohl.vercel.app"
        }
      ]
    }
  ]
}
```

- Group ids are `social`, `featured` and `experience`. `layout` is `icons`, `featured` or `cards`.
- `avatar_url` is an `https` URL or `null`.
- `description` is `null` on social links.
- An unknown username returns 404 with `{"error": "profile_not_found"}`.

### Web

- `/[username]` renders on request from the API, with client JavaScript only for Copy link in the share modal.
- A `null` description renders no element.
- Links open in the same tab with `rel="noopener noreferrer nofollow ugc"`.
- `icons` links show the brand icon for `linkedin`, `x`, `github` and `instagram`, with the title as the accessible name. Any other id shows its title as text.
- An unknown username shows a "Profile not found" page with status 404.
- If the API is down, the page says "This page is unavailable. Try again shortly." with status 503 and no internal detail.
- A group with no links is not rendered.
- The page title is `Aravindh Varadharaju | Links` and the meta description is the bio.

### Share

- A `Share` pill above the avatar opens a native popover modal with a QR code, the profile URL with a Copy link button, and share links for X, LinkedIn, WhatsApp and Email.
- The profile URL is the request origin plus the API's `username`. Only allowed hosts in `web/astro.config.mjs` may set the origin.
- The modal opens and closes without JavaScript. Copy link is the page's only script.
- Job `002-social-share-modal` holds the full behavior.

## Design

All values are tokens from `design.md`. The background is violet at the top and fades to white toward the bottom of the page, so the header sits on violet and the cards on the lighter part. The layout follows a creator link-in-bio page: a centered header with an avatar and a row of social icons, then stacked cards.

```text
              ( photo )         round photo with a soft shadow, on violet
        Aravindh Varadharaju
   Senior Staff Data Engineer ...
        San Jose, California
      (in)  (X)  (gh)  (ig)     round icon buttons

  (FEATURED)                    navy label; background fading to white
  +--------------------------------+
  | Mindful Coach               -> |  white
  | My first LLM-powered app...    |
  +--------------------------------+

  (EXPERIENCE)
  (  Senior Staff Data Engineer... )  navy pill
  (  Since 2022. Run the ...       )
  (two more)
```

| Element | Surface | Text | Type | Shape |
| --- | --- | --- | --- | --- |
| Page | violet fading to white | white | `--text-body-lg` | one centered column, 560px max |
| Avatar photo | violet | | | circle, 96px, `object-fit: cover`, `--shadow-soft` |
| Avatar monogram (no photo) | mint | navy | `--text-display-lg` | circle, 96px |
| Name (`h1`) | violet | white | `--text-display-xl` | |
| Bio | violet | white | `--text-body-lg` | |
| Location | violet | white | `--text-body-sm` | |
| Social icon | translucent white | white | 24px icon | circle, 48px |
| Group title (`h2`) | navy | white | `--text-label`, uppercase | pill, `--space-1` by `--space-3` padding |
| Featured card | white | navy title, slate description | `--text-display-lg` title | `--radius-xl`, `--space-6` padding, `--shadow-soft` |
| Experience card | navy | white | `--text-heading-sm` title, `--text-body-sm` description | `--radius-xl`, `--space-4` by `--space-6` padding, centered text |

- Spacing: `--space-3` between icons, `--space-3` between cards, `--space-10` between groups, `--space-4` page gutter on mobile.
- The whole card is one link. Its title wraps and is never cut off.
- Each group is a `section` labelled by its `h2`, with its links in a `ul`.
- Hover: `translateY(-2px)` with `--shadow-crisp`; the featured card turns lavender, experience cards and icons turn mint with navy text. Press: `scale(0.985)`.
- Focus: 2px outline, 3px offset. Mint on the social icons, which sit on violet; navy on the cards, which sit on the lighter part of the fade.
- Under `prefers-reduced-motion`, color changes stay and movement stops.

## Testing criteria

### API (`cargo test`, through the router)

- [ ] A1. `GET /api/profiles/avaradharaju` returns 200 and JSON matching a checked-in fixture.
- [ ] A2. The groups are `social`, `featured`, `experience`, in that order, with 4, 1 and 3 links.
- [ ] A3. Every link id and URL is unique, and every URL parses as `https`.
- [ ] A4. Every featured and experience link has a description. No social link has one.
- [ ] A5. An unknown username returns 404 with `profile_not_found`.

### Web (`bun test`)

- [ ] W1. The typed API module parses the same fixture as A1, so a shape change fails on one side.
- [ ] W2. It maps 404, 5xx, network failure and malformed JSON to the right error state.
- [ ] W3. Social icons have the link title as their accessible name.
- [ ] W4. The rendered page has 8 profile links in order, each with the right `href` and `rel`.
- [ ] W5. Unknown username gives 404 and API down gives 503, each with its message.

### Browser (run by hand before done)

- [ ] B1. At 320, 768 and 1280px there is no horizontal scroll or clipped text.
- [ ] B2. Tab reaches all 8 links in visual order with a visible focus ring, and Enter opens each one.
- [ ] B3. An accessibility scan reports no WCAG AA violations.
- [ ] B4. With JavaScript disabled, every link shows and works.
- [ ] B5. With reduced motion on, nothing moves on hover or press.
- [ ] B6. Each of the 8 links opens the intended page.

### Done

- [ ] `make check` passes with no warnings and runs the API and web tests.
- [ ] All browser checks pass against the running app.
