const list = document.querySelector('#task-list');
const form = document.querySelector('#task-form');
const dialog = document.querySelector('#edit-dialog');
let tasks = [];
let activeFilter = 'all';

async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
function showError(message = '') {
  const banner = document.querySelector('#error-banner');
  banner.textContent = message;
  banner.hidden = !message;
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function render() {
  const done = tasks.filter(task => task.completed).length;
  document.querySelector('#task-total').textContent = tasks.length;
  document.querySelector('#progress-count').textContent = `${done} / ${tasks.length}`;
  const percent = tasks.length ? Math.round(done / tasks.length * 100) : 0;
  document.querySelector('#progress-bar').style.width = `${percent}%`;
  document.querySelector('#progress-message').textContent = tasks.length ? (percent === 100 ? 'Everything is checked off. Nice work!' : `${percent}% complete — keep going at your own pace.`) : 'Add a task to get started.';
  const visible = tasks.filter(task => activeFilter === 'all' || (activeFilter === 'active' ? !task.completed : task.completed));
  if (!visible.length) {
    const message = tasks.length ? 'Nothing in this view.' : 'A clear list is a good place to start.';
    const title = tasks.length ? 'All caught up here' : 'Your list is open';
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">${tasks.length ? '✓' : '＋'}</div><h3>${title}</h3><p>${message}</p></div>`;
    return;
  }
  list.innerHTML = visible.map(task => `<article class="task-card ${task.completed ? 'completed' : ''}">
    <input class="task-check" type="checkbox" aria-label="Mark ${escapeHTML(task.title)} as ${task.completed ? 'to do' : 'done'}" data-toggle="${task.id}" ${task.completed ? 'checked' : ''}>
    <div class="task-content"><p class="task-title">${escapeHTML(task.title)}</p>${task.description ? `<p class="task-description">${escapeHTML(task.description)}</p>` : ''}<div class="task-meta">Added ${new Date(task.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</div></div>
    <div class="task-actions"><button class="icon-button" data-edit="${task.id}" aria-label="Edit ${escapeHTML(task.title)}" title="Edit">✎</button><button class="icon-button delete-button" data-delete="${task.id}" aria-label="Delete ${escapeHTML(task.title)}" title="Delete">×</button></div>
  </article>`).join('');
}
async function loadTasks() {
  try { tasks = await api('/api/tasks'); showError(); render(); }
  catch (error) { showError(`Could not load tasks. ${error.message}`); }
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]'); button.disabled = true;
  try {
    const data = await api('/api/tasks', { method: 'POST', body: JSON.stringify({ title: document.querySelector('#title').value, description: document.querySelector('#description').value }) });
    tasks.unshift(data); form.reset(); showError(); render(); document.querySelector('#title').focus();
  } catch (error) { showError(error.message); }
  finally { button.disabled = false; }
});
document.querySelector('.filters').addEventListener('click', event => {
  const button = event.target.closest('[data-filter]'); if (!button) return;
  activeFilter = button.dataset.filter;
  document.querySelectorAll('.filter').forEach(item => item.classList.toggle('active', item === button)); render();
});
list.addEventListener('change', async event => {
  const checkbox = event.target.closest('[data-toggle]'); if (!checkbox) return;
  try { const updated = await api(`/api/tasks/${checkbox.dataset.toggle}`, { method: 'PATCH', body: JSON.stringify({ completed: checkbox.checked }) }); tasks = tasks.map(task => task.id === updated.id ? updated : task); showError(); render(); }
  catch (error) { checkbox.checked = !checkbox.checked; showError(error.message); }
});
list.addEventListener('click', async event => {
  const edit = event.target.closest('[data-edit]');
  if (edit) {
    const task = tasks.find(item => item.id === Number(edit.dataset.edit));
    document.querySelector('#edit-id').value = task.id; document.querySelector('#edit-title').value = task.title; document.querySelector('#edit-description').value = task.description; dialog.showModal();
    return;
  }
  const remove = event.target.closest('[data-delete]');
  if (remove) {
    try { await api(`/api/tasks/${remove.dataset.delete}`, { method: 'DELETE' }); tasks = tasks.filter(task => task.id !== Number(remove.dataset.delete)); showError(); render(); }
    catch (error) { showError(error.message); }
  }
});
document.querySelector('#edit-form').addEventListener('submit', async event => {
  event.preventDefault();
  const id = Number(document.querySelector('#edit-id').value);
  try { const updated = await api(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ title: document.querySelector('#edit-title').value, description: document.querySelector('#edit-description').value }) }); tasks = tasks.map(task => task.id === id ? updated : task); dialog.close(); showError(); render(); }
  catch (error) { showError(error.message); }
});
document.querySelector('#close-dialog').addEventListener('click', () => dialog.close());
document.querySelector('#cancel-edit').addEventListener('click', () => dialog.close());
loadTasks();
