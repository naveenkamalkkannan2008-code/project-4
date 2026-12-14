const express = require("express");
const cors = require("cors");
const Database = require("better-sqlite3");
const { z } = require("zod");

const app = express();
const db = new Database("tasks.db");

app.use(cors());
app.use(express.json());

db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 100),
    description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 1000),
    completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )
`);

const taskSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().max(1000).optional().default(""),
  completed: z.boolean().optional().default(false),
});

app.get("/", (req, res) => {
  res.send("Task Management API is running!");
});

app.get("/api/tasks", (req, res) => {
  res.json(db.prepare("SELECT * FROM tasks ORDER BY id DESC").all());
});

app.post("/api/tasks", (req, res) => {
  const result = taskSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: "Title is required (max 100 characters); description max is 1000." });
  }

  const { title, description, completed } = result.data;
  const info = db.prepare(
    "INSERT INTO tasks (title, description, completed) VALUES (?, ?, ?)"
  ).run(title, description, completed ? 1 : 0);

  res.status(201).json(db.prepare("SELECT * FROM tasks WHERE id = ?").get(info.lastInsertRowid));
});

app.put("/api/tasks/:id", (req, res) => {
  const result = taskSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: "Please check the task fields and try again." });
  }

  const { title, description, completed } = result.data;
  const info = db.prepare(
    "UPDATE tasks SET title = ?, description = ?, completed = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
  ).run(title, description, completed ? 1 : 0, req.params.id);

  if (info.changes === 0) return res.status(404).json({ error: "Task not found." });
  res.json(db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id));
});

app.delete("/api/tasks/:id", (req, res) => {
  const info = db.prepare("DELETE FROM tasks WHERE id = ?").run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: "Task not found." });
  res.status(204).end();
});

const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

