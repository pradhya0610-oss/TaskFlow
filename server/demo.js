import { one, run, atomic, hash } from "./db.js";
import { randomBytes } from "node:crypto";
if (one("SELECT id FROM users"))
  throw Error(
    "Demo needs an empty database. Existing data was left untouched.",
  );
const password = randomBytes(10).toString("hex"),
  encoded = await hash(password);
const day = (n) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    Date.now() + n * 86400000,
  );
atomic(() => {
  const users = ["Avery Lane", "Mira Das", "Kabir Shah", "Lina Roy"].map(
    (name, i) =>
      run(
        "INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)",
        name,
        ["admin", "mira", "kabir", "lina"][i] + "@example.test",
        encoded,
        i ? "Member" : "Admin",
      ).lastInsertRowid,
  );
  const titles = [
    [
      "Draft onboarding copy",
      "Map the signup flow",
      "Review welcome emails",
      "Build profile settings",
      "Test mobile sign-in",
      "Publish release notes",
    ],
    [
      "Audit landing page",
      "Design pricing cards",
      "Prepare icon set",
      "Check color contrast",
      "Review tablet layout",
    ],
    [
      "Define event names",
      "Connect reporting API",
      "Verify weekly totals",
      "Export sample report",
    ],
    ["Collect user feedback", "Group research notes", "Schedule interviews"],
  ];
  [
    "Mobile launch",
    "Website refresh",
    "Analytics dashboard",
    "Customer research",
  ].forEach((name, i) => {
    const pid = run(
      "INSERT INTO projects(name,description,start_date,deadline,created_by) VALUES(?,?,?,?,?)",
      name,
      [
        "Prepare the first mobile release.",
        "Refresh the public website.",
        "Measure product adoption.",
        "Understand new customer needs.",
      ][i],
      day(-12),
      day(9 + i * 4),
      users[0],
    ).lastInsertRowid;
    const team = users.slice(1, i === 3 ? 3 : 4);
    team.forEach((uid) =>
      run("INSERT INTO project_members VALUES(?,?)", pid, uid),
    );
    titles[i].forEach((title, j) =>
      run(
        "INSERT INTO tasks(project_id,assigned_to,title,description,status,priority,due_date) VALUES(?,?,?,?,?,?,?)",
        pid,
        team[j % team.length],
        title,
        "Share the draft and acceptance notes with the team for review.",
        ["Completed", "In Progress", "Review", "To Do"][
          ["000123", "00213", "0113", "123"][i][j]
        ],
        ["High", "Low", "Medium"][(i + j) % 3],
        day(j * 2 - i - 2),
      ),
    );
  });
});
console.log(
  "Demo Admin: admin@example.test | Member: mira@example.test | Password for demo accounts:",
  password,
);
