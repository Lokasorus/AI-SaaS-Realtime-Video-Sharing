# Opal AI engineering journal

**Start here.** Clerk signs people in. Opal uses Prisma to look up the signed-in person in its Neon database and find their workspace. Follow one person through that flow in [How Opal works](how-opal-works.md).

Use this journal to look up what changed, why a choice was made, or what a test found.

Baseline recorded on 7 December 2026 (India Standard Time) at commit `900f027` in `next-app`. Opal's metadata describes an AI-powered video-sharing product. The implementation at this commit is a web application foundation with a public home page placeholder, Clerk integration, and shared dark-mode styling. This journal follows that implementation from the scaffold through each verified milestone.

## Development timeline

| Date | Evidence | What changed | Why it matters |
| --- | --- | --- | --- |
| 6 Dec 2026 | `my-app` commit `9bf56ee` and `next-app` commit `98a6ec7` | The workspace contains a stock Create Next App starter and a separate Next.js and shadcn starter. | The starters show two approaches to getting an initial project structure. They are separate Git histories. |
| 7 Dec 2026 | `next-app` commit `900f027` | Replaced the starter landing page with `app/(website)/page.tsx`, set Opal's metadata, registered Clerk, wired `next-themes` into the root layout, and expanded the UI library. Added Prisma to the manifest. | Creates places for public pages, shared providers, and future feature UI. Prisma is a dependency declaration at this checkpoint. |
| 7 Dec 2026, 9:08 PM IST | First watcher snapshot | Git reported an untracked, empty `app/(website)/layout.tsx` in the working tree. | Records the start of a possible shared website layout. Its user-facing behavior and purpose are pending implementation. |

The implementation order within `900f027` is unavailable from its single commit. The following decision notes explain what the code supports and where an alternative would make sense. The developer's rationale can be added when it is known.

## Decisions and alternatives

