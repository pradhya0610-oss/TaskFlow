# TaskFlow

A full-stack project and task management application with role-based access, team collaboration, and progress tracking.

**Live application:** [taskflow-r4zj.onrender.com](https://taskflow-r4zj.onrender.com)

## Features

- Admin: manage projects, members, task assignments, and account access.
- Member: access assigned projects, update assigned tasks, and participate in discussions.
- Dashboard: project progress, task status, and overdue work.
- Task workflow: To Do → In Progress → Review → Completed.
- Task search, filtering, sorting, pagination, and comments.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React.js, CSS, Lucide React |
| Backend | Node.js 24, Express.js |
| Database | SQLite (Node.js built-in SQLite) |
| Authentication | JWT, scrypt password hashing, role-based access control |
| API | REST |
| Build and deployment | esbuild, GitHub, Render |

## Getting started

Install Node.js 24 or newer, then run:

```bash
npm ci
npm start
```

Open [http://localhost:3000](http://localhost:3000). For local development, the first account registered becomes Admin; subsequent registrations are Members.

## Deployment and configuration

On Render, set the following environment variables privately:

| Variable | Purpose |
| --- | --- |
| `NODE_VERSION` | 24 |
| `ADMIN_EMAIL` | Administrator's login email |
| `ADMIN_PASSWORD` | Private administrator password (12–128 characters) |
| `ADMIN_NAME` | Display name (optional) |
| `REVIEWER_ADMIN_EMAIL` | Separate reviewer Admin email (optional) |
| `REVIEWER_ADMIN_PASSWORD` | Separate private reviewer password (12–128 characters) |
| `JWT_SECRET` | Private random signing key, at least 32 characters |
| `DB_PATH` | SQLite database path (optional; defaults to `taskflow.sqlite`) |

The server provisions the configured owner Admin and optional reviewer Admin accounts at startup. Reviewer accounts have full access to the private workspace and should not be shared publicly. For public evaluation, choose Admin or Member and click **Use Demo Credentials** on the main login page. Public demo accounts use a separate, shared, in-memory SQLite database seeded with sample users and tasks. Demo sessions are isolated from the private workspace using a signed JWT workspace claim. Demo data is shared only among demo visitors and resets on restart. Select **Admin** or **Member** on the website login form. The server verifies the account password and checks the selected role against the stored role. Public registration creates Members only on hosted deployments. Never commit real credentials or database files.

Render build command: `npm ci && npm run build`  
Start command: `npm start`

The Render free service has an ephemeral filesystem; SQLite data may reset on redeploy or restart. For durable workspace data, use persistent storage on a supported plan. Environment-configured Admin logins are restored automatically at startup.

## Project structure

```text
client/          React UI and styles
server/          Express API, authentication and database
public/          Browser entry point and build output
test/            Integration tests
docs/            API reference
```

## Testing

```bash
npm test
npm run build
```

The tests use isolated in-memory databases. See [API documentation](docs/API.md) for endpoint details.

