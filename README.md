# Group Project Contribution Tracker

Starter foundation for the CSC204 project. The frontend and backend are separate JavaScript applications.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- MySQL 8.0 or later

## Install dependencies

Open a terminal at the project root and run:

```powershell
cd frontend
npm install
cd ../backend
npm install
```

## Run the applications

Open two terminals at the project root.

Terminal 1:

```powershell
cd backend
npm run dev
```

Terminal 2:

```powershell
cd frontend
npm run dev
```

Open the frontend URL printed by Vite (normally http://127.0.0.1:5174). Its backend status checks `/api/health`, which Vite proxies to the Express server on port 3000.

## Backend environment

Copy `backend/.env.example` to `backend/.env` and set `DB_PASSWORD` to the password for your MySQL account. Set `JWT_SECRET` and `INITIAL_ADMIN_SETUP_KEY` to separate random strings of at least 32 characters. Keep `.env` private and never put database or GitHub credentials in frontend files.

PowerShell can generate a random value for each secret:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

After saving `backend/.env`, initialize the MySQL database and current schema:

```powershell
cd backend
npm run db:setup
```

The configured MySQL account must be allowed to create the database and tables. The migration is safe to rerun, and new migrations are also applied when the server starts.

## First administrator and authentication

Start the backend and frontend, then open the frontend. Select **First time setup: create the administrator** and enter the matching `INITIAL_ADMIN_SETUP_KEY`. This endpoint only succeeds while the users table is empty. The administrator can then add instructor and student accounts from the account page. Public self-registration is intentionally disabled.

Authentication endpoints:

- `POST /api/auth/setup/administrator`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/auth/users` (administrator only)
- `POST /api/auth/users` (administrator only)

## Contribution scores and alerts

- A student's score is 60% their share of completed tasks and 40% their share of matched GitHub commits.
- Commits are matched to students by email or GitHub username. Add usernames on the Accounts page.
- Write the task number in a commit message, such as `task-12: add login`, to link the commit to that task.
- Students with unfinished tasks get an alert after 7 days without activity (`INACTIVITY_DAYS`). Checks run daily while the server is on, or with **Check now**.
- To send alerts by email, run `npm install` in `backend` and fill in the `SMTP_` values from `.env.example`.
- Run the tests with `npm test` in `backend`.

## Current foundation

- React sign-in and first-administrator setup screens, session restoration, and sign-out.
- Administrator account creation/listing and instructor/student role management.
- Role-aware dashboard, project, task, report, and account views.
- Project memberships, task assignment and progress updates, GitHub commit synchronization, and printable contribution summaries.
- Express authentication with bcrypt password hashes, JWT HttpOnly cookies, input validation, and server-side role checks.
- MySQL database creation and schema migration commands.
- `GET /api/health` reports whether MySQL is reachable.

Configure `backend/.env`, start MySQL, and run `npm run db:setup` before using project or task features.