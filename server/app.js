import express from "express";
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "node:crypto";
import { all, one, run, atomic, hash, verify, withDemoWorkspace } from "./db.js";
export const app = express();
const secret = process.env.JWT_SECRET || randomBytes(48);
if (secret.length < 32)
  throw Error("Use a JWT_SECRET of at least 32 characters");
app.use(express.json({ limit: "32kb" }));
app.use(express.static("public"));
const fail = (status, message) => {
  throw Object.assign(Error(message), { status });
};
function str(value, label, max = 2000) {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    fail(400, "Check " + label + " (required, max " + max + " characters)");
  return value.trim();
}
function id(n) {
  if (!/^[1-9]\d*$/.test(String(n)) || !Number.isSafeInteger(+n))
    fail(400, "Invalid positive number");
  return +n;
}
function date(d) {
  if (
    typeof d !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(d) ||
    !Number.isFinite(Date.parse(d)) ||
    new Date(d).toISOString().slice(0, 10) !== d
  )
    fail(400, "Invalid date");
  return d;
}
const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
const fields = "id,name,email,role,active";
const admin = (u) => u.role === "Admin";
function requireAdmin(u) {
  if (!admin(u)) fail(403, "Admin access required");
}
function token(u, demo = false) {
  return jwt.sign({ id: u.id, epoch: u.epoch, ...(demo ? { workspace: "demo", demoInstance } : {}) }, secret, {
    expiresIn: "8h",
    algorithm: "HS256",
  });
}
// Public registrations are Members on a hosted deployment. Local development
// retains the first-account setup when no production admin is configured.
const allowLocalSetup = () =>
  process.env.NODE_ENV !== "production" &&
  process.env.RENDER !== "true" &&
  !process.env.ADMIN_EMAIL &&
  !process.env.ADMIN_PASSWORD;
