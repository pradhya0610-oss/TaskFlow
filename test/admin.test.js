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
  const demoCode = randomUUID();
  process.env.REVIEWER_ADMIN_EMAIL = reviewerEmail;
  process.env.REVIEWER_DEMO_TOKEN = demoCode;
  await request("auth/demo-preview", "POST", { code: randomUUID() }, undefined, 403);
  const preview = await request("auth/demo-preview", "POST", { code: demoCode });
  assert.deepEqual(preview, { email: reviewerEmail });
  const demoToken = (await request("auth/login", "POST", { email: preview.email, password: demoCode, role: "Admin" })).token;
  assert.equal((await request("dashboard", "GET", undefined, demoToken)).user.role, "Admin");
  await request("auth/login", "POST", { email, password: demoCode, role: "Admin" }, undefined, 401);
  await request("auth/login", "POST", { email: member.email, password: demoCode, role: "Admin" }, undefined, 401);
  await request("auth/login", "POST", { email: reviewerEmail, password: demoCode, role: "Member" }, undefined, 401);
  delete process.env.REVIEWER_DEMO_TOKEN;
  await request("auth/demo-preview", "POST", { code: demoCode }, undefined, 403);
  await request("auth/login", "POST", { email: reviewerEmail, password: demoCode, role: "Admin" }, undefined, 401);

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

