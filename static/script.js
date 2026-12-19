"use strict";

const $ = (id) => document.getElementById(id);
const PAGES = {
  overview: "Overview", new: "New Meeting", summary: "Meeting Summary", decisions: "Decisions",
  tasks: "Action Items", clarifications: "Clarifications", followups: "Follow-ups"
};
const STORE_KEY = "meetmate.meeting";
const DRAFT_KEY = "meetmate.draft";
const SAMPLE = JSON.parse($("sampleData").textContent);

let meeting = load(STORE_KEY);
let editingId = null;
let syncVersion = 0;

/* ---------- helpers ---------- */
function load(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}
// Every value from the transcript or AI is escaped before it reaches innerHTML.
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toast(message, type = "success") {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  $("toasts").appendChild(el);
  setTimeout(() => el.remove(), type === "error" ? 8000 : 3500);
}
async function api(url, body) {
  let response;
  try {
    response = await fetch(url, body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : undefined);
  } catch {
    throw new Error("Cannot reach the server. Check that python app.py is still running.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || `Request failed (${response.status}).`);
  return data;
}
const list = (items, empty = "None recorded.") => items.length
  ? `<ul class="clean">${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`
  : `<p class="muted">${empty}</p>`;

function stats() {
  const tasks = meeting?.tasks || [];
  const done = tasks.filter((t) => t.status === "completed").length;
  return {
    total: tasks.length, done, pending: tasks.length - done,
    unassigned: tasks.filter((t) => !t.owner).length,
    decisions: meeting?.decisions.confirmed.length || 0,
    clarifications: meeting?.clarifications.length || 0
  };
}

function emptyState(title, text) {
  return `<div class="empty"><svg class="icon"><use href="#i-file"/></svg><h2>${title}</h2>
    <p>${text}</p><a class="btn primary" href="#new">Analyze a meeting</a></div>`;
}

/* ---------- page renderers ---------- */
function statCards() {
  const s = stats();
  return `<div class="grid stats">${[
    [s.total, "Total tasks", "tasks"], [s.done, "Completed tasks", "tasks"],
    [s.pending, "Pending tasks", "tasks"], [s.unassigned, "Unassigned tasks", "tasks"],
    [s.decisions, "Confirmed decisions", "decisions"],
    [s.clarifications, "Clarifications required", "clarifications"]
  ].map(([n, label, page]) =>
    `<a class="card stat" href="#${page}"><b>${n}</b><span>${label}</span></a>`).join("")}</div>`;
}

function renderOverview() {
  if (!meeting) {
    return statCards() + emptyState("No meeting analyzed yet",
      "Paste a transcript or load the sample to turn a meeting into actions.");
  }
  const s = stats();
  const percent = s.total ? Math.round((s.done / s.total) * 100) : 0;
  return statCards() + `
    <div class="card"><h2>Task progress: ${percent}%</h2>
      <p class="muted">${s.done} of ${s.total} tasks completed</p>
      <div class="progress"><div style="width:${percent}%"></div></div></div>
    <div class="card"><h2>Agent pipeline</h2>
      <div class="table-wrap"><table><thead><tr><th>Agent</th><th>Result of the analysis run</th></tr></thead><tbody>
      ${meeting.agent_log.map((a) => `<tr><td><strong>${esc(a.agent)}</strong></td><td>${esc(a.detail)}</td></tr>`).join("")}
      </tbody></table></div></div>`;
}

function renderSummary() {
  return `<div class="card accent"><h2>${esc(meeting.title)}</h2>
      <p class="muted">${esc(meeting.date || "Date not specified")} &middot; ${esc(meeting.source)}</p>
      <p style="margin-top:12px">${esc(meeting.summary)}</p></div>
    <div class="grid">
      <div class="card"><h2>Discussion points</h2>${list(meeting.discussion_points)}</div>
      <div class="card"><h2>Main outcomes</h2>${list(meeting.outcomes)}</div></div>`;
}

function decisionCards(items, confirmed) {
  if (!items.length) return `<p class="muted" style="margin-bottom:20px">None found.</p>`;
  return `<div class="grid">${items.map((d) => `
    <div class="card accent ${confirmed ? "aqua" : ""}">
      <span class="tag ${confirmed ? "aqua" : "outline"}">${confirmed ? "Confirmed" : "Pending"}</span>
      <h3 style="margin-top:10px">${esc(d.text)}</h3>
      ${d.evidence ? `<p class="quote">"${esc(d.evidence)}"</p>` : ""}
      ${d.note ? `<p class="muted">${esc(d.note)}</p>` : ""}
    </div>`).join("")}</div>`;
}

function renderDecisions() {
  return `<h2>Confirmed decisions</h2>${decisionCards(meeting.decisions.confirmed, true)}
    <h2>Pending discussions</h2>${decisionCards(meeting.decisions.pending, false)}`;
}

function renderTasks() {
  if (!meeting.tasks.length) return emptyState("No action items", "No actionable tasks were found in this transcript.");
  return `<div class="card table-wrap"><table>
    <thead><tr><th>Done</th><th>Task</th><th>Owner</th><th>Deadline</th><th>Status</th><th></th></tr></thead><tbody>
    ${meeting.tasks.map((t) => {
      const done = t.status === "completed";
      return `<tr class="${done ? "done" : ""}">
        <td><input type="checkbox" data-toggle="${esc(t.id)}" ${done ? "checked" : ""} aria-label="Mark ${esc(t.title)} completed"></td>
        <td><strong class="task-title">${esc(t.title)}</strong>
          ${t.notes ? `<br><small>Note: ${esc(t.notes)}</small>` : ""}
          ${t.unclear_reason ? `<br><span class="tag outline">Needs clarification</span>` : ""}</td>
        <td>${t.owner ? esc(t.owner) : `<span class="tag pink">Unassigned</span>`}</td>
        <td>${t.deadline ? esc(t.deadline) : `<span class="tag outline">Not specified</span>`}</td>
        <td><span class="tag ${done ? "aqua" : "outline"}">${done ? "Completed" : "Pending"}</span></td>
        <td><button class="btn ghost small" data-edit="${esc(t.id)}">Edit</button></td></tr>`;
    }).join("")}</tbody></table></div>`;
}

function renderClarifications() {
  const open = meeting.clarifications.map((q) => `
    <form class="card accent" data-clarify="${esc(q.id)}">
      <span class="tag pink">Missing ${esc(q.field === "responsibility" ? "detail" : q.field)}</span>
      <h3 style="margin-top:10px">${esc(q.question)}</h3>
      <div class="answer"><input name="answer" maxlength="300" aria-label="Your answer"
        placeholder="${q.field === "owner" ? "Team member's name" : q.field === "deadline" ? "e.g. 24 December" : "Your clarification"}">
      <button class="btn primary">Submit</button></div>
    </form>`).join("");
  const resolved = meeting.resolved_clarifications;
  return (open || `<div class="card accent aqua"><h2>All clear</h2><p>There are no open clarification questions.</p></div>`) +
    (resolved.length ? `<div class="card"><h2>Resolved</h2><ul class="clean">${resolved.map((r) =>
      `<li>${esc(r.question)} <strong>${esc(r.answer)}</strong></li>`).join("")}</ul></div>` : "");
}

function renderFollowups() {
  return `<div class="card accent"><h2>Next steps</h2>
      ${meeting.next_steps.length ? `<ol class="clean">${meeting.next_steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : `<p class="muted">Nothing outstanding.</p>`}</div>
    <div class="grid">
      <div class="card"><h2>Suggested follow-up actions</h2>${list(meeting.follow_ups)}</div>
      <div class="card"><h2>Unresolved issues</h2>${list(meeting.unresolved_issues)}</div></div>
    <div class="card accent aqua"><h2>Follow-up meeting</h2><p>${esc(meeting.next_meeting || "Not specified")}</p></div>`;
}

const RENDERERS = {
  summary: renderSummary, decisions: renderDecisions, tasks: renderTasks,
  clarifications: renderClarifications, followups: renderFollowups
};

function render() {
  const page = location.hash.slice(1) in PAGES ? location.hash.slice(1) : "overview";
  Object.keys(PAGES).forEach((name) => { $(`page-${name}`).hidden = name !== page; });
  document.querySelectorAll("nav a").forEach((a) =>
    a.classList.toggle("active", a.getAttribute("href") === `#${page}`));
  $("pageTitle").textContent = PAGES[page];
  $("meetingLabel").textContent = meeting
    ? `${meeting.title}${meeting.mode === "demo" ? " (demo results)" : ""}` : "No meeting loaded";

  if (page === "overview") $("page-overview").innerHTML = renderOverview();
  else if (RENDERERS[page]) {
    $(`page-${page}`).innerHTML = meeting ? RENDERERS[page]()
      : emptyState("Nothing to show yet", "Analyze a meeting to see results here.");
  }
  const count = stats().clarifications;
  $("clarBadge").hidden = !count;
  $("clarBadge").textContent = count;
  $("downloadBtn").disabled = $("printBtn").disabled = !meeting;
}

/* ---------- server sync ---------- */
function commit() { save(STORE_KEY, meeting); render(); }

// The backend re-checks questions and next steps after every change.
async function sync(answers = []) {
  const version = ++syncVersion;
  const updated = await api("/api/clarify", { meeting, answers });
  if (version !== syncVersion) return false; // a newer change is already on its way
  meeting = updated;
  commit();
  return true;
}

async function syncAfterEdit(message) {
  commit();
  try { await sync(); toast(message); }
  catch (error) { toast(error.message, "error"); }
}

/* ---------- new meeting form ---------- */
function saveDraft() {
  save(DRAFT_KEY, { title: $("title").value, date: $("date").value, transcript: $("transcript").value });
  $("counter").textContent = `${$("transcript").value.length.toLocaleString()} characters`;
}

$("meetingForm").addEventListener("input", saveDraft);

$("sampleBtn").addEventListener("click", () => {
  $("title").value = "CampusConnect Project - Sprint Planning";
  $("date").value = "2026-12-16";
  $("transcript").value = SAMPLE;
  saveDraft();
  toast("Sample transcript loaded.");
});

$("clearBtn").addEventListener("click", () => {
  $("meetingForm").reset();
  saveDraft();
});

$("uploadLabel").addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("file").click(); }
});

