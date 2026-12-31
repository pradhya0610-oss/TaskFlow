import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  FolderPlus,
  ListTodo,
  CheckCheck,
  LayoutDashboard,
  FolderKanban,
  ListChecks,
  Users,
  ShieldCheck,
  LogOut,
  Plus,
  ArrowRight,
  Clock3,
  CircleCheck,
  AlarmClock,
  X,
  ChevronRight,
  CalendarDays,
  Pencil,
  Trash2,
  MessageSquare,
  ArrowUpRight,
} from "lucide-react";
import { api } from "./api";
import "./style.css";
import Scenery from "./Scenery";
const statuses = ["To Do", "In Progress", "Review", "Completed"],
  colors = ["#b0bfce", "#5981e8", "#f5af51", "#0ca788"],
  priorities = ["High", "Medium", "Low"];
const fmt = (d) =>
  new Date(d + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const initials = (name) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
const logo = (
  <h2 className="logo">
    <i>
      <CheckCheck strokeWidth={3} />
    </i>
    TaskFlow
  </h2>
);
function Avatar({ name }) {
  return (
    <span className="avatar" title={name}>
      {initials(name)}
    </span>
  );
}
function Field({ label, name, value, type = "text", ...props }) {
  return (
    <label>
      {label}
      <input required name={name} type={type} defaultValue={value} {...props} />
    </label>
  );
}
function Login() {
  const [signup, set] = useState(false),
    [first, setup] = useState(false),
    [loginRole, setLoginRole] = useState("Member"),
    [error, err] = useState(""),
    [busy, wait] = useState(false),
    [demoCode] = useState(() => new URLSearchParams(location.hash.slice(1)).get("review")),
    [demoReady, setDemoReady] = useState(false);
  const loginForm = useRef(null);
  useEffect(() => {
    // Never send the private URL fragment to analytics or leave it in the address bar.
    if (demoCode) history.replaceState(null, "", location.pathname + location.search);
  }, [demoCode]);
  useEffect(() => {
    api("setup")
      .then((r) => {
        setup(r.first);
        set(r.first);
      })
      .catch((e) => err(e.message));
  }, []);
  async function prefillDemo() {
    wait(true);
    err("");
    try {
      const { email } = await api("auth/demo-preview", "POST", { code: demoCode });
      setLoginRole("Admin");
      loginForm.current.elements.email.value = email;
      loginForm.current.elements.password.value = demoCode;
      setDemoReady(true);
    } catch (e) {
      err(e.message);
    } finally {
      wait(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    wait(true);
    err("");
    try {
      const credentials = Object.fromEntries(new FormData(e.target));
      if (!signup) credentials.role = loginRole;
      sessionStorage.token = (
        await api(
          "auth/" + (signup ? "register" : "login"),
          "POST",
          credentials,
        )
      ).token;
      location.reload();
    } catch (e) {
      err(e.message);
      wait(false);
    }
  }
  return (
    <main className="login">
      <form ref={loginForm} onSubmit={submit}>
        <div className="cover">
          <Scenery />
        </div>
        {logo}
        <h1>{signup ? (first ? "Create Admin account" : "Create Member account") : "Welcome back"}</h1>
        <p>
          {signup
            ? first ? "Set up the first Admin account." : "Join as a workspace member."
            : "Choose how you want to sign in."}
        </p>
        {!signup && (
          <div className="login-roles" role="group" aria-label="Sign in as">
            {[["Admin", ShieldCheck], ["Member", Users]].map(([role, Icon]) => (
              <button
                key={role}
                type="button"
                className={loginRole === role ? "selected" : ""}
                aria-pressed={loginRole === role}
                disabled={busy}
                onClick={() => {
                  if (role !== "Admin" && demoReady && loginForm.current) {
                    loginForm.current.elements.email.value = "";
                    loginForm.current.elements.password.value = "";
                    setDemoReady(false);
                  }
                  setLoginRole(role);
                  err("");
                }}
              >
                <Icon aria-hidden="true" />
                {role}
              </button>
            ))}
          </div>
        )}
        {!signup && demoCode && (
          <div className="review-demo">
            <button type="button" disabled={busy} onClick={prefillDemo}>
              <ShieldCheck aria-hidden="true" />
              Use Demo Credentials
            </button>
            {demoReady && <p role="status">Demo credentials are ready. Sign in as Admin.</p>}
          </div>
        )}
        {signup && <Field label="Full name" name="name" />}
        <Field label="Email address" name="email" type="email" autoComplete="email" />
        <Field
          label="Password"
          name="password"
          type="password"
          minLength={8}
          autoComplete={signup ? "new-password" : "current-password"}
          placeholder={signup ? "At least 8 characters" : "Enter your password"}
        />
        {error && <p className="red" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {signup ? "Create account" : "Sign in as " + loginRole}
          <ArrowRight />
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (demoReady && loginForm.current) {
              loginForm.current.elements.email.value = "";
              loginForm.current.elements.password.value = "";
              setDemoReady(false);
            }
            set(!signup);
            err("");
          }}
        >
          {signup ? "Have an account? Sign in" : "Create an account"}
        </button>
      </form>
    </main>
  );
}
function QuickSearch({ go }) {
  return (
    <form
      className="quick"
      onSubmit={(e) => {
        e.preventDefault();
        go("Tasks", { search: e.currentTarget.term.value.trim() });
        e.currentTarget.reset();
      }}
    >
      <Search />
      <input
        name="term"
        placeholder="Search tasks…"
        aria-label="Search tasks"
        type="search"
        maxLength={150}
      />
      <button type="submit" aria-label="Submit search" title="Search tasks">
        <ArrowRight />
      </button>
    </form>
  );
}
function App() {
  const [dash, load] = useState(),
    [users, setUsers] = useState([]),
    [page, view] = useState("Overview"),
    [filter, query] = useState({}),
    [tasks, list] = useState(),
    [modal, open] = useState(),
    [error, err] = useState(""),
    [notice, toast] = useState(""),
    [busy, wait] = useState(false),
    [failure, fail] = useState("");
  const retry = useRef({});
  const admin = dash?.user.role === "Admin";
  async function refresh() {
    const d = await api("dashboard");
    if (d.user.role === "Admin") setUsers(await api("users"));
    load(d);
  }
  useEffect(() => {
    refresh().catch((e) => fail(e.message));
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => toast(""), 2700);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    if (!dash || !["Overview", "Tasks"].includes(page)) return;
    let active = true;
    list(null);
    fail("");
    const timer = setTimeout(
      () =>
        api(
          "tasks?" +
            new URLSearchParams(page === "Overview" ? { size: 5 } : filter),
        )
          .then((r) => {
            if (active) list(r);
          })
          .catch((e) => {
            if (active) fail(e.message);
          }),
      120,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [page, filter, dash]);
  function show(kind, item = {}) {
    if (!kind && error) refresh().catch((e) => fail(e.message));
    err("");
    open(kind ? { kind, item } : null);
  }
  function go(name, f = {}) {
    view(name);
    query(f);
    show();
    fail("");
    window.scrollTo(0, 0);
  }
  async function detail(id) {
    try {
      show("Details", await api("tasks/" + id));
    } catch (e) {
      if (modal) err(e.message);
      else fail(e.message);
    }
  }
  async function save(path, method, data, stay) {
    if (busy) return;
    wait(true);
    err("");
    try {
      const signature = JSON.stringify([path, method, data]);
      if (retry.current.signature !== signature)
        retry.current = { signature, key: crypto.randomUUID() };
      await api(path, method, data, retry.current.key);
      retry.current = {};
      await refresh();
      if (stay) await detail(stay);
      else show();
      toast("Changes saved");
    } catch (e) {
      err(e.message);
    } finally {
      wait(false);
    }
  }
  if (!dash) return <main>{failure || "Loading workspace…"}</main>;
  const { projects, user, total, completed, pending, overdue, groups, today } =
    dash;
  const nav = {
    Overview: LayoutDashboard,
    Projects: FolderKanban,
    Tasks: ListChecks,
    ...(admin ? { People: Users } : {}),
  };
  const people = Array.from(
    new Map(projects.flatMap((p) => p.members).map((m) => [m.id, m])).values(),
  );
  const item = modal?.item,
    kind = modal?.kind;
  const projectList = <ProjectList {...{ projects, page, go, admin, show }} />;
  const change = (key, value) => query({ ...filter, [key]: value, page: 1 });
  const dropdown = (key, title, items) => (
    <select
      aria-label={title}
      value={filter[key] || ""}
      onChange={(e) => change(key, e.target.value)}
    >
      <option value="">{title}</option>
      {items.map((v) => (
        <option key={v.id || v} value={v.id || v}>
          {v.name || v}
        </option>
      ))}
    </select>
  );
  const table = (
    <TaskTable {...{ tasks, failure, page, query, detail, today }} />
  );
  return (
    <>
      <div className="workspace-nav">
        {logo}
        <nav aria-label="Workspace navigation">
          {Object.entries(nav).map(([title, Icon]) => (
            <button
              key={title}
              className={page === title ? "active" : ""}
              aria-current={page === title ? "page" : undefined}
              onClick={() => go(title)}
            >
              <Icon />
              {title}
            </button>
          ))}
        </nav>
        <div className="account">
          <Avatar name={user.name} />
          <div className="account-name">
            {user.name}
            <small>{user.role}</small>
          </div>
          <button
            aria-label="Sign out"
            title="Sign out"
            onClick={() => {
              sessionStorage.clear();
              location.reload();
            }}
          >
            <LogOut />
          </button>
        </div>
      </div>
      <main className="workspace-main">
        <div className="topline">
          <span>
            Workspace <ChevronRight /> <strong>{page}</strong>
          </span>
          <QuickSearch go={go} />
        </div>
        <header className={page === "Overview" ? "hero" : ""}>
          {page === "Overview" && <Scenery />}
          <div>
            <span className="date">
              <CalendarDays />{" "}
              {new Date(today + "T12:00:00").toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
            <h1>
              {page === "Overview"
                ? "Welcome back, " + user.name.trim().split(/\s+/)[0] + "!"
                : page}
            </h1>
          </div>
          {admin && page !== "People" && (
            <button
              className="primary"
              onClick={() =>
                page === "Projects" || !projects.length
                  ? show("Project")
                  : show("Task", { project_id: filter.project })
              }
            >
              <Plus />
              {page === "Projects" || !projects.length
                ? "New project"
                : "New task"}
            </button>
          )}
        </header>
        {failure && <p className="red">{failure}</p>}
        {page === "Overview" && (
          <>
            <div className="stats">
              {[
                ["Projects", projects.length, FolderKanban],
                ["All tasks", total, ListChecks],
                ["Pending", pending, Clock3],
                ["Completed", completed, CircleCheck],
                ["Overdue", overdue, AlarmClock],
              ].map(([label, value, Icon], i) => (
                <button
                  key={label}
                  onClick={() =>
                    go(
                      i ? "Tasks" : "Projects",
                      i === 4
                        ? { overdue: "1" }
                        : i === 3
                          ? { status: "Completed" }
                          : i === 2
                            ? { pending: "1" }
                            : {},
                    )
                  }
                >
                  <i className={"s" + [1, 0, 2, 3, 4][i]}>
                    <Icon />
                  </i>
                  <span>
                    {label}
                    <strong>{value}</strong>
                  </span>
                </button>
              ))}
            </div>
            <div className="grid">
              <section>
                <h3>
                  Task breakdown <small>{total} total</small>
                </h3>
                <div
                  className="ring"
                  style={{
                    background: total
                      ? "conic-gradient(" +
                        statuses
                          .map(
                            (s, i) =>
                              colors[i] +
                              " 0 " +
                              (100 *
                                groups
                                  .filter(
                                    (g) => statuses.indexOf(g.status) <= i,
                                  )
                                  .reduce((sum, g) => sum + g.count, 0)) /
                                total +
                              "%",
                          )
                          .join(",") +
                        ")"
                      : "#edf0f6",
                  }}
                >
                  <div>
                    <strong>
                      {total ? Math.round((completed * 100) / total) : 0}%
                    </strong>
                    Completed
                  </div>
                </div>
                <div className="legend">
                  {statuses.map((s, i) => (
                    <button key={s} onClick={() => go("Tasks", { status: s })}>
                      <b style={{ background: colors[i] }} />
                      {s}
                      <span>
                        {groups.find((g) => g.status === s)?.count || 0}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
              <section>
                <h3>
                  Project progress
                  <button onClick={() => go("Projects")}>
                    View all <ArrowUpRight />
                  </button>
                </h3>
                {projectList}
              </section>
            </div>
          </>
        )}
        {page === "Projects" && (
          <section>
            <h3>All projects · {projects.length}</h3>
            {projectList}
          </section>
        )}
        {page === "People" && (
          <section>
            <h3>Workspace accounts</h3>
            {users.map((m) => (
              <div className="project" key={m.id}>
                <Avatar name={m.name} />
                <span className="grow">
                  {m.name}
                  <small>
                    {m.email} · {m.role}
                  </small>
                </span>
                {m.role === "Member" && (
                  <button onClick={() => show("Account", m)}>
                    {m.active ? "Deactivate" : "Activate"}
                  </button>
                )}
              </div>
            ))}
          </section>
        )}
        {["Overview", "Tasks"].includes(page) && (
          <section>
            <h3>
              {page === "Overview" ? (
                <>
                  Tasks by due date
                  <button onClick={() => go("Tasks")}>
                    View all <ArrowUpRight />
                  </button>
                </>
              ) : (
                "Tasks · " + (tasks?.total ?? "…")
              )}
            </h3>
            {page === "Tasks" && (
              <div className="filters">
                <input
                  placeholder="Search by title"
                  value={filter.search || ""}
                  onChange={(e) => change("search", e.target.value)}
                />
                {dropdown("project", "All projects", projects)}
                {dropdown("status", "All statuses", statuses)}
                {dropdown("priority", "All priorities", priorities)}
                {dropdown("assignee", "All assignees", people)}
                <select
                  aria-label="Due date order"
                  value={filter.sort || "asc"}
                  onChange={(e) => change("sort", e.target.value)}
                >
                  <option value="asc">Earliest first</option>
                  <option value="desc">Latest first</option>
                </select>
                {["pending", "overdue"].map((k) => (
                  <button
                    key={k}
                    className={filter[k] ? "active" : ""}
                    onClick={() => change(k, filter[k] ? "" : "1")}
                  >
                    {k}
                  </button>
                ))}
                <button onClick={() => query({})}>Reset</button>
              </div>
            )}
            {table}
            {page === "Tasks" && tasks && (
              <div className="pager">
                <button
                  disabled={tasks.page === 1}
                  onClick={() => query({ ...filter, page: tasks.page - 1 })}
                >
                  Previous
                </button>
                {tasks.page}
                <button
                  disabled={tasks.page * tasks.size >= tasks.total}
                  onClick={() => query({ ...filter, page: tasks.page + 1 })}
                >
                  Next
                </button>
              </div>
            )}
          </section>
        )}
      </main>
      {notice && <div className="toast">{notice}</div>}
      {modal && (
        <div className="overlay">
          <section className="dialog" role="dialog" aria-modal="true">
            <h3>
              {["Project", "Task"].includes(kind)
                ? (item.id ? "Edit " : "New ") + kind.toLowerCase()
                : kind}
              <button aria-label="Close" onClick={() => show()}>
                <X />
              </button>
            </h3>
            {kind === "Project" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.target);
                  save(
                    "projects" + (item.id ? "/" + item.id : ""),
                    item.id ? "PUT" : "POST",
                    {
                      ...Object.fromEntries(f),
                      members: f.getAll("members"),
                      version: item.version,
                    },
                  );
                }}
              >
                <Field name="name" label="Project name" value={item.name} />
                <Description item={item} />
                <Field
                  type="date"
                  name="start_date"
                  label="Start date"
                  value={item.start_date || today}
                />
                <Field
                  type="date"
                  name="deadline"
                  label="Deadline"
                  value={item.deadline}
                />
                <label>Project members</label>
                {users
                  .filter(
                    (m) => m.active || item.members?.some((v) => v.id === m.id),
                  )
                  .map((m) => (
                    <label className="check" key={m.id}>
                      <input
                        type="checkbox"
                        name="members"
                        value={m.id}
                        defaultChecked={item.members?.some(
                          (v) => v.id === m.id,
                        )}
                      />
                      {m.name} {!m.active && "(inactive)"}
                    </label>
                  ))}
                <button disabled={busy} className="primary">
                  Save project
                </button>
                {item.id && (
                  <button
                    type="button"
                    className="red"
                    onClick={() => show("Delete project", item)}
                  >
                    <Trash2 />
                    Delete project
                  </button>
                )}
              </form>
            )}
            {kind === "Project info" && (
              <>
                <h2>{item.name}</h2>
                <p>{item.description}</p>
                <p>
                  {fmt(item.start_date)} – {fmt(item.deadline)}
                </p>
                <p>
                  Members ·{" "}
                  {item.members.map((m) => m.name).join(", ") || "None"}
                </p>
                <button
                  className="primary"
                  onClick={() => go("Tasks", { project: item.id })}
                >
                  View tasks
                </button>
              </>
            )}
            {kind === "Delete project" && (
              <>
                <p>
                  Delete {item.name} and all its tasks and comments permanently?
                </p>
                <button
                  className="red"
                  disabled={busy}
                  onClick={() =>
                    save("projects/" + item.id, "DELETE", {
                      version: item.version,
                    })
                  }
                >
                  Confirm deletion
                </button>
              </>
            )}
            {kind === "Account" && (
              <button
                disabled={busy}
                onClick={() =>
                  save("users/" + item.id, "PATCH", { active: !item.active })
                }
              >
                {item.active ? "Deactivate" : "Activate"} {item.name}?
              </button>
            )}
            {kind === "Task" && (
              <TaskForm {...{ projects, item, save, busy }} />
            )}
            {kind === "Details" && (
              <>
                <small>{item.project}</small>
                <h2>{item.title}</h2>
                <p>{item.description}</p>
                <p>
                  {item.assignee} · {item.priority} priority ·{" "}
                  {fmt(item.due_date)}
                </p>
                <span className={"pill s" + statuses.indexOf(item.status)}>
                  {item.status}
                </span>
                {admin && (
                  <button onClick={() => show("Task", item)}>
                    <Pencil />
                    Edit task
                  </button>
                )}
                {(admin || user.id === item.assigned_to) && (
                  <div className="filters">
                    {{
                      "To Do": ["In Progress"],
                      "In Progress": ["Review"],
                      Review: ["Completed", "In Progress"],
                      Completed: [],
                    }[item.status].map((status) => (
                      <button
                        className="primary"
                        disabled={busy}
                        key={status}
                        onClick={() =>
                          save(
                            "tasks/" + item.id + "/status",
                            "PATCH",
                            { status, version: item.version },
                            item.id,
                          )
                        }
                      >
                        Move to {status}
                      </button>
                    ))}
                  </div>
                )}
                <h3>
                  Comments <MessageSquare />
                </h3>
                {item.comments.map((c) => (
                  <p key={c.id}>
                    <strong>{c.name}</strong> · {c.comment}
                  </p>
                ))}
                <form
                  key={item.comments.length}
                  onSubmit={(e) => {
                    e.preventDefault();
                    save(
                      "tasks/" + item.id + "/comments",
                      "POST",
                      { comment: e.target.comment.value },
                      item.id,
                    );
                  }}
                >
                  <textarea
                    name="comment"
                    placeholder="Write a comment…"
                    required
                  />
                  <button disabled={busy}>Post comment</button>
                </form>
              </>
            )}
            {error && (
              <p role="alert" className="red">
                {error}
              </p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
function Description({ item }) {
  return (
    <label>
      Description
      <textarea required name="description" defaultValue={item.description} />
    </label>
  );
}
function TaskForm({ projects, item, save, busy }) {
  const [pid, set] = useState(Number(item.project_id || projects[0].id));
  const team =
    projects.find((p) => p.id === pid)?.members.filter((m) => m.active) || [];
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(
          "tasks" + (item.id ? "/" + item.id : ""),
          item.id ? "PUT" : "POST",
          {
            ...Object.fromEntries(new FormData(e.target)),
            project_id: pid,
            version: item.version,
          },
        );
      }}
    >
      <label>
        Project
        <select
          disabled={!!item.id}
          value={pid}
          onChange={(e) => set(+e.target.value)}
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <Field label="Task title" name="title" value={item.title} />
      <Description item={item} />
      <label>
        Assignee
        <select
          required
          key={pid}
          name="assigned_to"
          defaultValue={item.assigned_to || ""}
        >
          <option value="">Choose a member</option>
          {team.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      {!team.length && <p>Add active members in Projects first.</p>}
      <label>
        Priority
        <select name="priority" defaultValue={item.priority || "Medium"}>
          {priorities.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <Field
        type="date"
        name="due_date"
        label="Due date"
        value={item.due_date}
      />
      <button disabled={busy || !team.length} className="primary">
        Save task
      </button>
    </form>
  );
}
createRoot(document.getElementById("root")).render(
  sessionStorage.token ? <App /> : <Login />,
);

function ProjectList({ projects, page, go, admin, show }) {
  return (
    <div>
      {projects.slice(0, page === "Overview" ? 4 : undefined).map((p, i) => (
        <div className="project" key={p.id}>
          <button
            className="grow"
            onClick={() => go("Tasks", { project: p.id })}
          >
            <i
              style={{
                background: colors[(i + 1) % 4] + "25",
                color: colors[(i + 1) % 4],
              }}
            >
              <FolderKanban />
            </i>
            <span>
              {p.name}
              <small>
                {p.completed} of {p.total} done · {fmt(p.deadline)}
              </small>
            </span>
          </button>
          <div className="meter">
            {p.progress}%
            <div>
              <b style={{ width: p.progress + "%" }} />
            </div>
          </div>
          {page === "Projects" && (
            <>
              <button onClick={() => show("Project info", p)}>Details</button>
              {admin && (
                <button
                  aria-label="Edit project"
                  onClick={() => show("Project", p)}
                >
                  <Pencil />
                </button>
              )}
            </>
          )}
        </div>
      ))}
      {!projects.length && (
        <div className="empty">
          <i>
            <FolderPlus />
          </i>
          <h4>{admin ? "Create your first project" : "No projects yet"}</h4>
          <p>
            {admin
              ? "Add a deadline, choose your team and start assigning tasks."
              : "Ask your Admin to add you to a project."}
          </p>
          {admin && (
            <button onClick={() => show("Project")}>
              <Plus />
              New project
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function TaskTable({ tasks, failure, page, query, detail, today }) {
  return !tasks ? (
    <p>{failure ? "Unable to load tasks." : "Loading tasks…"}</p>
  ) : !tasks.items.length ? (
    <div className="empty compact">
      <ListTodo />{" "}
      <span>
        {page === "Overview"
          ? "Tasks will appear here once created."
          : "No matching tasks."}
      </span>
      {page === "Tasks" && (
        <button onClick={() => query({})}>Clear filters</button>
      )}
    </div>
  ) : (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {["Task", "Assignee", "Priority", "Status", "Due date", ""].map(
              (s) => (
                <th key={s}>{s}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {tasks.items.map((t) => (
            <tr key={t.id} onClick={() => detail(t.id)}>
              <td>
                <button>{t.title}</button>
                <small>{t.project}</small>
              </td>
              <td>
                <Avatar name={t.assignee} />
                {t.assignee}
              </td>
              <td>
                <span className={t.priority}>●</span> {t.priority}
              </td>
              <td>
                <span className={"pill s" + statuses.indexOf(t.status)}>
                  {t.status}
                </span>
              </td>
              <td
                className={
                  t.due_date < today && t.status !== "Completed" ? "red" : ""
                }
              >
                {fmt(t.due_date)}
              </td>
              <td>
                <ChevronRight />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


