// Passwords (PBKDF2-SHA256 via WebCrypto) and HS256 session tokens.

const enc = new TextEncoder();
const ITERATIONS = 100_000; // the most Workers' WebCrypto allows
export const TOKEN_TTL_S = 30 * 24 * 3600;

const b64url = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64url = (s: string) => {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "=".repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

export function randomToken(bytes = 32): string {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function derive(pw: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

/** Returns "pbkdf2$<iterations>$<salt>$<hash>". */
export async function hashPassword(pw: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const h = await derive(pw, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${b64url(salt)}$${b64url(h)}`;
}

export async function checkPassword(stored: string, pw: string): Promise<boolean> {
  const [kind, it, salt, hash] = stored.split("$");
  if (kind !== "pbkdf2" || !salt || !hash) return false;
  const h = await derive(pw, unb64url(salt), parseInt(it, 10));
  const want = unb64url(hash);
  if (h.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < h.length; i++) diff |= h[i] ^ want[i];
  return diff === 0;
}

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const hmacKeys = new Map<string, Promise<CryptoKey>>();
function hmacKey(secret: string) {
  let k = hmacKeys.get(secret);
  if (!k) {
    k = crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
    hmacKeys.set(secret, k);
  }
  return k;
}

export async function issueToken(secret: string, userID: string, now = Date.now()): Promise<string> {
  const iat = Math.floor(now / 1000);
  const head = b64url(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const claims = b64url(enc.encode(JSON.stringify({ iss: "reborn", sub: userID, exp: iat + TOKEN_TTL_S, iat })));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(head + "." + claims));
  return `${head}.${claims}.${b64url(sig)}`;
}

/** Returns the user id in a valid token, or null. */
export async function verifyToken(secret: string, token: string, now = Date.now()): Promise<string | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const head = JSON.parse(new TextDecoder().decode(unb64url(parts[0])));
    if (head.alg !== "HS256") return null;
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), unb64url(parts[2]), enc.encode(parts[0] + "." + parts[1]));
    if (!ok) return null;
    const c = JSON.parse(new TextDecoder().decode(unb64url(parts[1])));
    if (c.iss !== "reborn" || typeof c.sub !== "string" || !c.sub || typeof c.exp !== "number") return null;
    if (c.exp * 1000 <= now) return null;
    return c.sub;
  } catch {
    return null;
  }
}