app.get("/api/setup", (req, res) =>
  res.json({ first: allowLocalSetup() && !one("SELECT id FROM users LIMIT 1") }),
);
// Intentionally public demo credentials are usable only in a separate
// in-memory database. Personal accounts and projects never enter this database.
const publicDemo = {
  Admin: { email: "demo.admin@taskflow.example", password: "TaskFlowDemo2026", role: "Admin" },
  Member: { email: "demo.member@taskflow.example", password: "TaskFlowDemo2026", role: "Member" },
};
const demoInstance = randomBytes(16).toString("hex");
const demoAccount = email => Object.values(publicDemo).find(a => a.email === email);
let demoInitialized;
function ensurePublicDemo() {
  if (!demoInitialized) {
    demoInitialized = withDemoWorkspace(async () => {
      const encoded = await hash(publicDemo.Admin.password);
      const now = new Date();
      const future = days => new Date(now.getTime() + days * 86400000).toISOString().slice(0, 10);
      atomic(() => {
        const adminId = run("INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)", "Demo Admin", publicDemo.Admin.email, encoded, "Admin").lastInsertRowid;
        const memberId = run("INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)", "Demo Member", publicDemo.Member.email, encoded, "Member").lastInsertRowid;
        const projectId = run("INSERT INTO projects(name,description,start_date,deadline,created_by) VALUES(?,?,?,?,?)", "Product Launch", "Sample project for evaluating TaskFlow.", future(0), future(14), adminId).lastInsertRowid;
        run("INSERT INTO project_members VALUES(?,?)", projectId, memberId);
        run("INSERT INTO tasks(project_id,assigned_to,title,description,status,priority,due_date) VALUES(?,?,?,?,?,?,?)", projectId, memberId, "Prepare release notes", "Draft the release notes.", "To Do", "High", future(3));
        run("INSERT INTO tasks(project_id,assigned_to,title,description,status,priority,due_date) VALUES(?,?,?,?,?,?,?)", projectId, memberId, "Review launch checklist", "Confirm the required launch steps.", "In Progress", "Medium", future(5));
      });
    }).catch(e => { demoInitialized = undefined; throw e; });
  }
  return demoInitialized;
}
app.post("/api/auth/demo-preview", (req, res) => {
  const role = req.body?.role;
  if (!Object.hasOwn(publicDemo, role)) fail(400, "Select Admin or Member");
  res.set("Cache-Control", "no-store").json(publicDemo[role]);
});
app.post(["/api/auth/register", "/api/auth/login"], async (req, res) => {
  const b = req.body || {},
    email = str(b.email, "email", 254).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(400, "Invalid email");
  if (
    typeof b.password !== "string" ||
    b.password.length < 8 ||
    b.password.length > 128
  )
    fail(400, "Use 8–128 characters for the password");
  if (demoAccount(email)) {
    if (req.path.endsWith("register")) fail(409, "Use Demo Credentials to sign in");
    if (b.role !== demoAccount(email).role) fail(403, "Select the matching demo role");
    await ensurePublicDemo();
    return withDemoWorkspace(async () => {
      const u = one("SELECT * FROM users WHERE email=?", email);
      if (!u?.active || !(await verify(b.password, u.password))) fail(401, "Invalid login");
      res.json({ token: token(u, true) });
    });
  }
  if (req.path.endsWith("register")) {
    const name = str(b.name, "name", 70),
      password = await hash(b.password);
    atomic(() => {
      if (one("SELECT id FROM users WHERE email=?", email))
        fail(409, "Email already registered");
      const role =
        allowLocalSetup() && !one("SELECT id FROM users LIMIT 1")
          ? "Admin"
          : "Member";
      run(
        "INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)",
        name,
        email,
        password,
        role,
      );
    });
    res.status(201);
  } else {
    if (b.role !== undefined && !["Admin", "Member"].includes(b.role))
      fail(400, "Select Admin or Member");
    const user = one("SELECT * FROM users WHERE email=?", email);
    if (!user?.active || !(await verify(b.password, user.password)))
      fail(401, "Invalid login");
    if (b.role !== undefined && user.role !== b.role)
      fail(403, "This account is registered as " + user.role + ". Select the correct role.");

  }
  res.json({ token: token(one("SELECT * FROM users WHERE email=?", email)) });
});
app.use("/api", async (req, res, next) => {
  let payload;
  try {
    payload = jwt.verify(
      (req.headers.authorization || "").replace(/^Bearer /, ""),
      secret,
      { algorithms: ["HS256"] },
    );
  } catch {
    fail(401, "Please sign in again");
  }
  const authorize = () => {
    req.user = one(
      "SELECT " + fields + " FROM users WHERE id=? AND active=1 AND epoch=?",
      payload.id, payload.epoch,
    );
    if (!req.user) fail(401, "Session expired");
    if (payload.workspace === "demo") req.user.demo = true;
    next();
  };
  if (payload.workspace === "demo") {
    if (payload.demoInstance !== demoInstance) fail(401, "Demo reset. Please sign in again.");
    await ensurePublicDemo();
    return withDemoWorkspace(authorize);
  }
  return authorize();
});
// Reads are scoped to the caller's current project memberships.
function scope(u, alias = "p") {
  return admin(u)
    ? "1"
    : alias +
        ".id IN (SELECT project_id FROM project_members WHERE user_id=" +
        Number(u.id) +
        ")";
}
function project(u, n) {
  const p = one("SELECT * FROM projects p WHERE p.id=? AND " + scope(u), id(n));
  if (!p) fail(404, "Project unavailable");
  return p;
}
const join =
  " FROM tasks t JOIN projects p ON t.project_id=p.id JOIN users u ON u.id=t.assigned_to ";
const select = "SELECT t.*,p.name project,u.name assignee ";
function task(u, n) {
  const t = one(select + join + "WHERE t.id=? AND " + scope(u), id(n));
  if (!t) fail(404, "Task unavailable");
  return t;
}
const members = (n) =>
  all(
    "SELECT u.id,u.name,u.active FROM users u JOIN project_members m ON m.user_id=u.id WHERE m.project_id=?",
    n,
  );
const projects = (u) =>
  all(
    `SELECT p.*,count(t.id) total,count(CASE WHEN t.status='Completed' THEN 1 END) completed,
 coalesce(round(100.0*count(CASE WHEN t.status='Completed' THEN 1 END)/count(t.id)),0) progress
 FROM projects p LEFT JOIN tasks t ON p.id=t.project_id WHERE ` +
      scope(u) +
      " GROUP BY p.id ORDER BY p.id DESC",
  ).map((p) => ({ ...p, members: members(p.id) }));