| Decision visible in the code | Benefit for Opal | Alternative and when it fits |
| --- | --- | --- |
| Organize the landing page under the App Router group `(website)`. | Public pages can share a section layout later while keeping `/` as the public URL. | A flat `app/page.tsx` is simpler if every page shares one shell. Grouped paths must still resolve to distinct URLs. [Next.js route groups](https://nextjs.org/docs/app/api-reference/file-conventions/route-groups) |
| Install Clerk and initialize its request integration in `proxy.ts` and provider in `app/layout.tsx`. | Clerk supplies session infrastructure and React context to the application. Opal can concentrate on video and workspace permissions. | A self-managed identity stack provides more control over identity data and session policy, with ownership of the corresponding setup and operation. Clerk introduces reliance on its service and SDK. Protect private data where the application reads or changes it. [Clerk quickstart](https://clerk.com/docs/nextjs/getting-started/quickstart) · [Clerk proxy reference](https://clerk.com/docs/reference/nextjs/clerk-middleware) |
| Use `next-themes` with a class on the document element and a dark default. | The root layout centralizes theme setup, and the library handles browser theme application and preference storage. The active import is `components/themes/index.tsx`. | A permanently dark CSS theme has fewer moving parts if a theme preference is unnecessary. The sibling provider in `components/theme-provider.tsx` has a keyboard toggle, while the root layout loads the smaller wrapper. [next-themes README](https://github.com/pacocoursey/next-themes/blob/main/next-themes/README.md) |
| Use `next/font/google` for DM Sans. | Next.js serves the generated font assets with the application, avoiding a browser request to Google Fonts for that font. | Bundle a licensed font file with `next/font/local` when build machines need to compile offline. The production build attempt below exposed the download dependency. [Next.js font optimization](https://nextjs.org/docs/app/getting-started/fonts) |
| Keep reusable UI primitives in the repo. | Local components can be themed and adjusted in source. The folder expanded from 1 to 63 files between the starter and Opal commits. | Add components when a feature needs them to reduce code reviewed and maintained upfront. File count measures library breadth. Bundle size depends on what the app actually imports. |

## How the first version loaded the home page

```mermaid
flowchart TD
    Browser["Browser requests /"] --> Next["Next.js App Router"]
    Next --> Proxy["proxy.ts · matching requests initialize Clerk auth"]
    Proxy --> Layout["app/layout.tsx · metadata, Clerk provider, CSS, DM Sans"]
    Layout --> Group["app/(website)/page.tsx · route group keeps URL as /"]
    Layout --> Theme["Client theme provider · class and dark default"]
    Group --> Html["Page renders an empty main element"]
    Theme --> Html
```

1. The browser asks for `/`, the home page. Next.js checks `proxy.ts` to see whether Clerk should look at the request. The home page matches this rule. Many requests for static files skip it.
2. Clerk makes sign-in information available to the app. The home page is public. Pages or data that need protection must check who is allowed to open them. [Clerk quickstart](https://clerk.com/docs/nextjs/getting-started/quickstart) · [Next.js Proxy guide](https://nextjs.org/docs/app/getting-started/proxy)
3. Next.js loads `app/(website)/page.tsx`. The folder name `(website)` groups files in the project and keeps the home page URL as `/`. The root layout wraps the page and supplies shared pieces such as fonts, styles, and Clerk.
4. The first home page displayed an empty `<main>` area. The theme code applied the dark theme in the browser. React then connected the interactive parts to the page HTML, a step called *hydration*.

The operative excerpts are below. The full matcher is in [proxy.ts](../../proxy.ts), and the provider nesting is in [app/layout.tsx](../../app/layout.tsx).

```tsx
// proxy.ts
import { clerkMiddleware } from "@clerk/nextjs/server";

export default clerkMiddleware();
```

```tsx
// app/layout.tsx, inside the document body
<ThemeProvider attribute="class" defaultTheme="dark" disableTransitionOnChange>
  {children}
</ThemeProvider>
```

## Rebuild the current milestone

1. Work from `Projects/opal-webprodigies/next-app`. The adjacent `my-app` is a standalone starter. Install Bun and put Node.js on `PATH`. The installed Next.js package declares Node.js 20.9.0 or newer. The checks below used Bun 1.3.1 on Windows.
2. Install the locked dependencies with `bun install --frozen-lockfile` and create a Clerk development application. In `next-app/.env.local`, set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` using the development credentials. The public key configures the frontend. Keep the secret key on the server and out of source control. [Clerk quickstart](https://clerk.com/docs/nextjs/getting-started/quickstart)
3. To recreate the structure independently, start with a Next.js App Router project using TypeScript and Tailwind. Match dependency versions from [package.json](../../package.json) and [bun.lock](../../bun.lock). Recreate the public page, root layout, proxy, theme provider, global CSS, and local UI components using the files in this journal as references. Start with a single home page and add a shared website layout when multiple pages need one.
4. Run `bun run dev` with Node on `PATH`, open the localhost URL printed by Next.js, and verify that the home page title is Opal and the shell renders. The baseline home page body is an empty `main`.
5. Run `bun run typecheck --incremental false`, `bun run lint`, and `bun run build`. The production build needs access to the DM Sans font download unless the font is supplied locally. Use the evidence table below to identify differences from the initial checks.

## Verification and resume evidence

Checks were run against a working copy based on `900f027` on Windows, with Bun 1.3.1 and installed Next.js 16.4.6. An empty, untracked website layout was present. Use commit-based counts for exact comparisons.

| Check | Result | Scope and reproduction |
| --- | --- | --- |
| Versioned UI library | **1 → 63 files**, 62 added | `git ls-tree -r --name-only 98a6ec7 components/ui` and the same command for `900f027`. This includes UI source brought into the repository. |
| TypeScript | **Passed**, exit 0 | `bun run typecheck --incremental false`. |
| Proxy matcher | **8/8 cases passed** | The installed Next.js matcher helper tested `/`, `/about`, `/api/videos`, `/trpc/example`, and `/__clerk/v1/client` as selected, and `/favicon.ico`, `/hero.png`, and `/_next/static/chunks/demo.js` as excluded. Sign-in, session behavior, and authorization require integration tests. |
| ESLint | **2 errors and 3 warnings**, exit 1 | `bun --bun run lint -f json`. The errors were `react-hooks/set-state-in-effect` in `carousel.tsx` and `use-mobile.ts`. The warnings were unused imports in the home page and root layout. |
| Production build | **Blocked in this environment** | `bun --bun run build` could not spawn the Node.js worker. `bun --bun run build --webpack` got as far as fetching DM Sans and failed with `ECONNREFUSED`. Production rendering, bundle size, and page speed remain unverified. |
| Monitor fixture | **Passed** | A disposable Git repo recorded an edited Markdown file and a new TypeScript file. The environment file, secret-named JSON, and monitoring script were excluded. |

A resume line the repository can support today is “Set up the Next.js foundation for an AI video-sharing app, integrating Clerk and a 63-file reusable UI library.” Use it only if it matches your contribution. If you personally run or author matcher coverage, the eight cases provide a specific testing detail. User impact, time savings, and latency improvements need feature-level measurements.

To repeat a matcher check with the current proxy config, run this from `next-app` in PowerShell. Bun 1.3.1 needs the async context global set before importing the Next.js and Clerk modules in this standalone script.

```powershell
@'
import { AsyncLocalStorage } from "node:async_hooks";
globalThis.AsyncLocalStorage = AsyncLocalStorage;
const { config } = await import("./proxy.ts");
const { unstable_doesMiddlewareMatch } = await import("next/experimental/testing/server");
const cases = [
  ["/", true], ["/about", true], ["/api/videos", true],
  ["/trpc/example", true], ["/__clerk/v1/client", true],
  ["/favicon.ico", false], ["/hero.png", false],
  ["/_next/static/chunks/demo.js", false],
];
for (const [url, expected] of cases) {
  const actual = unstable_doesMiddlewareMatch({ config, url });
  if (actual !== expected) throw new Error(`${url}: got ${actual}, expected ${expected}`);
  console.log(`PASS ${url}`);
}
'@ | bun run -
```

### Benchmark plan as features land

| Feature | Fair comparison | What to record |
| --- | --- | --- |
| Page delivery | Two production builds on the same machine, with matched browser, cache state, and network settings. | JavaScript transferred, Lighthouse lab LCP and CLS, sample count, and separate cold and warm results. |
| Video upload | Identical video fixtures, network settings, region, and retry policy for each candidate transport. | Upload completion rate and p50/p95 completion latency by file size. |
| Background processing | Identical inputs and concurrency, with timestamps at acceptance, worker start, and completion. | Queue delay, end-to-end completion latency, and error/retry rates. |
| AI output | Run the same representative inputs and evaluation rubric across model or prompt variants. | Cost per completed input, p50/p95 turnaround, and rubric score. Record the model version and fixture set. |

Record the commit, date, command or script, machine, workload, sample count, and raw results for each experiment. Compare equivalent workloads before calculating a percentage improvement. For a latency reduction, use `(baseline - new) / baseline * 100`, and report both underlying values.

## Monitoring and future updates

Windows Task Scheduler runs **Opal AI Engineering Journal** every 15 minutes while the project owner is signed in. The task uses the local [journal updater](update-journal.mjs) to append changed paths, commits, affected route patterns, and a TypeScript result to [automated updates](updates.md). The updater skips an unchanged snapshot. Task Scheduler can resume the cadence after sign-in following a reboot. The updater runs locally and requires Git, Bun, and the project's installed TypeScript dependency.

### Website and authentication work in progress, 7 December 2026

The public layout now wraps the page with `LandingPageNavbar`. The navbar shows Opal branding and links Login to `/auth/sign-in`. The Home, Pricing, and Contact links currently all target the home page. The auth layout centers the Clerk sign-in and sign-up components on their respective routes. Their optional catch-all segments allow the matching base paths and nested steps.

```text
GET / → public layout → navbar → Login
GET /auth/sign-in → auth layout → Clerk SignIn
GET /auth/sign-up → auth layout → Clerk SignUp
```

The public and auth layouts give each section its own presentation while keeping the root providers shared. Putting the navbar in the root layout would share it on every screen, including the authentication screens. Clerk's prebuilt forms provide an earlier integration point than custom forms and leave sign-in UI behavior largely to the provider.

The dashboard is a placeholder. The in-progress `onAuthenticateUser` server action reads the Clerk user and starts a lookup by Clerk ID. There is no call to this action from the dashboard in this snapshot. `lib/prisma.ts` attempts to reuse a Prisma client across development reloads. A 7 December typecheck reported two diagnostics: the action references an undefined `db` and the installed client module does not expose the imported `PrismaClient`. Account creation and onboarding remain unverified.

### Prisma client generation and Neon connection

Prisma 7 loads `prisma.config.ts` before every command. Reading `DATABASE_URL_UNPOOLED` through Prisma's required environment helper caused both `generate` and `db push` to fail at config load. Opal now prefers an explicit direct URL and can derive the direct Neon hostname from the existing pooled URL when needed. The application keeps its pooled connection. An explicit direct URL also supports environments where the credentials or target differ. [Prisma config reference](https://www.prisma.io/docs/orm/v7/reference/prisma-config-reference) · [Prisma database connections](https://www.prisma.io/docs/orm/v7/prisma-client/setup-and-configuration/databases-connections)

The schema now keeps connection configuration in the Prisma config, generates the client at the path imported by the app, and declares the video `summary` field on one line. The Clerk lookup uses the schema's existing `clerkid` field. `bunx prisma validate` and `bunx prisma generate` both passed with Prisma 7.10.1. A local check confirmed the CLI URL targets the matching direct Neon hostname. Database schema changes require a separate `db push` run.

### Activity capture

The local [watcher](monitor.mjs) samples Git every 30 seconds. Its log lives in `../.opal-monitor/activity.jsonl` relative to `next-app`. A snapshot records the time in UTC, branch, commit hash, and selected changed source paths with their Git status. File modification times and sizes help detect repeated saves while the status remains unchanged. The watcher stores metadata locally and captures selected repository paths. Edits that appear and disappear between polls can escape capture. Changes in ignored files, developer conversations, design tools, and other repos are outside its coverage.

The watcher was started in the background for this project. It runs while the process is alive and has no automatic restart after a reboot. Start it from `next-app` with `bun docs/opal/monitor.mjs`. Ctrl+C stops a foreground run. The original background launch recorded its PID in `../.opal-monitor/watcher.pid`. Before stopping it by PID, check that the process still belongs to the watcher. Use `bun docs/opal/monitor.mjs --once` for an immediate snapshot and `Get-Content ../.opal-monitor/activity.jsonl -Tail 10` to inspect recent events.

For each milestone, review the Git diff and snapshots, identify the user-visible behavior, record the alternatives and confirmed rationale, and run the smallest check that demonstrates the outcome. Add code excerpts that explain the decision, then update the system diagram and request flow when a new component actually joins them. The watcher preserves change evidence between sessions. Research, interpretation, testing, and journal updates happen during an active review.

## Interview summary at this checkpoint

“Opal is an AI video-sharing project. I started with a Next.js App Router shell and organized its public pages under a route group so the URL structure can stay stable. I initialized Clerk at the request and provider layers and centralized typography and theming in the root layout. The foundation passed type checking and representative proxy-matching checks. The next story to cover will be the first complete user flow, from a browser action through authorization, storage or persistence, and the resulting response.”

Be ready to define **route group**, **root layout**, **Proxy**, **session**, **resource authorization**, **hydration**, and **p95**. For the final walkthrough, add the implemented upload, playback, sharing, and AI processing flows as they land, including the data model, service boundaries, retries, deployment, and benchmark evidence.
