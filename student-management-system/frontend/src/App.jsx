import { useEffect, useState } from "react";

const API = "http://localhost:5000/api/tasks";

function App() {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadTasks() {
    try {
      const response = await fetch(API);
      if (!response.ok) throw new Error("Tasks-ஐ பெற முடியவில்லை.");
      setTasks(await response.json());
      setError("");
    } catch {
      setError("Backend server ஓடுகிறதா என்று சரிபார்க்கவும்.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!title.trim()) {
      setError("Task பெயரை உள்ளிடுங்கள்.");
      return;
    }

    const existingTask = tasks.find((task) => task.id === editingId);
    const taskData = {
      title: title.trim(),
      description: description.trim(),
      completed: existingTask ? Boolean(existingTask.completed) : false,
    };

    try {
      const response = await fetch(
        editingId ? `${API}/${editingId}` : API,
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(taskData),
        }
      );

      if (!response.ok) throw new Error("Task-ஐ சேமிக்க முடியவில்லை.");

      setTitle("");
      setDescription("");
      setEditingId(null);
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEditing(task) {
    setEditingId(task.id);
    setTitle(task.title);
    setDescription(task.description || "");
    setError("");
  }

  async function toggleTask(task) {
    try {
      const response = await fetch(`${API}/${task.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: task.title,
          description: task.description || "",
          completed: !Boolean(task.completed),
        }),
      });

      if (!response.ok) throw new Error("Task-ஐ மாற்ற முடியவில்லை.");
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteTask(id) {
    if (!window.confirm("இந்த task-ஐ நீக்க வேண்டுமா?")) return;

    try {
      const response = await fetch(`${API}/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Task-ஐ நீக்க முடியவில்லை.");
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; font-family: Arial, sans-serif; background: #f3f5fb; color: #18213b; }
        #root { width: 100%; max-width: none; margin: 0; padding: 0; }
        .page { min-height: 100vh; padding: 48px 20px; }
        .container { max-width: 760px; margin: 0 auto; }
        .header { margin-bottom: 28px; }
        .header h1 { margin: 0 0 8px; font-size: 34px; }
        .header p { margin: 0; color: #667085; }
        .panel { background: white; border: 1px solid #e3e7f0; border-radius: 16px; padding: 24px; margin-bottom: 22px; box-shadow: 0 8px 24px #18213b0a; }
        label { display: block; font-weight: 600; margin: 0 0 8px; }
        input, textarea { width: 100%; padding: 12px; border: 1px solid #ccd3e0; border-radius: 9px; font: inherit; margin-bottom: 16px; }
        textarea { min-height: 90px; resize: vertical; }
        button { border: 0; border-radius: 9px; padding: 11px 16px; font: inherit; font-weight: 600; cursor: pointer; }
        .primary { background: #4844ed; color: white; }
        .secondary { background: #eef0f6; color: #29334d; margin-left: 8px; }
        .error { color: #b42318; background: #fff1f0; padding: 12px; border-radius: 8px; margin-bottom: 16px; }
        .task { display: flex; align-items: flex-start; gap: 12px; padding: 17px 0; border-bottom: 1px solid #edf0f5; }
        .task:last-child { border-bottom: 0; padding-bottom: 0; }
        .task input { width: 18px; height: 18px; margin: 3px 0 0; }
        .task-content { flex: 1; min-width: 0; }
        .task-title { font-weight: 700; overflow-wrap: anywhere; }
        .done { text-decoration: line-through; color: #8991a3; }
        .task-description { color: #667085; margin-top: 5px; white-space: pre-wrap; overflow-wrap: anywhere; }
        .actions { display: flex; gap: 8px; }
        .actions button { padding: 8px 10px; background: #eef0f6; color: #29334d; }
        .actions .delete { color: #b42318; }
        .empty { color: #667085; text-align: center; padding: 22px 0; }
        @media (max-width: 560px) {
          .page { padding: 28px 14px; }
          .panel { padding: 18px; }
          .task { flex-wrap: wrap; }
          .actions { width: 100%; padding-left: 30px; }
          .header h1 { font-size: 28px; }
        }
      `}</style>

      <main className="page">
        <div className="container">
          <header className="header">
            <h1>My Tasks</h1>
            <p>உங்கள் வேலைகளைச் சேர்த்து, ஒழுங்குபடுத்துங்கள்.</p>
          </header>

          <section className="panel">
            <h2>{editingId ? "Task-ஐ திருத்துங்கள்" : "புதிய Task சேர்க்கவும்"}</h2>

            {error && <div className="error">{error}</div>}

            <form onSubmit={handleSubmit}>
              <label htmlFor="title">Task பெயர்</label>
              <input
                id="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={100}
                placeholder="உதாரணம்: Assignment முடிக்க"
                required
              />

              <label htmlFor="description">விவரம் (விருப்பம்)</label>
              <textarea
                id="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={1000}
                placeholder="Task பற்றிய சிறிய விவரம்"
              />

              <button className="primary" type="submit">
                {editingId ? "மாற்றத்தைச் சேமி" : "Task சேர்க்கவும்"}
              </button>

              {editingId && (
                <button
                  className="secondary"
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setTitle("");
                    setDescription("");
                  }}
                >
                  ரத்து
                </button>
              )}
            </form>
          </section>

          <section className="panel">
            <h2>Task பட்டியல் ({tasks.length})</h2>

            {loading ? (
              <p className="empty">ஏற்றுகிறது...</p>
            ) : tasks.length === 0 ? (
              <p className="empty">இன்னும் task எதுவும் இல்லை. மேலே ஒன்றைச் சேர்க்கவும்.</p>
            ) : (
              tasks.map((task) => (
                <div className="task" key={task.id}>
                  <input
                    type="checkbox"
                    checked={Boolean(task.completed)}
                    onChange={() => toggleTask(task)}
                    aria-label="Task முடிந்தது"
                  />

                  <div className="task-content">
                    <div className={`task-title ${task.completed ? "done" : ""}`}>
                      {task.title}
                    </div>
                    {task.description && (
                      <div className="task-description">{task.description}</div>
                    )}
                  </div>

                  <div className="actions">
                    <button type="button" onClick={() => startEditing(task)}>
                      திருத்து
                    </button>
                    <button
                      className="delete"
                      type="button"
                      onClick={() => deleteTask(task.id)}
                    >
                      நீக்கு
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      </main>
    </>
  );
}

export default App;