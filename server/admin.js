import { atomic, hash, one, run, verify } from "./db.js";

// Provision the owner account from private deployment configuration, never
// from a role selected in a public registration form.
export async function ensureAdmin(env = process.env) {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;
  if (!email && !password) return;
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
      email.length > 254 || typeof password !== "string" ||
      password.length < 12 || password.length > 128) {
    throw new Error("Configure ADMIN_EMAIL and ADMIN_PASSWORD (12–128 characters)");
  }
  const name = (env.ADMIN_NAME || "Workspace Admin").trim();
  if (!name || name.length > 70) throw new Error("Invalid ADMIN_NAME");
  const existing = one("SELECT * FROM users WHERE email=?", email);
  if (existing?.role === "Admin" && existing.active &&
      await verify(password, existing.password)) return;
  const encoded = await hash(password);
  atomic(() => {
    if (one("SELECT id FROM users WHERE email=?", email)) {
      run("UPDATE users SET role='Admin', active=1, password=?, epoch=epoch+1 WHERE email=?", encoded, email);
    } else {
      run("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'Admin')", name, email, encoded);
    }
  });
}



// A reviewer has an independent credential and can never replace the owner's
// configured account. Both accounts use the same hashed-password/JWT flow.
export async function ensureConfiguredAdmins(env = process.env) {
  const reviewerEmail = env.REVIEWER_ADMIN_EMAIL?.trim().toLowerCase();
  const reviewerPassword = env.REVIEWER_ADMIN_PASSWORD;
  if (reviewerEmail || reviewerPassword) {
    if (!reviewerEmail || !reviewerPassword || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(reviewerEmail) ||
        reviewerEmail.length > 254 || reviewerPassword.length < 12 || reviewerPassword.length > 128) {
      throw new Error("Configure REVIEWER_ADMIN_EMAIL and REVIEWER_ADMIN_PASSWORD (12–128 characters)");
    }
    if (reviewerEmail === env.ADMIN_EMAIL?.trim().toLowerCase()) {
      throw new Error("Reviewer and owner admin emails must be different");
    }
  }
  await ensureAdmin(env);
  if (reviewerEmail && reviewerPassword) {
    await ensureAdmin({
      ADMIN_EMAIL: reviewerEmail,
      ADMIN_PASSWORD: reviewerPassword,
      ADMIN_NAME: "Review Admin"
    });
  }
}
