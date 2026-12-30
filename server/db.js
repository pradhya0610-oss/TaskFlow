import { DatabaseSync } from "node:sqlite";
import { readFileSync, existsSync } from "node:fs";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
if (existsSync(".env")) process.loadEnvFile();
export const db = new DatabaseSync(process.env.DB_PATH || "taskflow.sqlite");
db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
export const all = (sql, ...args) => db.prepare(sql).all(...args);
export const one = (sql, ...args) => db.prepare(sql).get(...args);
export const run = (sql, ...args) => db.prepare(sql).run(...args);
export function atomic(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export async function hash(password, salt = randomBytes(16).toString("hex")) {
  return (
    salt +
    ":" +
    (
      await promisify(scrypt)(password, salt, 64, {
        N: 32768,
        maxmem: 67108864,
      })
    ).toString("hex")
  );
}
export async function verify(password, stored) {
  return timingSafeEqual(
    Buffer.from(await hash(password, stored.split(":")[0])),
    Buffer.from(stored),
  );
}