$("file").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  if (!file.name.toLowerCase().endsWith(".txt")) return toast("Only .txt files are supported.", "error");
  if (file.size > 500 * 1024) return toast("The file is too large (maximum 500 KB).", "error");
  try {
    const text = await file.text();
    if (!text.trim()) return toast("The file is empty.", "error");
    if (text.includes("\u0000") || text.includes("\uFFFD")) {
      return toast("This is not a readable UTF-8 text file.", "error");
    }
    $("transcript").value = text;
    if (!$("title").value) $("title").value = file.name.replace(/\.txt$/i, "");
    saveDraft();
    toast(`Loaded ${file.name}`);
  } catch {
    toast("The file could not be read.", "error");
  }
});

$("meetingForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const transcript = $("transcript").value.trim();
  if (!transcript) {
    $("transcript").focus();
    return toast("Please enter or upload a meeting transcript.", "error");
  }
  $("analyzeBtn").disabled = true;
  $("loading").hidden = false;
  try {
    const result = await api("/api/analyze", { title: $("title").value, date: $("date").value, transcript });
    syncVersion++;
    meeting = result;
    save(STORE_KEY, meeting);
    location.hash = "summary";
    render();
    toast(meeting.mode === "demo" ? "Demo results loaded (not live AI)." : "Meeting analyzed.");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    $("loading").hidden = true;
    $("analyzeBtn").disabled = false;
  }
});

