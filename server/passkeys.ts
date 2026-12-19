import crypto from "node:crypto";

export const WEBAUTHN_NONCE_COOKIE = "operon_webauthn_nonce";
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const MAX_CHALLENGES = 500;

interface ChallengeEntry {
  challenge: string; // base64url
  nonceHash: string;
  purpose: "register" | "login";
  userId?: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __operonWebauthnChallenges?: Map<string, ChallengeEntry>;
};

const challenges = (globalStore.__operonWebauthnChallenges ??= new Map<string, ChallengeEntry>());

function sha256Hex(val: string): string {
  return crypto.createHash("sha256").update(val, "utf8").digest("hex");
}

function sha256Buf(val: Buffer | string): Buffer {
  return crypto.createHash("sha256").update(val).digest();
}

function timingSafeStrEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function resolveRpOrigin(forwardedHost?: string, hostHeader?: string): {
  rpId: string;
  expectedOrigin: string;
} {
  const appUrl = (process.env["APP_URL"] || "").trim();
  if (appUrl && appUrl !== "MY_APP_URL") {
    try {
      const parsed = new URL(appUrl);
      return { rpId: parsed.hostname, expectedOrigin: parsed.origin };
    } catch {
      // fall through
    }
  }
  const host = (forwardedHost || hostHeader || "localhost:3000").split(",")[0]?.trim() || "localhost:3000";
  const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const proto = isLocal ? "http" : "https";
  const origin = `${proto}://${host}`;
  return { rpId: new URL(origin).hostname, expectedOrigin: origin };
}

export function createWebAuthnChallenge(
  purpose: "register" | "login",
  userId?: string,
): { challenge: string; nonce: string } {
  const now = Date.now();
  for (const [k, v] of challenges.entries()) {
    if (v.expiresAt <= now) challenges.delete(k);
  }
  while (challenges.size >= MAX_CHALLENGES) {
    const oldest = challenges.keys().next().value;
    if (!oldest) break;
    challenges.delete(oldest);
  }
  const challenge = crypto.randomBytes(32).toString("base64url");
  const nonce = crypto.randomBytes(32).toString("hex");
  challenges.set(challenge, {
    challenge,
    nonceHash: sha256Hex(nonce),
    purpose,
    userId,
    expiresAt: now + CHALLENGE_TTL_MS,
  });
  return { challenge, nonce };
}

export function consumeWebAuthnChallenge(
  challenge: string,
  nonceCookie: string | undefined,
  expectedPurpose: "register" | "login",
  expectedUserId?: string,
): boolean {
  if (!challenge || !nonceCookie) return false;
  const entry = challenges.get(challenge);
  if (!entry) return false;
  challenges.delete(challenge); // single use
  if (entry.expiresAt <= Date.now()) return false;
  if (entry.purpose !== expectedPurpose) return false;
  if (expectedPurpose === "register" && entry.userId !== expectedUserId) return false;
  return timingSafeStrEqual(entry.nonceHash, sha256Hex(nonceCookie));
}

export function parseAndVerifyClientData(
  clientDataB64Url: string,
  expectedType: "webauthn.create" | "webauthn.get",
  expectedOrigin: string,
): { ok: true; challenge: string } | { ok: false; error: string } {
  let clientData: { type?: string; challenge?: string; origin?: string };
  try {
    const json = Buffer.from(clientDataB64Url, "base64url").toString("utf8");
    clientData = JSON.parse(json) as { type?: string; challenge?: string; origin?: string };
  } catch {
    return { ok: false, error: "Invalid client data payload." };
  }
  if (clientData.type !== expectedType) {
    return { ok: false, error: "Unexpected passkey response type." };
  }
  if (!clientData.challenge || typeof clientData.challenge !== "string") {
    return { ok: false, error: "Missing passkey challenge." };
  }
  if (clientData.origin !== expectedOrigin) {
    return { ok: false, error: `Origin mismatch for passkey verification.` };
  }
  return { ok: true, challenge: clientData.challenge };
}

export function validateSpkiPublicKey(spkiB64Url: string): { ok: true; spkiBase64: string } | { ok: false; error: string } {
  try {
    const der = Buffer.from(spkiB64Url, "base64url");
    if (der.length < 32 || der.length > 2048) {
      return { ok: false, error: "Invalid public key length." };
    }
    crypto.createPublicKey({ key: der, format: "der", type: "spki" });
    return { ok: true, spkiBase64: der.toString("base64") };
  } catch {
    return { ok: false, error: "Could not parse passkey public key." };
  }
}

export function verifyAssertionSignature(input: {
  publicKeySpkiBase64: string;
  alg: number;
  authenticatorDataB64Url: string;
  clientDataB64Url: string;
  signatureB64Url: string;
  rpId: string;
  previousSignCount: number;
}): { ok: true; newSignCount: number } | { ok: false; error: string } {
  let authData: Buffer;
  let signature: Buffer;
  let clientDataBytes: Buffer;
  try {
    authData = Buffer.from(input.authenticatorDataB64Url, "base64url");
    signature = Buffer.from(input.signatureB64Url, "base64url");
    clientDataBytes = Buffer.from(input.clientDataB64Url, "base64url");
  } catch {
    return { ok: false, error: "Malformed passkey assertion encoding." };
  }

  if (authData.length < 37) {
    return { ok: false, error: "Authenticator data too short." };
  }

  // Verify RP ID hash (bytes 0..31)
  const rpIdHash = authData.subarray(0, 32);
  const expectedRpHash = sha256Buf(input.rpId);
  if (rpIdHash.length !== expectedRpHash.length || !crypto.timingSafeEqual(rpIdHash, expectedRpHash)) {
    return { ok: false, error: "Passkey RP ID mismatch." };
  }

  // Verify User Present bit (byte 32, bit 0)
  const flags = authData[32] ?? 0;
  if ((flags & 0x01) === 0) {
    return { ok: false, error: "User presence was not verified." };
  }

  const signCount = authData.readUInt32BE(33);
  if (input.previousSignCount > 0 && signCount > 0 && signCount <= input.previousSignCount) {
    return { ok: false, error: "Passkey signature counter check failed." };
  }

  // Verify signature over authenticatorData || sha256(clientDataJSON)
  const clientDataHash = sha256Buf(clientDataBytes);
  const signedPayload = Buffer.concat([authData, clientDataHash]);

  try {
    const keyObj = crypto.createPublicKey({
      key: Buffer.from(input.publicKeySpkiBase64, "base64"),
      format: "der",
      type: "spki",
    });

    // Both ES256 (-7) and RS256 (-257) verify over SHA-256 digest
    const valid = crypto.verify("sha256", signedPayload, keyObj, signature);
    if (!valid) {
      return { ok: false, error: "Invalid passkey signature." };
    }
  } catch {
    return { ok: false, error: "Passkey cryptographic verification failed." };
  }

  return { ok: true, newSignCount: Math.max(signCount, input.previousSignCount) };
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(storedHash, "hex");
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
