const { promisify } = require("util");
const {
  createHash,
  randomBytes,
  randomUUID,
  scrypt: scryptCallback,
  timingSafeEqual,
} = require("crypto");

const scrypt = promisify(scryptCallback);
const PASSWORD_KEY_LENGTH = 64;
const ID_TOKEN_LIFETIME_MS = 60 * 60 * 1000;
const REFRESH_TOKEN_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt, PASSWORD_KEY_LENGTH);
  return `scrypt$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

async function verifyPassword(password, passwordHash) {
  const [algorithm, saltHex, keyHex] = passwordHash.split("$");
  if (algorithm !== "scrypt" || !/^[a-f0-9]{32}$/i.test(saltHex) || !/^[a-f0-9]{128}$/i.test(keyHex)) {
    return false;
  }
  const expectedKey = Buffer.from(keyHex, "hex");
  const actualKey = await scrypt(password, Buffer.from(saltHex, "hex"), PASSWORD_KEY_LENGTH);
  return timingSafeEqual(actualKey, expectedKey);
}

function createTokenPair() {
  return {
    idToken: randomBytes(32).toString("base64url"),
    refreshToken: randomBytes(32).toString("base64url"),
  };
}

function issueTokens(db, userId) {
  const now = Date.now();
  db.prepare("DELETE FROM sessions WHERE refresh_expires_at <= ?").run(now);
  const tokens = createTokenPair();
  db.prepare(`
    INSERT INTO sessions (token_hash, refresh_hash, user_id, expires_at, refresh_expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    hashToken(tokens.idToken),
    hashToken(tokens.refreshToken),
    userId,
    now + ID_TOKEN_LIFETIME_MS,
    now + REFRESH_TOKEN_LIFETIME_MS,
    new Date(now).toISOString()
  );
  return { ...tokens, expiresIn: String(ID_TOKEN_LIFETIME_MS / 1000) };
}

function authenticateToken(db, token) {
  return db.prepare(`
    SELECT u.id AS uid, u.username, u.email, u.display_name AS displayName, u.role,
           u.organization, u.company_id AS companyId, u.is_active AS isActive,
           u.created_at AS createdAt
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1
  `).get(hashToken(token), Date.now());
}

function rotateRefreshToken(db, refreshToken) {
  const now = Date.now();
  const session = db.prepare(`
    SELECT s.user_id AS userId, s.refresh_expires_at AS refreshExpiresAt,
           u.id AS uid, u.username, u.email, u.display_name AS displayName, u.role,
           u.organization, u.company_id AS companyId
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.refresh_hash = ? AND u.is_active = 1
  `).get(hashToken(refreshToken));

  if (!session) return null;
  if (session.refreshExpiresAt <= now) {
    db.prepare("DELETE FROM sessions WHERE refresh_hash = ?").run(hashToken(refreshToken));
    return null;
  }

  const tokens = createTokenPair();
  const update = db.prepare(`
    UPDATE sessions
    SET token_hash = ?, refresh_hash = ?, expires_at = ?, created_at = ?
    WHERE refresh_hash = ? AND refresh_expires_at > ?
  `).run(
    hashToken(tokens.idToken),
    hashToken(tokens.refreshToken),
    now + ID_TOKEN_LIFETIME_MS,
    new Date(now).toISOString(),
    hashToken(refreshToken),
    now
  );
  if (update.changes !== 1) return null;
  return {
    user: {
      uid: session.uid,
      username: session.username,
      email: session.email,
      displayName: session.displayName,
      role: session.role,
      organization: session.organization,
      companyId: session.companyId,
    },
    tokens: { ...tokens, expiresIn: String(ID_TOKEN_LIFETIME_MS / 1000) },
  };
}

function revokeSession(db, accessToken, refreshToken) {
  const accessHash = accessToken ? hashToken(accessToken) : null;
  const refreshHash = refreshToken ? hashToken(refreshToken) : null;
  if (!accessHash && !refreshHash) return;
  db.prepare(`
    DELETE FROM sessions
    WHERE (? IS NOT NULL AND token_hash = ?)
       OR (? IS NOT NULL AND refresh_hash = ?)
  `).run(accessHash, accessHash, refreshHash, refreshHash);
}

module.exports = {
  authenticateToken,
  hashPassword,
  hashToken,
  issueTokens,
  revokeSession,
  rotateRefreshToken,
  verifyPassword,
};