/* ---------- tasks and clarifications ---------- */
const findTask = (id) => meeting.tasks.find((t) => t.id === id);

$("page-tasks").addEventListener("change", (event) => {
  const id = event.target.dataset.toggle;
  if (!id) return;
  findTask(id).status = event.target.checked ? "completed" : "pending";
  syncAfterEdit("Task status updated.");
});

$("page-tasks").addEventListener("click", (event) => {
  const button = event.target.closest("[data-edit]");
  if (!button) return;
  const task = findTask(button.dataset.edit);
  editingId = task.id;
  $("editTitle").value = task.title;
  $("editOwner").value = task.owner || "";
  $("editDeadline").value = task.deadline || "";
  $("editStatus").value = task.status;
  $("editNotes").value = task.notes || "";
  $("editDialog").showModal();
});

$("cancelEdit").addEventListener("click", () => $("editDialog").close());

$("editForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = $("editTitle").value.trim();
  if (!title) return toast("The task needs a title.", "error");
  const task = findTask(editingId);
  const owner = $("editOwner").value.trim() || null;
  const notes = $("editNotes").value.trim();
  // A human change to the task or its owner settles any ambiguity about it.
  if (title !== task.title || owner !== task.owner || notes !== task.notes) task.unclear_reason = "";
  Object.assign(task, { title, owner, notes, deadline: $("editDeadline").value.trim() || null, status: $("editStatus").value });
  $("editDialog").close();
  syncAfterEdit("Task saved.");
});

