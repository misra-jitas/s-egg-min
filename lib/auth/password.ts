/**
 * scrypt password hashing — Node's built-in crypto, no extra dep.
 *
 * Format stored in `auth_profile.password_hash`:
 *   scrypt:N=16384,r=8,p=1$<saltHex>$<derivedKeyHex>
 *
 * scrypt with N=16384 is widely-cited as a sane default for interactive
 * password verification (~50ms on modern hardware). We accept the cost
 * for security; this is a small-data tier.
 */

import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

const COST = { N: 16384, r: 8, p: 1 } as const;
const KEY_LEN = 64;
const SALT_LEN = 16;
const HEADER = `scrypt:N=${COST.N},r=${COST.r},p=${COST.p}`;

export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(SALT_LEN);
  const key = await scrypt(plain, salt, KEY_LEN);
  return `${HEADER}$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(
  plain: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 3 || !parts[0] || !parts[0].startsWith("scrypt:")) {
    return false;
  }
  const [, saltHex, keyHex] = parts;
  if (!saltHex || !keyHex) return false;
  let salt: Buffer;
  let expected: Buffer;
  try {
    salt = Buffer.from(saltHex, "hex");
    expected = Buffer.from(keyHex, "hex");
  } catch {
    return false;
  }
  if (expected.length !== KEY_LEN) return false;
  const candidate = await scrypt(plain, salt, KEY_LEN);
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}