const overdue = "t.due_date<? AND t.status!='Completed'";
app.get("/api/dashboard", ({ user: u }, res) => {
  const ps = projects(u),
    day = today();
  const groups = all(
    "SELECT t.status,count(*) count FROM tasks t JOIN projects p ON p.id=t.project_id WHERE " +
      scope(u) +
      " GROUP BY t.status",
  );
  const total = ps.reduce((s, p) => s + p.total, 0),
    completed = ps.reduce((s, p) => s + p.completed, 0);
  res.json({
    user: u,
    today: day,
    projects: ps,
    total,
    completed,
    pending: total - completed,
    groups,
    overdue: one(
      "SELECT count(*) n " + join + "WHERE " + scope(u) + " AND " + overdue,
      day,
    ).n,
  });
});
app.get("/api/projects", ({ user }, res) => res.json(projects(user)));
app.get("/api/projects/:id", ({ user, params }, res) => {
  const p = project(user, params.id);
  res.json({ ...p, members: members(p.id) });
});
app.get("/api/users", ({ user }, res) => {
  requireAdmin(user);
  res.json(all("SELECT " + fields + " FROM users ORDER BY name"));
});
app.get("/api/tasks/:id", ({ user, params }, res) => {
  const t = task(user, params.id);
  res.json({
    ...t,
    comments: all(
      "SELECT c.*,u.name FROM task_comments c JOIN users u ON c.user_id=u.id WHERE task_id=? ORDER BY c.id",
      t.id,
    ),
  });
});
export const workflow = {
  "To Do": ["In Progress"],
  "In Progress": ["Review"],
  Review: ["Completed", "In Progress"],
  Completed: [],
};
const priorities = ["High", "Medium", "Low"];
app.get("/api/tasks", ({ user, query: q }, res) => {
  const conditions = [scope(user)],
    args = [];
  function filter(sql, arg) {
    conditions.push(sql);
    args.push(arg);
  }
  if (q.search)
    filter("instr(lower(t.title),lower(?))>0", str(q.search, "search", 150));
  if (q.status) {
    if (!Object.hasOwn(workflow, q.status)) fail(400, "Unknown status");
    filter("t.status=?", q.status);
  }
  if (q.priority) {
    if (!priorities.includes(q.priority)) fail(400, "Unknown priority");
    filter("t.priority=?", q.priority);
  }
  if (q.project) filter("t.project_id=?", id(q.project));
  if (q.assignee) filter("t.assigned_to=?", id(q.assignee));
  if (q.pending === "1") conditions.push("t.status!='Completed'");
  if (q.overdue === "1") filter(overdue, today());
  const page = id(q.page || 1),
    size = Math.min(id(q.size || 10), 100);
  if (page > 1000000) fail(400, "Invalid page");
  const sql = join + "WHERE " + conditions.join(" AND ");
  res.json({
    page,
    size,
    total: one("SELECT count(*) n " + sql, ...args).n,
    items: all(
      select +
        sql +
        " ORDER BY t.due_date " +
        (q.sort === "desc" ? "DESC" : "ASC") +
        ",t.id LIMIT ? OFFSET ?",
      ...args,
      size,
      (page - 1) * size,
    ),
  });
});
// Keep the permission check, write and retry record in one synchronous transaction.
function write(method, path, fn) {
  app[method]("/api" + path, (req, res) => {
    const { user: u, params, body: b = {} } = req,
      key = req.get("Idempotency-Key");
    const result = atomic(() => {
      if (!key) return fn(u, b, params.id);
      str(key, "retry key", 128);
      const fingerprint = createHash("sha256")
        .update(method + req.path + JSON.stringify(b))
        .digest("hex");
      const old = one(
        "SELECT * FROM requests WHERE user_id=? AND key=?",
        u.id,
        key,
      );
      if (old) {
        if (old.fingerprint !== fingerprint)
          fail(409, "Retry key already used");
        return JSON.parse(old.result);
      }
      const out = fn(u, b, params.id);
      run(
        "INSERT INTO requests VALUES(?,?,?,?)",
        u.id,
        key,
        fingerprint,
        JSON.stringify(out),
      );
      return out;
    });
    res.status(method === "post" ? 201 : 200).json(result);
  });
}
function current(row, b) {
  if (row.version !== id(b.version))
    fail(409, "Another update was saved. Close and reopen to refresh.");
}
write("patch", "/users/:id", (u, b, n) => {
  requireAdmin(u);
  if (typeof b.active !== "boolean" || id(n) === u.id)
    fail(400, "Invalid account change");
  if (
    !b.active &&
    one(
      "SELECT id FROM tasks WHERE assigned_to=? AND status<>?",
      id(n),
      "Completed",
    )
  )
    fail(409, "Reassign open tasks first");
  if (
    !run(
      "UPDATE users SET active=?,epoch=epoch+1 WHERE id=? AND role='Member'",
      +b.active,
      id(n),
    ).changes
  )
    fail(404, "Member unavailable");
  return { id: id(n) };
});
function saveProject(u, b, n) {
  requireAdmin(u);
  const data = [
    str(b.name, "project name", 100),
    str(b.description, "description"),
    date(b.start_date),
    date(b.deadline),
  ];
  if (b.deadline < b.start_date)
    fail(400, "Deadline must be on or after start");
  if (!Array.isArray(b.members)) fail(400, "Provide a member list");
  const ids = new Set(b.members.map(id));
  if (n) {
    current(project(u, n), b);
    run(
      "UPDATE projects SET name=?,description=?,start_date=?,deadline=?,version=version+1 WHERE id=?",
      ...data,
      id(n),
    );
    for (const m of members(id(n)))
      if (!ids.has(m.id)) {
        if (
          one(
            "SELECT id FROM tasks WHERE project_id=? AND assigned_to=?",
            id(n),
            m.id,
          )
        )
          fail(409, "Reassign all tasks before removing " + m.name);
        run(
          "DELETE FROM project_members WHERE project_id=? AND user_id=?",
          id(n),
          m.id,
        );
      }
  } else
    n = run(
      "INSERT INTO projects(name,description,start_date,deadline,created_by) VALUES(?,?,?,?,?)",
      ...data,
      u.id,
    ).lastInsertRowid;
  for (const uid of ids) {
    if (
      !one("SELECT id FROM users WHERE id=? AND active=1", uid) &&
      !one(
        "SELECT * FROM project_members WHERE user_id=? AND project_id=?",
        uid,
        id(n),
      )
    )
      fail(400, "Invalid member");
    run("INSERT OR IGNORE INTO project_members VALUES(?,?)", id(n), uid);
  }
  return { id: id(n) };
}
write("post", "/projects", saveProject);
write("put", "/projects/:id", saveProject);
write("delete", "/projects/:id", (u, b, n) => {
  requireAdmin(u);
  current(project(u, n), b);
  run("DELETE FROM projects WHERE id=?", id(n));
  return { id: id(n) };
});
function saveTask(u, b, n) {
  requireAdmin(u);
  const t = n ? task(u, n) : null;
  if (t) current(t, b);
  const pid = t?.project_id || project(u, b.project_id).id;
  if (b.status !== undefined && b.status !== (t?.status || "To Do"))
    fail(400, "Use the status endpoint to change status");
  if (!priorities.includes(b.priority)) fail(400, "Invalid priority");
  if (!members(pid).some((m) => m.id === id(b.assigned_to) && m.active))
    fail(400, "Choose an active project member");
  const data = [
    str(b.title, "title", 150),
    str(b.description, "description"),
    b.priority,
    date(b.due_date),
    id(b.assigned_to),
  ];
  if (t)
    run(
      "UPDATE tasks SET title=?,description=?,priority=?,due_date=?,assigned_to=?,version=version+1 WHERE id=?",
      ...data,
      t.id,
    );
  else
    n = run(
      "INSERT INTO tasks(title,description,priority,due_date,assigned_to,project_id) VALUES(?,?,?,?,?,?)",
      ...data,
      pid,
    ).lastInsertRowid;
  return { id: id(n) };
}
write("post", "/tasks", saveTask);
write("put", "/tasks/:id", saveTask);
write("patch", "/tasks/:id/status", (u, b, n) => {
  const t = task(u, n);
  if (!admin(u) && t.assigned_to !== u.id)
    fail(403, "Only the assignee or Admin can change status");
  current(t, b);
  if (!workflow[t.status].includes(b.status))
    fail(400, "Invalid status transition");
  run("UPDATE tasks SET status=?,version=version+1 WHERE id=?", b.status, t.id);
  return { id: t.id };
});
write("post", "/tasks/:id/comments", (u, b, n) => {
  const t = task(u, n);
  return {
    id: run(
      "INSERT INTO task_comments(task_id,user_id,comment) VALUES(?,?,?)",
      t.id,
      u.id,
      str(b.comment, "comment"),
    ).lastInsertRowid,
  };
});
app.use((req, res) => res.status(404).json({ error: "Route unavailable" }));
app.use((e, req, res, next) => {
  if (!e.status) console.error(e);
  res
    .status(e.status || 500)
    .json({
      error:
        e.type === "entity.parse.failed"
          ? "Invalid JSON"
          : e.status
            ? e.message
            : "Unexpected server error",
    });
});