$("page-clarifications").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const answer = form.elements.answer.value.trim();
  if (!answer) return toast("Type an answer first.", "error");
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    if (await sync([{ clarification_id: form.dataset.clarify, answer }])) toast("Task updated with your answer.");
  } catch (error) {
    button.disabled = false;
    toast(error.message, "error");
  }
});

/* ---------- export ---------- */
$("downloadBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ ...meeting, statistics: stats() }, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  const slug = meeting.title.replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "") || "meeting";
  link.download = `MeetMate_${slug}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  toast("Report downloaded.");
});

function buildReport() {
  if (!meeting) { $("report").innerHTML = "<p>No meeting has been analyzed yet.</p>"; return; }
  $("report").innerHTML = `<h1>MeetMate Report: ${esc(meeting.title)}</h1>
    <p>${esc(meeting.date || "Date not specified")} | ${meeting.mode === "demo" ? "DEMO MODE: prepared sample results, not live AI analysis" : esc(meeting.source)}</p>
    <h2>Summary</h2><p>${esc(meeting.summary)}</p>
    <h2>Discussion points</h2>${list(meeting.discussion_points)}
    <h2>Outcomes</h2>${list(meeting.outcomes)}
    <h2>Confirmed decisions</h2>${list(meeting.decisions.confirmed.map((d) => d.text))}
    <h2>Pending discussions</h2>${list(meeting.decisions.pending.map((d) => d.text))}
    <h2>Action items</h2><table><thead><tr><th>Task</th><th>Owner</th><th>Deadline</th><th>Status</th></tr></thead><tbody>
    ${meeting.tasks.map((t) => `<tr><td>${esc(t.title)}${t.notes ? `<br>Note: ${esc(t.notes)}` : ""}</td><td>${esc(t.owner || "Unassigned")}</td><td>${esc(t.deadline || "Not specified")}</td><td>${t.status === "completed" ? "Completed" : "Pending"}</td></tr>`).join("")}
    </tbody></table>
    <h2>Open clarifications</h2>${list(meeting.clarifications.map((q) => q.question))}
    <h2>Unresolved issues</h2>${list(meeting.unresolved_issues)}
    <h2>Follow-up actions</h2>${list(meeting.follow_ups)}
    <h2>Next meeting</h2><p>${esc(meeting.next_meeting || "Not specified")}</p>`;
}
window.addEventListener("beforeprint", buildReport);
$("printBtn").addEventListener("click", () => { buildReport(); window.print(); });

/* ---------- navigation and startup ---------- */
$("menuBtn").addEventListener("click", () => $("sidebar").classList.toggle("open"));
document.addEventListener("click", (event) => {
  if (!event.target.closest("#menuBtn") && (!event.target.closest("#sidebar") || event.target.closest("nav a"))) {
    $("sidebar").classList.remove("open");
  }
});
window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });

async function checkHealth() {
  const chip = $("modeChip");
  try {
    const health = await api("/api/health");
    chip.className = `mode ${health.mode}`;
    chip.textContent = health.mode === "demo" ? "DEMO MODE" : `Live: ${health.model}`;
    $("demoBanner").hidden = health.mode !== "demo";
  } catch {
    chip.className = "mode offline";
    chip.textContent = "Server offline";
  }
}

const draft = load(DRAFT_KEY);
if (draft) {
  $("title").value = draft.title || "";
  $("date").value = draft.date || "";
  $("transcript").value = draft.transcript || "";
  $("counter").textContent = `${$("transcript").value.length.toLocaleString()} characters`;
}
// Discard saved data that does not have the expected shape.
if (meeting && !(meeting.tasks && meeting.decisions && meeting.clarifications && meeting.agent_log)) meeting = null;
render();
checkHealth();
