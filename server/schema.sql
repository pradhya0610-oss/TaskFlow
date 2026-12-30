PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
 email TEXT UNIQUE NOT NULL COLLATE NOCASE, password TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('Admin','Member')), active INTEGER NOT NULL DEFAULT 1,
 epoch INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS projects(
 id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,description TEXT NOT NULL,
 start_date TEXT NOT NULL,deadline TEXT NOT NULL CHECK(deadline>=start_date),
 created_by INTEGER NOT NULL REFERENCES users(id),version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS project_members(
 project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
 user_id INTEGER REFERENCES users(id),PRIMARY KEY(project_id,user_id)
);
CREATE INDEX IF NOT EXISTS memberships ON project_members(user_id,project_id);
CREATE TABLE IF NOT EXISTS tasks(
 id INTEGER PRIMARY KEY AUTOINCREMENT,project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 assigned_to INTEGER NOT NULL,title TEXT NOT NULL,description TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'To Do' CHECK(status IN ('To Do','In Progress','Review','Completed')),
 priority TEXT NOT NULL CHECK(priority IN ('Low','Medium','High')),due_date TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1,
 FOREIGN KEY(project_id,assigned_to) REFERENCES project_members(project_id,user_id)
);
CREATE INDEX IF NOT EXISTS project_tasks ON tasks(project_id,assigned_to);
CREATE INDEX IF NOT EXISTS task_dates ON tasks(due_date,id);
CREATE INDEX IF NOT EXISTS task_status ON tasks(status,due_date);
CREATE TABLE IF NOT EXISTS task_comments(
 id INTEGER PRIMARY KEY,task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
 user_id INTEGER NOT NULL REFERENCES users(id),comment TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS discussion ON task_comments(task_id,id);
CREATE TABLE IF NOT EXISTS requests(user_id INTEGER,key TEXT,fingerprint TEXT,result TEXT,PRIMARY KEY(user_id,key));
