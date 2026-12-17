import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

const BCRYPT_COST = 12;

export function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_COST);
}

export function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

/** Valid bcrypt hash of a random string, so login timing is similar whether or not the email exists. */
let dummyHash: Promise<string> | undefined;
export function getDummyHash() {
  dummyHash ??= bcrypt.hash(randomBytes(16).toString("hex"), BCRYPT_COST);
  return dummyHash;
}

/** 32 bytes of randomness, URL-safe. The raw token is only ever given to the client. */
export function generateToken() {
  return randomBytes(32).toString("base64url");
}

/** Only the SHA-256 of a token is stored, so a database leak does not expose live sessions. */
export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
