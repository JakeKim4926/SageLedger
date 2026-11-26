// Reads "id=password" lines from stdin (id "admin" = owner, anything else = group id) and prints
// .dev.vars content with PBKDF2 hashes, a fresh salt and a fresh session key. Plaintext is never written.
//   node scripts/make-dev-vars.mjs < passwords.txt > .dev.vars
// For production, put each printed value in with `wrangler secret put NAME` instead.
import { readFileSync } from "node:fs";

const ITERATIONS = 20000; // keep one derivation well under the Workers Free 10 ms CPU limit
const hex = (b) => Buffer.from(b).toString("hex");
const salt = crypto.getRandomValues(new Uint8Array(16));

async function hash(password) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256));
}

const entries = readFileSync(0, "utf8")
  .split(/\r?\n/)
  .filter((l) => l.trim())
  .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1)]);

const seen = new Set();
let admin = null;
const groups = [];
for (const [id, pw] of entries) {
  if (!/^[A-Za-z0-9_-]+$/.test(id) || !pw) throw new Error(`bad line for id "${id}"`);
  if (seen.has(pw)) throw new Error("two entries share a password; the password alone must pick the group");
  seen.add(pw);
  if (id === "admin") admin = await hash(pw);
  else groups.push(`${id}:${await hash(pw)}`);
}
if (!admin || !groups.length) throw new Error("need an admin line and at least one group line");

console.log(`AUTH_SALT=${hex(salt)}`);
console.log(`AUTH_ITERATIONS=${ITERATIONS}`);
console.log(`ADMIN_HASH=${admin}`);
console.log(`GROUP_HASHES=${groups.join(",")}`);
console.log(`SESSION_KEY=${hex(crypto.getRandomValues(new Uint8Array(32)))}`);
