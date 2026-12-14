# Taskboard

A small full-stack CRUD task manager. It uses a Python standard-library HTTP server, a JSON REST API, and SQLite for durable storage. No package installation is required.

## Run it

Requires Python 3.10 or newer.

```bash
python server.py
```

Open <http://localhost:8000>. The server creates `tasks.db` next to `server.py` on first launch. Stop and restart the server to confirm the tasks remain. Set `PORT` to change the port or `TASKS_DB` to choose another database file.

## Features

- Create, list, read, update, complete, and delete tasks.
- Filter the list by all, to do, or done.
- Validate and normalize inputs in the API; SQL parameters prevent query injection.
- SQLite schema constraints provide a second validation layer.
- Responsive layout and clear loading/error feedback.

## API

All request and response bodies use JSON.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/tasks` | List tasks |
| `GET` | `/api/tasks/{id}` | Read one task |
| `POST` | `/api/tasks` | Create a task |
| `PUT` | `/api/tasks/{id}` | Replace title, description, and completion state |
| `PATCH` | `/api/tasks/{id}` | Update supplied fields |
| `DELETE` | `/api/tasks/{id}` | Delete a task |

Example create request:

```json
{"title":"Prepare project proposal","description":"Draft the outline","completed":false}
```

`title` is required and limited to 100 characters. `description` is optional and limited to 1,000 characters. `completed` must be a JSON boolean. Invalid input receives HTTP 400; a missing task receives HTTP 404.

## Schema

The database table is defined in [`schema.sql`](schema.sql). Each task has an autoincrementing ID, required title, optional description, completion flag, and creation/update timestamps. SQLite `CHECK` constraints enforce the field limits and valid completion values.
