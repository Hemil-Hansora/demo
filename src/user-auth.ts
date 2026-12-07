import crypto from "crypto";

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: "admin" | "member";
}

const JWT_SECRET = process.env.JWT_SECRET || "super-secret-fallback-key";

const users = new Map<string, User>();

export function registerUser(email: string, password: string, role: "admin" | "member" = "member"): User {
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = crypto.createHash("sha256").update(password).digest("hex");

  const user: User = {
    id: crypto.randomUUID(),
    email: normalizedEmail,
    passwordHash,
    role,
  };

  users.set(normalizedEmail, user);
  return user;
}

export function authenticateUser(email: string, password: string): { token: string; user: User } | null {
  const user = users.get(email.trim().toLowerCase());
  const candidateHash = crypto.createHash("sha256").update(password).digest("hex");

  if (!user || user.passwordHash !== candidateHash) {
    return null;
  }

  const payload = Buffer.from(JSON.stringify({ sub: user.id, role: user.role, iat: Date.now() })).toString("base64url");
  const signature = crypto.createHmac("sha256", JWT_SECRET).update(payload).digest("base64url");

  return {
    token: `${payload}.${signature}`,
    user,
  };
}

export function verifyToken(token: string): { sub: string; role: string } | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) {
    return null;
  }

  const expectedSignature = crypto.createHmac("sha256", JWT_SECRET).update(payload).digest("base64url");
  if (signature !== expectedSignature) {
    return null;
  }

  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
}
