# How Opal works

Opal needs to answer two questions when you sign in. **Who are you?** Clerk answers that. **Which workspace is yours?** Opal looks that up in its database.

| Name | What it does |
| --- | --- |
| Next.js | Runs the website and the code behind it. |
| Clerk | Handles sign-in and tells Opal who is signed in. |
| Prisma | Lets Opal read and write database records from TypeScript. |
| Neon | Runs the PostgreSQL database where Opal stores its data. |

## Follow one sign-in

Imagine Maya signs in for the first time.

1. Clerk signs Maya in and gives her a user ID.
2. When Maya opens `/dashboard`, Next.js runs `onAuthenticateUser()`.
3. That function asks Clerk for Maya's ID. It uses Prisma to look for an Opal user with that ID in Neon.
4. If Opal finds Maya, it fetches her workspaces. If this is her first visit, the code tries to create her Opal account, starter workspace, media settings, and subscription together.
5. The page uses the first workspace ID to send Maya to a URL like `/dashboard/abc123`.

```text
Clerk sign-in → Opal looks up the user in Neon → Opal opens their workspace
```

Clerk and Opal each have their own user ID. In the database, `clerkid` stores Clerk's ID so Opal can find the right person after sign-in. Opal uses its own `User.id` to link that user to records such as workspaces and videos.

Here are the two lines that connect the systems. [User action](../../actions/user.ts)

```ts
const user = await currentUser() // Ask Clerk who signed in.
if (!user) return { status: 403 }

const userExist = await db.user.findUnique({
  where: { clerkid: user.id }, // Look for that Clerk ID in Opal's database.
})
```

The full query also uses `include` to fetch workspaces with the user. That gives the page the workspace ID it needs for the next URL.

## Why Studio showed no tables

I checked the Neon database that Opal pointed to at the time. Prisma found zero tables. Running `generate` had already created the TypeScript code that talks to the database. The step that creates the tables is `db push`. [Prisma CLI reference](https://www.prisma.io/docs/cli/v7/db/push)

| Command | What you get |
| --- | --- |
| `bunx prisma validate` | A check that the database model file is valid. |
| `bunx prisma generate` | TypeScript code such as `db.user.findUnique()`, saved inside the project. |
| `bunx prisma db push` | The tables defined in `prisma/schema.prisma`, created or updated in the selected database. |
| `bunx prisma studio` | A browser view of the tables and records in that database. |

On a fresh development database, run `bunx prisma db push` from `next-app`, then reopen Studio. Seeing tables with zero rows is normal at first. Rows appear when the app saves data.

## Why there are two database URLs

Both URLs can lead to the same Neon database. They give the app and its tools two ways to connect.

- **The app uses `DATABASE_URL`.** This is the pooled URL. A pool lets many requests share a smaller set of database connections. [App database client](../../lib/prisma.ts)
- **Prisma's tools use a direct URL.** Opal uses `DATABASE_URL_UNPOOLED` if you set it. Otherwise, the config builds a direct URL from the Neon pool URL. This lets commands like `db push` connect straight to the database. If you set a direct URL yourself, make sure it points to the intended Neon branch. [Prisma config](../../prisma.config.ts) · [Prisma database connections](https://www.prisma.io/docs/orm/v7/prisma-client/setup-and-configuration/databases-connections)

In development, Opal also reuses its Prisma client when the server code reloads. That avoids creating a new client each time you save a file.

## Why the code is written this way

- **Create the account on the first visit.** Opal does setup when a signed-in user opens a page that needs it. Another option is a Clerk webhook, which is a message Clerk sends to Opal when an account is created. That can set up the Opal user earlier and adds another event for the app to handle and retry.
- **Create related records together.** The user, settings, subscription, and workspace are created in one operation. If one part fails, the whole operation can be undone. The technical term is a *transaction*. Separate database calls would need their own transaction for the same result.
- **Use the workspace ID in the URL.** This gives each workspace its own address. The app still needs to check that the signed-in person is allowed to open that workspace before loading its data.

## Where the last code check stopped

The last TypeScript check found that the create code used `firstName` and `lastName`, while the database model used `firstname` and `lastname`. It also found errors in how the redirect pages read workspaces and how the workspace layout reads the ID from the URL. The flow above explains what the code is trying to do. A full sign-in through to the workspace still needed verification at that checkpoint.

Two cases to keep in mind when reading the redirect code. If the account has no workspaces, there is no first ID to use. If no one is signed in, the action returns `403`, which the redirect pages did not handle at that checkpoint. Two first visits can also try to create the same user at once. The database prevents duplicate Clerk IDs, so one of those requests can fail.

## How to say it in an interview

> Clerk handles sign-in. Opal uses the Clerk user ID to find its own user in PostgreSQL through Prisma. On the first visit, Opal creates the user and their starter workspace together. The workspace ID tells the app which page to open.

