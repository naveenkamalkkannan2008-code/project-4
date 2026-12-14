"""Small, dependency-free CRUD app backed by SQLite."""
from __future__ import annotations

import json
import os
import re
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
DB_PATH = Path(os.environ.get("TASKS_DB", ROOT / "tasks.db"))
MAX_TITLE = 100
MAX_DESCRIPTION = 1000


def connect_db() -> sqlite3.Connection:
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def initialize_db() -> None:
    with connect_db() as db:
        db.execute("""CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 100),
            description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 1000),
            completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN (0, 1)),
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
            updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
        )""")


def task_dict(row: sqlite3.Row) -> dict:
    value = dict(row)
    value["completed"] = bool(value["completed"])
    return value


def validate_task(payload: object, partial: bool = False) -> tuple[dict | None, dict | None]:
    if not isinstance(payload, dict):
        return None, {"error": "Request body must be a JSON object."}
    result: dict = {}
    if not partial or "title" in payload:
        title = payload.get("title")
        if not isinstance(title, str) or not title.strip():
            return None, {"error": "Title is required and must be a non-empty string."}
        if len(title.strip()) > MAX_TITLE:
            return None, {"error": f"Title must be {MAX_TITLE} characters or fewer."}
        result["title"] = title.strip()
    if not partial or "description" in payload:
        description = payload.get("description", "")
        if not isinstance(description, str):
            return None, {"error": "Description must be a string."}
        if len(description.strip()) > MAX_DESCRIPTION:
            return None, {"error": f"Description must be {MAX_DESCRIPTION} characters or fewer."}
        result["description"] = description.strip()
    if "completed" in payload:
        if not isinstance(payload["completed"], bool):
            return None, {"error": "Completed must be true or false."}
        result["completed"] = int(payload["completed"])
    return result, None


class Handler(BaseHTTPRequestHandler):
    server_version = "TaskTracker/1.0"

    def send_json(self, status: int, data: object) -> None:
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self) -> object:
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length > 16_384:
                raise ValueError("Request body is too large.")
            return json.loads(self.rfile.read(length) or b"{}")
        except (json.JSONDecodeError, UnicodeDecodeError):
            raise ValueError("Request body must contain valid JSON.")

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/tasks":
            with connect_db() as db:
                rows = db.execute("SELECT * FROM tasks ORDER BY created_at DESC, id DESC").fetchall()
            return self.send_json(200, [task_dict(row) for row in rows])
        match = re.fullmatch(r"/api/tasks/(\d+)", parsed.path)
        if match:
            with connect_db() as db:
                row = db.execute("SELECT * FROM tasks WHERE id = ?", (int(match.group(1)),)).fetchone()
            return self.send_json(200, task_dict(row)) if row else self.send_json(404, {"error": "Task not found."})
        if parsed.path in ("/", "/index.html"):
            return self.send_file(STATIC / "index.html", "text/html; charset=utf-8")
        if parsed.path == "/styles.css":
            return self.send_file(STATIC / "styles.css", "text/css; charset=utf-8")
        if parsed.path == "/app.js":
            return self.send_file(STATIC / "app.js", "text/javascript; charset=utf-8")
        self.send_json(404, {"error": "Not found."})

    def send_file(self, path: Path, content_type: str) -> None:
        body = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self) -> None:
        if urlparse(self.path).path != "/api/tasks":
            return self.send_json(404, {"error": "Not found."})
        try:
            payload = self.read_json()
        except ValueError as exc:
            return self.send_json(400, {"error": str(exc)})
        values, error = validate_task(payload)
        if error:
            return self.send_json(400, error)
        with connect_db() as db:
            cursor = db.execute("INSERT INTO tasks (title, description, completed) VALUES (?, ?, ?)",
                                (values["title"], values["description"], values.get("completed", 0)))
            row = db.execute("SELECT * FROM tasks WHERE id = ?", (cursor.lastrowid,)).fetchone()
        self.send_json(201, task_dict(row))

    def do_PUT(self) -> None:
        self.update_task(replace=True)

    def do_PATCH(self) -> None:
        self.update_task(replace=False)

    def update_task(self, replace: bool) -> None:
        match = re.fullmatch(r"/api/tasks/(\d+)", urlparse(self.path).path)
        if not match:
            return self.send_json(404, {"error": "Not found."})
        try:
            payload = self.read_json()
        except ValueError as exc:
            return self.send_json(400, {"error": str(exc)})
        values, error = validate_task(payload, partial=not replace)
        if error:
            return self.send_json(400, error)
        task_id = int(match.group(1))
        with connect_db() as db:
            existing = db.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
            if not existing:
                return self.send_json(404, {"error": "Task not found."})
            if replace:
                values.setdefault("completed", 0)
            if not values:
                return self.send_json(400, {"error": "Provide at least one field to update."})
            assignments = ", ".join(f"{key} = ?" for key in values)
            db.execute(f"UPDATE tasks SET {assignments}, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?",
                       (*values.values(), task_id))
            row = db.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
        self.send_json(200, task_dict(row))

    def do_DELETE(self) -> None:
        match = re.fullmatch(r"/api/tasks/(\d+)", urlparse(self.path).path)
        if not match:
            return self.send_json(404, {"error": "Not found."})
        with connect_db() as db:
            cursor = db.execute("DELETE FROM tasks WHERE id = ?", (int(match.group(1)),))
        if cursor.rowcount == 0:
            return self.send_json(404, {"error": "Task not found."})
        self.send_response(204)
        self.end_headers()

    def log_message(self, format: str, *args: object) -> None:
        print(f"[{self.log_date_time_string()}] {format % args}")


if __name__ == "__main__":
    initialize_db()
    port = int(os.environ.get("PORT", "8000"))
    print(f"Task Tracker running at http://localhost:{port}")
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
