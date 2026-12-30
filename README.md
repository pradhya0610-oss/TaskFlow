# TaskFlow

Project and task management for one workspace. React, Express, SQLite and JWT. Runs locally on Node.js 24 with npm. No database server, Python or global build tools required.

![Workspace preview](docs/screenshots/overview.png)

## Quick start

Open the extracted folder containing package.json in VS Code. Run these commands in its terminal with Node.js 24 installed. Internet is needed to install dependencies.

```sh
npm ci
npm start
```

Open http://127.0.0.1:3000 in a modern browser. Keep the terminal open and use Ctrl+C to stop. On subsequent runs use only npm start.

A new database starts empty. The first registration becomes the sole Admin. All later registrations create Members. Register your Admin locally before letting anyone else use the instance. Open People to activate or deactivate members. In Projects, select the pencil to manage membership. Include yourself if you want to assign work to yourself. Use the search box and press Enter to filter by task title.

### Optional demo for reviewers

To reproduce the screenshots, run npm run demo after npm ci and before starting the app for the first time. Only use this on an empty database. The command refuses to overwrite users. Copy the generated random password from the terminal. Start the app with npm start and use admin@example.test or mira@example.test with that password. The other demo members are kabir@example.test and lina@example.test. Demo accounts share a generated password for local evaluation only.

## Configuration and data

The app creates taskflow.sqlite automatically from server/schema.sql. The schema creates missing tables and indexes on startup. Existing tables are not migrated. To start separately, copy .env.example to .env and change DB_PATH to a fresh filename. Use PORT to change the local port. JWT_SECRET is optional. Without it, a new signing key is generated per process and a restart invalidates sessions. To persist sessions, generate a private value with the following command and set it in .env.

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Keep .env and databases out of Git. The build script bundles client/main.jsx and CSS into public. Restart after source edits. Run npm test for an isolated in-memory integration run. The tests never need a demo database.

## Review guide

1. Sign in as Admin. Create a project, choose members, add tasks and inspect the status totals.
2. Open a task as its assignee. Move it through review. Verify the completed count and project percentage. Add a comment.
3. Filter by project, priority and assignee, search by title and reverse due date order. Click Overdue on Overview for unfinished past-due work.
4. Check that an unrelated Member cannot open the project. Try removing a member with assigned tasks. Reassign first.
5. Read [API examples](docs/API.md) and [engineering walkthrough](docs/Review.md). Screenshots include [login](docs/screenshots/login.png), [projects](docs/screenshots/Projects.png), [tasks](docs/screenshots/Tasks.png), [new task](docs/screenshots/new-task.png), [discussion](docs/screenshots/discussion.png), [people](docs/screenshots/People.png) and [mobile](docs/screenshots/mobile.png).

## Limits

Built for local evaluation on a single Node process. The server binds to loopback. No public deployment, email verification, password recovery, live push or rate limiting is included. Reload to see changes from another session. JWTs are in sessionStorage, so a production version should address script injection, token storage, secure transport and login throttling. SQLite operations are synchronous and dashboard membership queries scale with project count. Retry records persist without cleanup. Search uses SQLite's default case folding, mainly ASCII. Task dates are independent of project deadlines. Completed tasks have no reopen action. The UI uses a horizontally scrollable table on narrow screens.
