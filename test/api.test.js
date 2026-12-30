import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
process.env.DB_PATH = ":memory:";
const { app } = await import("../server/app.js");
const { one } = await import("../server/db.js");
test("TaskFlow integration", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  async function request(token, method, path, body, expected = 200, key) {
    const headers = {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    };
    if (key) headers["Idempotency-Key"] = key;
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + path,
      { method, headers, body: JSON.stringify(body) },
    );
    const data = await r.json();
    assert.equal(
      r.status,
      expected,
      method + " " + path + " " + JSON.stringify(data),
    );
    return data;
  }
  const password = randomUUID();
  const register = async (name) =>
    (
      await request(
        "",
        "POST",
        "auth/register",
        { name, email: name + "@example.test", password, role: "Admin" },
        201,
      )
    ).token;
  const a = await register("admin"),
    m = await register("member"),
    x = await register("outside");
  const p = {
    name: "Demo",
    description: "Test",
    start_date: "2020-01-01",
    deadline: "2020-02-01",
    members: [2, 1],
  };
  const task = {
    project_id: 1,
    title: "Review",
    description: "Notes",
    priority: "High",
    due_date: "2020-01-02",
    assigned_to: 2,
  };
  await t.test("authentication and roles", async () => {
    await request("", "GET", "projects", undefined, 401);
    await request(m, "POST", "projects", p, 403);
    await request(a, "POST", "projects", p, 201);
    assert.equal((await request(m, "GET", "projects"))[0].progress, 0);
    await request(m, "DELETE", "projects/1", { version: 1 }, 403);
    await request(x, "GET", "projects/1", undefined, 404);
  });
  await t.test("assignment, validation and retry", async () => {
    await request(a, "POST", "tasks", { ...task, assigned_to: 3 }, 400);
    await request(a, "POST", "tasks", { ...task, due_date: "2020-02-31" }, 400);
    for (let i = 0; i < 2; i++)
      await request(a, "POST", "tasks", task, 201, "retry");
    assert.equal((await request(m, "GET", "dashboard")).overdue, 1);
    await request(x, "POST", "tasks/1/comments", { comment: "No" }, 404);
    await request(m, "POST", "tasks/1/comments", { comment: "Hi" }, 201);
    await request(
      a,
      "PUT",
      "projects/1",
      { ...p, name: "Changed", version: 1, members: [] },
      409,
    );
    assert.equal((await request(a, "GET", "projects/1")).name, "Demo");
  });
  await t.test(
    "invalid transition, conflicting writes and progress",
    async () => {
      const patch = (status, version, code) =>
        request(m, "PATCH", "tasks/1/status", { status, version }, code);
      await patch("Completed", 1, 400);
      const results = await Promise.all(
        [1, 2].map(() =>
          fetch(
            "http://127.0.0.1:" + server.address().port + "/api/tasks/1/status",
            {
              method: "PATCH",
              headers: {
                Authorization: "Bearer " + m,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ status: "In Progress", version: 1 }),
            },
          ),
        ),
      );
      assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
      await patch("Review", 2);
      await patch("Completed", 3);
      const d = await request(m, "GET", "dashboard");
      assert.equal(d.overdue, 0);
      assert.equal(d.projects[0].progress, 100);
    },
  );
  await t.test("filters and empty responses", async () => {
    assert.equal(
      (
        await request(
          m,
          "GET",
          "tasks?priority=High&assignee=2&status=Completed&search=rev",
        )
      ).total,
      1,
    );
    assert.deepEqual(
      (await request(m, "GET", "tasks?page=2&size=1")).items,
      [],
    );
    assert.equal((await request(x, "GET", "tasks")).total, 0);
  });
  await t.test("account suspension and cascading deletion", async () => {
    await request(a, "PATCH", "users/2", { active: false });
    await request(m, "GET", "dashboard", undefined, 401);
    await request(a, "DELETE", "projects/1", { version: 1 });
    for (const table of ["tasks", "task_comments", "project_members"])
      assert.equal(one("SELECT count(*) n FROM " + table).n, 0);
  });
});
