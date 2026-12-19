# Task Manager API

Express and MongoDB API for the [standalone React client](https://github.com/sanketpatel32/taskmanagerfrontend). Each signed-in user can list, create, update and delete their own tasks.

## Local setup

1. Install Node.js 24 and start a local MongoDB instance.
2. Run `npm ci` and copy [.env.example](.env.example) to `.env`. Set `JWT_SECRET` to a private random value. Keep this file out of Git.
3. Run `npm start` or use `npm run dev` for automatic restarts. The server connects to MongoDB before listening. Check [the health endpoint](http://localhost:5000/api/health). It reports that the process is responding.
4. Set the client’s `VITE_API_BASE` to `http://localhost:5000/api`. Use a disposable account for development.

## HTTP contract

The routes below are relative to `/api`. Send JSON. Include the session token as `Authorization: Bearer <token>` for all task routes.

| Method and route | Request | Successful response |
|---|---|---|
| GET /health | None | 200 with status `ok` |
| POST /auth/signup | Email and password of at least six characters | 201 with user and token |
| POST /auth/signin | Email and password | 200 with user and token |
| GET /tasks | Optional `order=asc` or `order=desc` | 200 with a list sorted by due date, undated tasks last |
| POST /tasks | Nonblank title and optional task fields | 201 with the created task |
| PUT /tasks/:id | Fields to change | 200 with the updated task |
| DELETE /tasks/:id | None | 200 with `ok` set to true |

The editable fields are `title`, `description`, `dueDate`, `priority` (low, medium, high) and `status` (todo, doing, done). An unknown or inaccessible task returns 404 for a valid ID. A malformed ID returns 400.

## Tests

Run `npm test`. Tests run serially, use simulated database operations and do not load `.env`. They exercise Express routing, password hashing, session verification, owner filters, sort instructions and validation.

To check the account routes against an isolated test database, set **both** `RUN_MONGO_TESTS=1` and `MONGODB_URI_TEST` in the shell running Jest. Each test uses a random email address and deletes only that fixture. Task queries remain simulated. Never point tests at a shared or production database.

Older revisions called `dropDatabase()` after tests. Use this revision for testing. Review allowed origins, rate limits and database access before public hosting.
