import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

process.env.DB_PATH = ":memory:";
process.env.NODE_ENV = "production";
const { ensureAdmin, ensureConfiguredAdmins } = await import("../server/admin.js");
const { app } = await import("../server/app.js");
const { one } = await import("../server/db.js");

test("hosted admin provisioning and role enforcement", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => server.close());
  const request = async (path, method = "GET", body, token, expected = 200) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json();
    assert.equal(res.status, expected, JSON.stringify(data));
    return data;
  };
  const password = randomUUID();
  const email = "owner@example.test";
  const env = { ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_NAME: "Owner" };
  assert.equal((await request("setup")).first, false);
  const member = { name: "Member", email: "member@example.test", password, role: "Admin" };
  await request("auth/register", "POST", member, undefined, 201);
  await request("auth/login", "POST", member, undefined, 403);
  const memberToken = (await request("auth/login", "POST", { ...member, role: "Member" })).token;
  assert.equal((await request("dashboard", "GET", undefined, memberToken)).user.role, "Member");
  await request("users", "GET", undefined, memberToken, 403);

  await ensureAdmin(env);
  const first = one("SELECT * FROM users WHERE email=?", email);
  assert.notEqual(first.password, password);
  await ensureAdmin(env);
  assert.equal(one("SELECT * FROM users WHERE email=?", email).epoch, first.epoch);
  await request("auth/login", "POST", { email, password: randomUUID() }, undefined, 401);
  await request("auth/login", "POST", { email, password, role: "Member" }, undefined, 403);
  await request("auth/login", "POST", { email, password, role: "Owner" }, undefined, 400);
  const adminToken = (await request("auth/login", "POST", { email, password, role: "Admin" })).token;
  assert.equal((await request("dashboard", "GET", undefined, adminToken)).user.role, "Admin");
  assert.equal((await request("users", "GET", undefined, adminToken)).length, 2);
  const reviewerEmail = "reviewer@example.test";
  const reviewerPassword = randomUUID();
  const reviewerEnv = { ...env, REVIEWER_ADMIN_EMAIL: reviewerEmail, REVIEWER_ADMIN_PASSWORD: reviewerPassword };
  await assert.rejects(ensureConfiguredAdmins({ ...reviewerEnv, REVIEWER_ADMIN_EMAIL: email }), /must be different/);
  await ensureConfiguredAdmins(reviewerEnv);
  await ensureConfiguredAdmins(reviewerEnv);
  const reviewerToken = (await request("auth/login", "POST", { email: reviewerEmail, password: reviewerPassword, role: "Admin" })).token;
  assert.equal((await request("dashboard", "GET", undefined, reviewerToken)).user.role, "Admin");
  assert.equal((await request("users", "GET", undefined, reviewerToken)).length, 3);
  await request("auth/login", "POST", { email: reviewerEmail, password, role: "Admin" }, undefined, 401);
  const adminDemo = await request("auth/demo-preview", "POST", { role: "Admin" });
  const memberDemo = await request("auth/demo-preview", "POST", { role: "Member" });
  const demoToken = (await request("auth/login", "POST", adminDemo)).token;
  const demoMemberToken = (await request("auth/login", "POST", memberDemo)).token;
  const demoDash = await request("dashboard", "GET", undefined, demoToken);
  assert.equal(demoDash.user.role, "Admin");
  assert.equal(demoDash.user.demo, true);
  const demoUsers = await request("users", "GET", undefined, demoToken);
  assert.deepEqual(demoUsers.map(u => u.email).sort(), [adminDemo.email, memberDemo.email].sort());
  assert.equal((await request("dashboard", "GET", undefined, demoMemberToken)).user.role, "Member");
  await request("users", "GET", undefined, demoMemberToken, 403);
  await request("auth/login", "POST", { ...adminDemo, email }, undefined, 401);
  await request("auth/login", "POST", { ...memberDemo, role: "Admin" }, undefined, 403);
  await request("auth/register", "POST", { ...adminDemo, name: "Fake" }, undefined, 409);
  const p = { name: "Demo-Only Project", description: "Isolation test", start_date: "2026-01-01", deadline: "2026-01-31", members: [] };
  await request("projects", "POST", p, demoToken, 201);
  assert.ok((await request("projects", "GET", undefined, demoToken)).some(p => p.name === "Demo-Only Project"));
  assert.ok(!(await request("projects", "GET", undefined, adminToken)).some(p => p.name === "Demo-Only Project"));
  assert.equal(one("SELECT id FROM users WHERE email=?", adminDemo.email), undefined);

  await request("auth/login", "POST", { email, password: reviewerPassword, role: "Admin" }, undefined, 401);
  assert.equal((await request("dashboard", "GET", undefined, adminToken)).user.role, "Admin");

  const nextPassword = randomUUID();
  await ensureAdmin({ ...env, ADMIN_PASSWORD: nextPassword });
  await request("auth/login", "POST", { email, password }, undefined, 401);
  await request("dashboard", "GET", undefined, adminToken, 401);
  const nextToken = (await request("auth/login", "POST", { email, password: nextPassword })).token;
  assert.equal((await request("dashboard", "GET", undefined, nextToken)).user.role, "Admin");
  assert.equal((await request("dashboard", "GET", undefined, memberToken)).user.role, "Member");
});

