import { DatabaseSync } from "node:sqlite";
import { readFileSync, existsSync } from "node:fs";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { AsyncLocalStorage } from "node:async_hooks";
if (existsSync(".env")) process.loadEnvFile();
const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
export const db = new DatabaseSync(process.env.DB_PATH || "taskflow.sqlite");
db.exec(schema);
const demoDb = new DatabaseSync(":memory:");
demoDb.exec(schema);
const workspace = new AsyncLocalStorage();
export const withDemoWorkspace = fn => workspace.run(demoDb, fn);
const currentDb = () => workspace.getStore() || db;
export const all = (sql, ...args) => currentDb().prepare(sql).all(...args);
export const one = (sql, ...args) => currentDb().prepare(sql).get(...args);
export const run = (sql, ...args) => currentDb().prepare(sql).run(...args);
export function atomic(fn) {
  const activeDb = currentDb();
  activeDb.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    activeDb.exec("COMMIT");
    return result;
  } catch (e) {
    activeDb.exec("ROLLBACK");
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

