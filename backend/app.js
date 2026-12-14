const { createHash, randomUUID } = require("crypto");
const fs = require("fs");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const multer = require("multer");
const path = require("path");
const internshipCatalog = require("../src/data/internships.json");
const {
  authenticateToken,
  hashPassword,
  hashToken,
  issueTokens,
  revokeSession,
  rotateRefreshToken,
  verifyPassword,
} = require("./auth");
const {
  parseLimit,
  parseOffset,
  validateApplication,
  validateAttendance,
  validateCategory,
  validateInternship,
  validateMessage,
  isValidDate,
  isValidEmail,
} = require("./validation");

function isValidUsername(username) {
  return typeof username === "string" &&
    /^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/i.test(username.trim());
}

function usernameForEmail(db, email, userId) {
  let base = email.split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 30)
    .replace(/[._-]+$/g, "");
  if (!isValidUsername(base)) {
    base = `member${userId.replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase()}`;
  }

  let username = base;
  let suffix = 2;
  while (db.prepare("SELECT 1 FROM users WHERE username = ? COLLATE NOCASE").get(username)) {
    const suffixText = String(suffix++);
    username = `${base.slice(0, 30 - suffixText.length).replace(/[._-]+$/g, "")}${suffixText}`;
  }
  return username;
}

function isValidDocumentId(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 128 && !value.includes("/");
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function readLimit(req, res) {
  const parsed = parseLimit(req.query.limit);
  if (parsed.error) {
    res.status(400).json({ error: parsed.error });
    return null;
  }
  return parsed.value;
}

function conversationIdFor(uidA, uidB) {
  return createHash("sha256").update(JSON.stringify([uidA, uidB].sort())).digest("hex");
}

function attendanceIdFor(userId, date) {
  return createHash("sha256").update(JSON.stringify([userId, date])).digest("hex");
}

function categoryRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function companyRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    jobCount: row.jobCount || 0,
    hrCount: row.hrCount || 0,
    inviteCount: row.inviteCount || 0,
    applicationCount: row.applicationCount || 0,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function internshipRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    organization: row.organization,
    companyId: row.companyId,
    categoryId: row.categoryId,
    category: row.category,
    description: row.description,
    location: row.location,
    requirements: JSON.parse(row.requirements),
    applicationUrl: row.applicationUrl,
    deadline: row.deadline,
    status: row.status,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function seedInternshipCatalog(db, adminId, manageTransaction = true) {
  const seedKey = "sample-internships-v1";
  if (db.prepare("SELECT 1 FROM catalog_seed_state WHERE seed_key = ?").get(seedKey)) return;
  if (manageTransaction) db.exec("BEGIN IMMEDIATE");
  try {
    const now = new Date().toISOString();
    const findCategory = db.prepare("SELECT id FROM categories WHERE name = ? COLLATE NOCASE LIMIT 1");
    const insertCategory = db.prepare(`
      INSERT INTO categories (id, name, description, created_by, created_at, updated_at)
      VALUES (?, ?, '', ?, ?, ?)
    `);
    const findCompany = db.prepare("SELECT id, name FROM companies WHERE name = ? COLLATE NOCASE");
    const insertCompany = db.prepare(`
      INSERT OR IGNORE INTO companies (id, name, status, created_at, updated_at)
      VALUES (?, ?, 'active', ?, ?)
    `);
    const insertInternship = db.prepare(`
      INSERT OR IGNORE INTO internships (
        id, title, organization, company_id, category_id, description, location, requirements,
        application_url, deadline, status, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, 'open', ?, ?, ?)
    `);

    for (const listing of internshipCatalog) {
      let category = findCategory.get(listing.category);
      if (!category) {
        const categoryId = randomUUID();
        insertCategory.run(categoryId, listing.category, adminId, now, now);
        category = { id: categoryId };
      }

      let company = findCompany.get(listing.company);
      if (!company) {
        const companyId = randomUUID();
        insertCompany.run(companyId, listing.company.trim(), now, now);
        company = findCompany.get(listing.company);
      }
      if (!company) throw new Error(`Unable to create company for internship ${listing.id}.`);

      insertInternship.run(
        listing.id,
        listing.title,
        company.name || listing.company,
        company.id,
        category.id,
        listing.description,
        listing.location || "",
        JSON.stringify(listing.tags || []),
        adminId,
        now,
        now
      );
    }

    db.prepare("INSERT INTO catalog_seed_state (seed_key, seeded_at) VALUES (?, ?)")
      .run(seedKey, now);
    if (manageTransaction) db.exec("COMMIT");
  } catch (error) {
    if (manageTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

function findOrCreateActiveCompany(db, name, timestamp = new Date().toISOString()) {
  let company = db.prepare("SELECT id, name, status FROM companies WHERE name = ? COLLATE NOCASE").get(name);
  if (company) return company.status === "active" ? company : null;

  const id = randomUUID();
  db.prepare(`
    INSERT INTO companies (id, name, status, created_at, updated_at)
    VALUES (?, ?, 'active', ?, ?)
  `).run(id, name, timestamp, timestamp);
  company = db.prepare("SELECT id, name, status FROM companies WHERE id = ?").get(id);
  return company;
}

function attendanceRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.userId,
    username: row.username,
    displayName: row.displayName,
    date: row.date,
    status: row.status,
    note: row.note,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function applicationRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.userId,
    username: row.username,
    displayName: row.displayName,
    internshipId: row.internshipId,
    internshipTitle: row.internshipTitle,
    organization: row.organization,
    category: row.category,
    status: row.status,
    hasResume: Boolean(row.resumeStorageKey),
    appliedAt: row.appliedAt,
    updatedAt: row.updatedAt,
  };
}

function isValidResumeContent(file) {
  const header = file.buffer.subarray(0, 8);
  if (file.mimetype === "application/pdf") {
    return header.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (file.mimetype === "application/msword") {
    return header.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  }
  return file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" &&
    header.subarray(0, 4).toString("ascii") === "PK\u0003\u0004";
}

function safeResumeFileName(originalName, extension) {
  const fileName = path.basename(String(originalName).replace(/\\/g, "/"))
    .replace(/[\r\n"]/g, "_")
    .slice(0, 120);
  return path.extname(fileName).toLowerCase() === extension ? fileName : `resume${extension}`;
}

function conversationRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    participants: [row.participantA, row.participantB],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastMessageText: row.lastMessageText,
    lastMessageAt: row.lastMessageAt,
    lastMessageSenderId: row.lastMessageSenderId,
  };
}

function messageRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    senderId: row.senderId,
    text: row.text,
    createdAt: row.createdAt,
  };
}

const categoryColumns = { name: "name", description: "description" };
const internshipColumns = {
  title: "title",
  organization: "organization",
  companyId: "company_id",
  categoryId: "category_id",
  description: "description",
  location: "location",
  requirements: "requirements",
  applicationUrl: "application_url",
  deadline: "deadline",
  status: "status",
};
const MIN_PASSWORD_LENGTH = 8;
const applicationStatuses = ["Applied", "Under review", "Accepted", "Rejected"];

function readCookie(req, name) {
  const prefix = `${name}=`;
  const cookies = (req.get("cookie") || "").split(";");
  for (const cookie of cookies) {
    const value = cookie.trim();
    if (value.startsWith(prefix)) return value.slice(prefix.length);
  }
  return null;
}

function requestAccessToken(req) {
  return readCookie(req, "trackintern_access");
}

function setAuthCookies(res, tokens) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", [
    `trackintern_access=${tokens.idToken}; Path=/api; Max-Age=${Number(tokens.expiresIn)}; HttpOnly; SameSite=Strict${secure}`,
    `trackintern_refresh=${tokens.refreshToken}; Path=/api/auth; Max-Age=2592000; HttpOnly; SameSite=Strict${secure}`,
  ]);
}

function clearAuthCookies(res) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", [
    `trackintern_access=; Path=/api; Max-Age=0; HttpOnly; SameSite=Strict${secure}`,
    `trackintern_refresh=; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Strict${secure}`,
  ]);
}

function updateRecord(db, table, id, fields, columns, extraValues = {}) {
  const entries = Object.entries(fields).filter(([field]) => columns[field]);
  const assignments = entries.map(([field]) => `${columns[field]} = ?`);
  const values = entries.map(([field, value]) => value);
  for (const [column, value] of Object.entries(extraValues)) {
    assignments.push(`${column} = ?`);
    values.push(value);
  }
  values.push(id);
  db.prepare(`UPDATE ${table} SET ${assignments.join(", ")} WHERE id = ?`).run(...values);
}

function createAuthLimiter(limit, message) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: message },
  });
}

function createApp({
  db,
  resumeDirectory = process.env.RESUME_STORAGE_PATH || path.join(__dirname, "data", "resumes"),
}) {
  if (!db || typeof db.prepare !== "function") {
    throw new Error("A SQLite database connection is required.");
  }
  const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1").get();
  if (existingAdmin) seedInternshipCatalog(db, existingAdmin.id);

  const userRegistrationLimiter = createAuthLimiter(5, "Too many registration attempts. Try again later.");
  const adminRegistrationLimiter = createAuthLimiter(5, "Too many registration attempts. Try again later.");
  const hrRegistrationLimiter = createAuthLimiter(5, "Too many registration attempts. Try again later.");
  const loginLimiter = createAuthLimiter(10, "Too many login attempts. Try again later.");
  const refreshLimiter = createAuthLimiter(30, "Too many token refresh attempts. Try again later.");
  const app = express();
  const resumeUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase();
      const allowedTypes = {
        ".pdf": "application/pdf",
        ".doc": "application/msword",
        ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      };
      if (allowedTypes[extension] !== file.mimetype) {
        callback(new Error("Resume must be a PDF, DOC, or DOCX file."));
        return;
      }
      callback(null, true);
    },
  }).single("resume");
  app.disable("x-powered-by");
  app.use(express.json({ limit: "20kb" }));
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  const requireAuth = asyncRoute(async (req, res, next) => {
    const token = requestAccessToken(req);
    if (!token || token.length > 512) {
      return res.status(401).json({ error: "A valid access cookie is required." });
    }

    req.user = authenticateToken(db, token);
    if (!req.user) {
      return res.status(401).json({ error: "Invalid or expired access token." });
    }
    return next();
  });

  const requireAdmin = (req, res, next) => {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Administrator access is required." });
    }
    return next();
  };

  const requireApplicationManager = (req, res, next) => {
    if (req.user.role !== "admin" && req.user.role !== "hr") {
      return res.status(403).json({ error: "HR or administrator access is required." });
    }
    return next();
  };

  const parseResumeUpload = (req, res, next) => {
    resumeUpload(req, res, (error) => {
      if (!error) return next();
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return res.status(status).json({
        error: error.code === "LIMIT_FILE_SIZE"
          ? "Resume must be 10 MB or smaller."
          : error.message || "Unable to process resume upload.",
      });
    });
  };

  const requireDocumentId = (req, res, next) => {
    if (!isValidDocumentId(req.params.id)) {
      return res.status(400).json({ error: "A valid record ID is required." });
    }
    return next();
  };

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));

  app.post("/api/auth/register", userRegistrationLimiter, asyncRoute(async (req, res) => {
    const body = req.body || {};
    const { email, username: requestedUsername, password, displayName } = body;
    const isEmailRegistration = email !== undefined;
    if (
      (isEmailRegistration
        ? !isValidEmail(email) || requestedUsername !== undefined
        : !isValidUsername(requestedUsername)) ||
      typeof password !== "string" ||
      password.length < MIN_PASSWORD_LENGTH
    ) {
      return res.status(400).json({
        error: isEmailRegistration
          ? `A valid email address and password of at least ${MIN_PASSWORD_LENGTH} characters are required.`
          : `Username must be 3-30 characters (letters, numbers, ., _, or -) and password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      });
    }
    if (displayName !== undefined && (typeof displayName !== "string" || displayName.trim().length > 100)) {
      return res.status(400).json({ error: "Display name must be a string of at most 100 characters." });
    }

    const normalizedEmail = isEmailRegistration ? email.toLowerCase() : null;
    if (normalizedEmail && db.prepare("SELECT id FROM users WHERE email = ? COLLATE NOCASE").get(normalizedEmail)) {
      return res.status(409).json({ error: "An account with that email already exists." });
    }

    const uid = randomUUID();
    const normalizedUsername = isEmailRegistration
      ? usernameForEmail(db, normalizedEmail, uid)
      : requestedUsername.trim().toLowerCase();
    const timestamp = new Date().toISOString();
    const passwordHash = await hashPassword(password);
    try {
      db.prepare(`
        INSERT INTO users (id, username, email, password_hash, display_name, role, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, 'user', ?, ?)
      `).run(uid, normalizedUsername, normalizedEmail, passwordHash, displayName ? displayName.trim() : "", timestamp, timestamp);
    } catch (error) {
      if (error.message.includes("UNIQUE constraint failed: users.username")) {
        return res.status(409).json({ error: "That username is already taken." });
      }
      if (error.message.includes("users.email")) {
        return res.status(409).json({ error: "An account with that email already exists." });
      }
      throw error;
    }

    return res.status(201).json({
      uid,
      username: normalizedUsername,
      email: normalizedEmail,
      displayName: displayName ? displayName.trim() : "",
      role: "user",
    });
  }));

  app.post("/api/auth/admin-register", adminRegistrationLimiter, asyncRoute(async (req, res) => {
    const adminCount = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active = 1").get();
    if (adminCount.count > 0) {
      return res.status(403).json({ error: "An administrator account already exists." });
    }

    const body = req.body || {};
    const { username: requestedUsername, password } = body;
    if (
      !isValidUsername(requestedUsername) ||
      typeof password !== "string" ||
      password.length < MIN_PASSWORD_LENGTH
    ) {
      return res.status(400).json({
        error: `Username must be 3-30 characters (letters, numbers, ., _, or -) and password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      });
    }

    const normalizedUsername = requestedUsername.trim().toLowerCase();
    const existingUser = db.prepare(
      "SELECT id FROM users WHERE username = ? COLLATE NOCASE"
    ).get(normalizedUsername);
    if (existingUser) {
      return res.status(409).json({ error: "That username is already taken." });
    }

    const uid = randomUUID();
    const timestamp = new Date().toISOString();
    const passwordHash = await hashPassword(password);
    db.exec("BEGIN IMMEDIATE");
    try {
      if (db.prepare("SELECT 1 FROM users WHERE role = 'admin' AND is_active = 1").get()) {
        db.exec("ROLLBACK");
        return res.status(403).json({ error: "An administrator account already exists." });
      }
      db.prepare(`
        INSERT INTO users (id, username, email, password_hash, display_name, role, created_at, updated_at)
        VALUES (?, ?, NULL, ?, ?, 'admin', ?, ?)
      `).run(uid, normalizedUsername, passwordHash, normalizedUsername, timestamp, timestamp);
      seedInternshipCatalog(db, uid, false);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      if (error.message.includes("UNIQUE constraint failed: users.username")) {
        return res.status(409).json({ error: "That username is already taken." });
      }
      throw error;
    }

    return res.status(201).json({
      uid,
      username: normalizedUsername,
      email: null,
      displayName: normalizedUsername,
      role: "admin",
    });
  }));

  app.post("/api/auth/hr-register", hrRegistrationLimiter, asyncRoute(async (req, res) => {
    const body = req.body || {};
    const inviteCode = body.inviteCode;
    const requestedUsername = body.username;
    const password = body.password;
    if (
      Object.keys(body).some((field) => !["inviteCode", "username", "password"].includes(field)) ||
      typeof inviteCode !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(inviteCode) ||
      !isValidUsername(requestedUsername) ||
      typeof password !== "string" ||
      password.length < MIN_PASSWORD_LENGTH
    ) {
      return res.status(400).json({
        error: `A valid invitation, username, and password of at least ${MIN_PASSWORD_LENGTH} characters are required.`,
      });
    }

    const normalizedUsername = requestedUsername.trim().toLowerCase();
    const tokenHash = hashToken(inviteCode);
    const invite = db.prepare(`
      SELECT organization,
             COALESCE(company_id, (
               SELECT id FROM companies WHERE name = hr_invites.organization COLLATE NOCASE
             )) AS companyId
      FROM hr_invites
      WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
    `).get(tokenHash, Date.now());
    if (!invite || !invite.companyId) {
      return res.status(400).json({ error: "This HR invitation is invalid, expired, or already used." });
    }
    if (db.prepare("SELECT 1 FROM users WHERE username = ? COLLATE NOCASE").get(normalizedUsername)) {
      return res.status(409).json({ error: "That username is already taken." });
    }

    const uid = randomUUID();
    const timestamp = new Date().toISOString();
    const passwordHash = await hashPassword(password);
    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(`
        INSERT INTO users (
          id, username, email, password_hash, display_name, role, organization, company_id, created_at, updated_at
        ) VALUES (?, ?, NULL, ?, ?, 'hr', ?, ?, ?, ?)
      `).run(uid, normalizedUsername, passwordHash, normalizedUsername, invite.organization, invite.companyId, timestamp, timestamp);
      const claimed = db.prepare(`
        UPDATE hr_invites SET used_at = ?, used_by = ?
        WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
      `).run(timestamp, uid, tokenHash, Date.now());
      if (claimed.changes !== 1) {
        db.exec("ROLLBACK");
        return res.status(400).json({ error: "This HR invitation is invalid, expired, or already used." });
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      if (error.message.includes("UNIQUE constraint failed: users.username")) {
        return res.status(409).json({ error: "That username is already taken." });
      }
      throw error;
    }

    return res.status(201).json({
      uid,
      username: normalizedUsername,
      email: null,
      displayName: normalizedUsername,
      role: "hr",
      organization: invite.organization,
      companyId: invite.companyId,
    });
  }));

  const handleLogin = async (req, res, requiredRole = null) => {
    const body = req.body || {};
    const identity = body.email !== undefined ? body.email : body.username;
    if (
      (!isValidEmail(identity) && !isValidUsername(identity)) ||
      typeof body.password !== "string" ||
      body.password.length === 0
    ) {
      return res.status(400).json({ error: "A valid username or email address and password are required." });
    }

    const user = identity.includes("@")
      ? db.prepare(`
        SELECT id AS uid, username, email, display_name AS displayName, role,
               organization, company_id AS companyId, password_hash AS passwordHash
        FROM users WHERE email = ? COLLATE NOCASE AND is_active = 1
      `).get(identity.trim())
      : db.prepare(`
        SELECT id AS uid, username, email, display_name AS displayName, role,
               organization, company_id AS companyId, password_hash AS passwordHash
        FROM users WHERE username = ? COLLATE NOCASE AND is_active = 1
      `).get(identity.trim());
    const passwordMatches = user ? await verifyPassword(body.password, user.passwordHash) : false;
    if (!user || !passwordMatches || (requiredRole && user.role !== requiredRole)) {
      return res.status(401).json({ error: "Invalid username/email or password." });
    }

    const tokens = issueTokens(db, user.uid);
    setAuthCookies(res, tokens);
    res.set("Cache-Control", "no-store");
    return res.json({
      uid: user.uid,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      organization: user.organization,
      companyId: user.companyId,
    });
  };

  app.post("/api/auth/login", loginLimiter, asyncRoute((req, res) => handleLogin(req, res, "user")));
  app.post("/api/auth/admin-login", loginLimiter, asyncRoute((req, res) => handleLogin(req, res, "admin")));
  app.post("/api/auth/hr-login", loginLimiter, asyncRoute((req, res) => handleLogin(req, res, "hr")));

  app.post("/api/auth/refresh", refreshLimiter, (req, res) => {
    const refreshToken = readCookie(req, "trackintern_refresh");
    if (!refreshToken || refreshToken.length > 512) {
      return res.status(401).json({ error: "A valid refresh token is required. Sign in again." });
    }
    const refreshed = rotateRefreshToken(db, refreshToken);
    if (!refreshed) {
      return res.status(401).json({ error: "Refresh token is invalid or expired. Sign in again." });
    }
    setAuthCookies(res, refreshed.tokens);
    res.set("Cache-Control", "no-store");
    return res.json(refreshed.user);
  });

  app.post("/api/auth/logout", (req, res) => {
    const accessToken = requestAccessToken(req);
    const refreshToken = readCookie(req, "trackintern_refresh");
    revokeSession(db, accessToken, refreshToken);
    clearAuthCookies(res);
    return res.status(204).end();
  });

  app.get("/api/auth/me", requireAuth, (req, res) => {
    res.set("Cache-Control", "no-store");
    return res.json({
    uid: req.user.uid,
    username: req.user.username,
    email: req.user.email,
    displayName: req.user.displayName,
    role: req.user.role,
    organization: req.user.organization,
    companyId: req.user.companyId,
    createdAt: req.user.createdAt,
    });
  });

  app.get("/api/users", requireAuth, (req, res) => {
    const limit = readLimit(req, res);
    if (limit === null) return;
    const users = db.prepare(`
      SELECT id AS uid, username, display_name AS displayName, role,
             created_at AS createdAt, updated_at AS updatedAt
      FROM users
      WHERE role NOT IN ('admin', 'hr')
      ORDER BY username LIMIT ?
    `).all(limit);
    return res.json({ users });
  });

  app.get("/api/admin/users", requireAuth, requireAdmin, (req, res) => {
    const limit = readLimit(req, res);
    if (limit === null) return;
    const users = db.prepare(`
      SELECT u.id AS uid, u.username, u.display_name AS displayName,
             u.created_at AS createdAt, u.is_active AS isActive,
             (SELECT COUNT(*) FROM applications a WHERE a.user_id = u.id) AS applicationCount,
             (SELECT COUNT(*) FROM attendance at WHERE at.user_id = u.id) AS attendanceCount,
             (SELECT COUNT(*) FROM conversations c
              WHERE c.participant_a = u.id OR c.participant_b = u.id) AS conversationCount
      FROM users u
      WHERE u.role = 'user'
      ORDER BY u.created_at DESC, u.username
      LIMIT ?
    `).all(limit).map((user) => ({ ...user, isActive: Boolean(user.isActive) }));
    return res.json({ users });
  });

  app.patch("/api/admin/users/:uid", requireAuth, requireAdmin, (req, res) => {
    if (!isValidDocumentId(req.params.uid)) {
      return res.status(400).json({ error: "A valid user ID is required." });
    }
    if (!req.body || Object.keys(req.body).length !== 1 || typeof req.body.isActive !== "boolean") {
      return res.status(400).json({ error: "isActive must be a boolean." });
    }
    const user = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'user'").get(req.params.uid);
    if (!user) return res.status(404).json({ error: "Intern account not found." });
    db.prepare("UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?")
      .run(Number(req.body.isActive), new Date().toISOString(), req.params.uid);
    if (!req.body.isActive) {
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(req.params.uid);
    }
    return res.json({ uid: req.params.uid, isActive: req.body.isActive });
  });

  app.delete("/api/admin/users/:uid", requireAuth, requireAdmin, (req, res) => {
    if (!isValidDocumentId(req.params.uid)) {
      return res.status(400).json({ error: "A valid user ID is required." });
    }
    const user = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'user'").get(req.params.uid);
    if (!user) return res.status(404).json({ error: "Intern account not found." });
    const activity = db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM applications WHERE user_id = ?) AS applications,
        (SELECT COUNT(*) FROM attendance WHERE user_id = ?) AS attendance,
        (SELECT COUNT(*) FROM conversations
         WHERE participant_a = ? OR participant_b = ?) AS conversations
    `).get(req.params.uid, req.params.uid, req.params.uid, req.params.uid);
    if (activity.applications || activity.attendance || activity.conversations) {
      return res.status(409).json({
        error: "This account has linked activity. Deactivate it instead of permanently deleting it.",
        activity,
      });
    }
    db.prepare("DELETE FROM users WHERE id = ?").run(req.params.uid);
    return res.status(204).end();
  });

  app.get("/api/directory", requireAuth, (req, res) => {
    const limit = readLimit(req, res);
    if (limit === null) return;
    const users = db.prepare(`
      SELECT id AS uid, username, display_name AS displayName
      FROM users
      WHERE id <> ? AND role NOT IN ('admin', 'hr')
      ORDER BY username
      LIMIT ?
    `).all(req.user.uid, limit);
    return res.json({ users });
  });

  app.get("/api/users/:uid", requireAuth, (req, res) => {
    if (req.user.uid !== req.params.uid && req.user.role !== "admin") {
      return res.status(403).json({ error: "You may only view your own profile." });
    }
    const profile = db.prepare(`
      SELECT id AS uid, username, display_name AS displayName, role,
             created_at AS createdAt, updated_at AS updatedAt
      FROM users WHERE id = ?
    `).get(req.params.uid);
    if (!profile) return res.status(404).json({ error: "User profile not found." });
    return res.json(profile);
  });

  app.patch("/api/users/:uid", requireAuth, (req, res) => {
    if (req.user.uid !== req.params.uid && req.user.role !== "admin") {
      return res.status(403).json({ error: "You may only update your own profile." });
    }
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ error: "A JSON object is required." });
    }
    const fields = Object.keys(body);
    if (fields.some((field) => field !== "displayName") || fields.length === 0) {
      return res.status(400).json({ error: "Only displayName may be updated." });
    }
    if (typeof body.displayName !== "string" || body.displayName.trim().length > 100) {
      return res.status(400).json({ error: "displayName must be a string of at most 100 characters." });
    }
    const result = db.prepare("UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?")
      .run(body.displayName.trim(), new Date().toISOString(), req.params.uid);
    if (result.changes === 0) return res.status(404).json({ error: "User profile not found." });
    const profile = db.prepare(`
      SELECT id AS uid, username, display_name AS displayName, role,
             created_at AS createdAt, updated_at AS updatedAt
      FROM users WHERE id = ?
    `).get(req.params.uid);
    return res.json(profile);
  });

  const companyQuery = `
    SELECT c.id, c.name, c.status, c.created_at AS createdAt, c.updated_at AS updatedAt,
           (SELECT COUNT(*) FROM internships i WHERE i.company_id = c.id) AS jobCount,
           (SELECT COUNT(*) FROM users u WHERE u.company_id = c.id AND u.role = 'hr') AS hrCount,
           (SELECT COUNT(*) FROM hr_invites h WHERE h.company_id = c.id) AS inviteCount,
           (SELECT COUNT(*) FROM applications a WHERE a.company_id = c.id) AS applicationCount
    FROM companies c
  `;

  app.get("/api/admin/companies", requireAuth, requireAdmin, (req, res) => {
    const limit = readLimit(req, res);
    if (limit === null) return;
    const rows = db.prepare(`${companyQuery} ORDER BY c.name LIMIT ?`).all(limit);
    return res.json({ companies: rows.map(companyRecord) });
  });

  app.post("/api/admin/companies", requireAuth, requireAdmin, (req, res) => {
    const body = req.body;
    if (
      !body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((field) => field !== "name") ||
      typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 150
    ) {
      return res.status(400).json({ error: "name must be a non-empty string of at most 150 characters." });
    }
    const name = body.name.trim();
    const id = randomUUID();
    const timestamp = new Date().toISOString();
    try {
      db.prepare(`
        INSERT INTO companies (id, name, status, created_at, updated_at)
        VALUES (?, ?, 'active', ?, ?)
      `).run(id, name, timestamp, timestamp);
    } catch (error) {
      if (error.message.includes("UNIQUE constraint failed: companies.name")) {
        return res.status(409).json({ error: "A company with that name already exists." });
      }
      throw error;
    }
    const row = db.prepare(`${companyQuery} WHERE c.id = ?`).get(id);
    return res.status(201).json(companyRecord(row));
  });

  app.patch("/api/admin/companies/:id", requireAuth, requireAdmin, requireDocumentId, (req, res) => {
    const body = req.body;
    if (
      !body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).length !== 1 || !["active", "archived"].includes(body.status)
    ) {
      return res.status(400).json({ error: "status must be active or archived." });
    }
    const result = db.prepare("UPDATE companies SET status = ?, updated_at = ? WHERE id = ?")
      .run(body.status, new Date().toISOString(), req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: "Company not found." });
    if (body.status === "archived") {
      db.prepare("UPDATE internships SET status = 'closed', updated_at = ? WHERE company_id = ? AND status = 'open'")
        .run(new Date().toISOString(), req.params.id);
    }
    const row = db.prepare(`${companyQuery} WHERE c.id = ?`).get(req.params.id);
    return res.json(companyRecord(row));
  });

  app.delete("/api/admin/companies/:id", requireAuth, requireAdmin, requireDocumentId, (req, res) => {
    const company = db.prepare(`${companyQuery} WHERE c.id = ?`).get(req.params.id);
    if (!company) return res.status(404).json({ error: "Company not found." });
    if (company.jobCount || company.hrCount || company.inviteCount || company.applicationCount) {
      return res.status(409).json({
        error: "This company has linked jobs, HR accounts, invitations, or applications. Archive it instead.",
      });
    }
    db.prepare("DELETE FROM companies WHERE id = ?").run(req.params.id);
    return res.status(204).end();
  });

  app.get("/api/categories", requireAuth, (req, res) => {
    const limit = readLimit(req, res);
    if (limit === null) return;
    const rows = db.prepare(`
      SELECT id, name, description, created_by AS createdBy,
             created_at AS createdAt, updated_at AS updatedAt
      FROM categories ORDER BY name LIMIT ?
    `).all(limit);
    return res.json({ categories: rows.map(categoryRecord) });
  });

  app.post("/api/categories", requireAuth, requireAdmin, (req, res) => {
    const validated = validateCategory(req.body);
    if (validated.error) return res.status(400).json({ error: validated.error });
    const id = randomUUID();
    const timestamp = new Date().toISOString();
    db.prepare(`
      INSERT INTO categories (id, name, description, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, validated.value.name, validated.value.description || "", req.user.uid, timestamp, timestamp);
    const row = db.prepare(`
      SELECT id, name, description, created_by AS createdBy,
             created_at AS createdAt, updated_at AS updatedAt
      FROM categories WHERE id = ?
    `).get(id);
    return res.status(201).json(categoryRecord(row));
  });

  app.patch("/api/categories/:id", requireAuth, requireAdmin, requireDocumentId, (req, res) => {
    const validated = validateCategory(req.body, true);
    if (validated.error) return res.status(400).json({ error: validated.error });
    const existing = db.prepare("SELECT id FROM categories WHERE id = ?").get(req.params.id);
    if (!existing) return res.status(404).json({ error: "Category not found." });
    updateRecord(db, "categories", req.params.id, validated.value, categoryColumns, { updated_at: new Date().toISOString() });
    const row = db.prepare(`
      SELECT id, name, description, created_by AS createdBy,
             created_at AS createdAt, updated_at AS updatedAt
      FROM categories WHERE id = ?
    `).get(req.params.id);
    return res.json(categoryRecord(row));
  });

  app.delete("/api/categories/:id", requireAuth, requireAdmin, requireDocumentId, (req, res) => {
    const existing = db.prepare("SELECT id FROM categories WHERE id = ?").get(req.params.id);
    if (!existing) return res.status(404).json({ error: "Category not found." });
    const linked = db.prepare("SELECT 1 FROM internships WHERE category_id = ? LIMIT 1").get(req.params.id);
    if (linked) {
      return res.status(409).json({ error: "Move or remove internships in this category before deleting it." });
    }
    db.prepare("DELETE FROM categories WHERE id = ?").run(req.params.id);
    return res.status(204).end();
  });

  app.get("/api/internships", requireAuth, (req, res) => {
    const limit = readLimit(req, res);
    if (limit === null) return;
    const isAdmin = req.user.role === "admin";
    const status = req.query.status;
    if (!isAdmin && status && status !== "open") {
      return res.status(403).json({ error: "Only administrators may view closed internships." });
    }
    if (status && status !== "all" && !["open", "closed"].includes(status)) {
      return res.status(400).json({ error: "status must be open, closed, or all." });
    }

    const clauses = [];
    const values = [];
    if (!isAdmin || (status && status !== "all")) {
      clauses.push("i.status = ?");
      values.push(isAdmin ? status || "open" : "open");
    }
    if (req.query.categoryId) {
      clauses.push("i.category_id = ?");
      values.push(String(req.query.categoryId));
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = db.prepare(`
      SELECT i.id, i.title, i.organization, i.company_id AS companyId,
             i.category_id AS categoryId, c.name AS category, i.description, i.location,
             i.requirements, i.application_url AS applicationUrl, i.deadline, i.status,
             i.created_by AS createdBy, i.created_at AS createdAt, i.updated_at AS updatedAt
      FROM internships i
      JOIN categories c ON c.id = i.category_id
      ${where}
      ORDER BY i.created_at DESC LIMIT ?
    `).all(...values, limit);
    return res.json({ internships: rows.map(internshipRecord) });
  });

  app.post("/api/internships", requireAuth, requireAdmin, (req, res) => {
    const validated = validateInternship(req.body);
    if (validated.error) return res.status(400).json({ error: validated.error });
    const category = db.prepare("SELECT id FROM categories WHERE id = ?").get(validated.value.categoryId);
    if (!category) return res.status(400).json({ error: "categoryId must refer to an existing category." });
    const company = findOrCreateActiveCompany(db, validated.value.organization);
    if (!company) return res.status(409).json({ error: "Archived companies cannot be used for new jobs." });
    const id = randomUUID();
    const timestamp = new Date().toISOString();
    const value = validated.value;
    db.prepare(`
      INSERT INTO internships (
        id, title, organization, company_id, category_id, description, location, requirements,
        application_url, deadline, status, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      value.title,
      company.name,
      company.id,
      value.categoryId,
      value.description,
      value.location || "",
      JSON.stringify(value.requirements || []),
      value.applicationUrl || null,
      value.deadline || null,
      value.status,
      req.user.uid,
      timestamp,
      timestamp
    );
    const row = db.prepare(`
      SELECT i.id, i.title, i.organization, i.company_id AS companyId,
             i.category_id AS categoryId, c.name AS category, i.description, i.location,
             i.requirements, i.application_url AS applicationUrl, i.deadline, i.status,
             i.created_by AS createdBy, i.created_at AS createdAt, i.updated_at AS updatedAt
      FROM internships i JOIN categories c ON c.id = i.category_id WHERE i.id = ?
    `).get(id);
    return res.status(201).json(internshipRecord(row));
  });

  app.get("/api/internships/:id", requireAuth, requireDocumentId, (req, res) => {
    const row = db.prepare(`
      SELECT i.id, i.title, i.organization, i.company_id AS companyId,
             i.category_id AS categoryId, c.name AS category, i.description, i.location,
             i.requirements, i.application_url AS applicationUrl, i.deadline, i.status,
             i.created_by AS createdBy, i.created_at AS createdAt, i.updated_at AS updatedAt
      FROM internships i JOIN categories c ON c.id = i.category_id WHERE i.id = ?
    `).get(req.params.id);
    if (!row || (req.user.role !== "admin" && row.status !== "open")) {
      return res.status(404).json({ error: "Internship not found." });
    }
    return res.json(internshipRecord(row));
  });

  app.get("/api/applications", requireAuth, (req, res) => {
    const limit = readLimit(req, res);
    if (limit === null) return;
    const parsedOffset = parseOffset(req.query.offset);
    if (parsedOffset.error) {
      return res.status(400).json({ error: parsedOffset.error });
    }

    const scopeClauses = [];
    const scopeValues = [];
    if (req.user.role === "user") {
      scopeClauses.push("a.user_id = ?");
      scopeValues.push(req.user.uid);
    } else if (req.user.role === "hr") {
      if (!req.user.companyId) {
        return res.status(403).json({ error: "This HR account is not assigned to a company." });
      }
      scopeClauses.push("a.company_id = ?");
      scopeValues.push(req.user.companyId);
    } else if (req.user.role !== "admin") {
      return res.status(403).json({ error: "You may not view applications." });
    }
    const scopeWhere = scopeClauses.length ? `WHERE ${scopeClauses.join(" AND ")}` : "";
    const clauses = [...scopeClauses];
    const values = [...scopeValues];
    if (req.query.status !== undefined) {
      if (!applicationStatuses.includes(req.query.status)) {
        return res.status(400).json({ error: "status is not a valid application status." });
      }
      clauses.push("a.status = ?");
      values.push(req.query.status);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const total = db.prepare(`SELECT COUNT(*) AS count FROM applications a ${where}`).get(...values).count;
    const counts = Object.fromEntries(applicationStatuses.map((status) => [status, 0]));
    const countRows = db.prepare(`
      SELECT a.status, COUNT(*) AS count
      FROM applications a
      ${scopeWhere}
      GROUP BY a.status
    `).all(...scopeValues);
    for (const row of countRows) counts[row.status] = row.count;

    const rows = db.prepare(`
      SELECT a.id, a.user_id AS userId, u.username, u.display_name AS displayName,
             a.internship_id AS internshipId, a.internship_title AS internshipTitle,
             a.organization, a.category, a.status,
             a.resume_storage_key AS resumeStorageKey,
             a.applied_at AS appliedAt, a.updated_at AS updatedAt
      FROM applications a
      JOIN users u ON u.id = a.user_id
      ${where}
      ORDER BY a.applied_at DESC, a.id
      LIMIT ? OFFSET ?
    `).all(...values, limit, parsedOffset.value);

    return res.json({
      applications: rows.map(applicationRecord),
      total,
      counts,
      limit,
      offset: parsedOffset.value,
    });
  });

  app.post("/api/applications", requireAuth, parseResumeUpload, asyncRoute(async (req, res) => {
    if (req.user.role !== "user") {
      return res.status(403).json({ error: "Only student accounts may apply to internships." });
    }
    const validated = validateApplication(req.body);
    if (validated.error) {
      return res.status(400).json({ error: validated.error });
    }

    const internship = db.prepare(`
      SELECT i.id, i.title, i.organization, i.company_id AS companyId, c.name AS category, i.status
      FROM internships i
      JOIN categories c ON c.id = i.category_id
      WHERE i.id = ?
    `).get(validated.value.internshipId);
    const listing = internship;

    if (!listing) {
      return res.status(404).json({ error: "Internship not found." });
    }
    if (listing.status !== "open") {
      return res.status(409).json({ error: "This internship is no longer accepting applications." });
    }

    const resume = req.file;
    if (resume && !isValidResumeContent(resume)) {
      return res.status(400).json({ error: "Resume contents do not match a supported PDF, DOC, or DOCX file." });
    }

    const now = new Date().toISOString();
    const applicationId = randomUUID();
    let resumeStorageKey = null;
    let resumeStoragePath = null;
    let keepResumeFile = false;
    try {
      if (resume) {
        const extension = path.extname(resume.originalname).toLowerCase();
        resumeStorageKey = `${randomUUID()}${extension}`;
        resumeStoragePath = path.join(resumeDirectory, resumeStorageKey);
        await fs.promises.mkdir(resumeDirectory, { recursive: true, mode: 0o700 });
        await fs.promises.writeFile(resumeStoragePath, resume.buffer, { flag: "wx", mode: 0o600 });
      }

      const result = db.prepare(`
        INSERT INTO applications (
          id, user_id, internship_id, internship_title, organization, company_id, category,
          status, resume_storage_key, resume_file_name, resume_mime_type, resume_size,
          applied_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Applied', ?, ?, ?, ?, ?, ?)
        ON CONFLICT (user_id, internship_id) DO NOTHING
      `).run(
        applicationId,
        req.user.uid,
        listing.id,
        listing.title,
        listing.organization,
        listing.companyId,
        listing.category,
        resumeStorageKey,
        resume ? safeResumeFileName(resume.originalname, path.extname(resume.originalname).toLowerCase()) : null,
        resume?.mimetype || null,
        resume?.size || null,
        now,
        now
      );
      if (result.changes === 0) {
        return res.status(409).json({ error: "You have already applied to this internship." });
      }

      keepResumeFile = true;
      const row = db.prepare(`
        SELECT a.id, a.user_id AS userId, u.username, u.display_name AS displayName,
               a.internship_id AS internshipId, a.internship_title AS internshipTitle,
               a.organization, a.category, a.status,
               a.resume_storage_key AS resumeStorageKey,
               a.applied_at AS appliedAt, a.updated_at AS updatedAt
        FROM applications a
        JOIN users u ON u.id = a.user_id
        WHERE a.id = ?
      `).get(applicationId);
      return res.status(201).json(applicationRecord(row));
    } finally {
      if (resumeStoragePath && !keepResumeFile) {
        try {
          await fs.promises.unlink(resumeStoragePath);
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
        }
      }
    }
  }));

  app.get("/api/applications/:id/resume", requireAuth, requireDocumentId, (req, res, next) => {
    if (req.user.role !== "user" && req.user.role !== "hr") {
      return res.status(403).json({ error: "Resume access is not available for this account." });
    }
    const application = db.prepare(`
      SELECT user_id AS userId, company_id AS companyId,
             resume_storage_key AS resumeStorageKey, resume_file_name AS resumeFileName
      FROM applications WHERE id = ?
    `).get(req.params.id);
    if (!application || !application.resumeStorageKey) {
      return res.status(404).json({ error: "Resume not found." });
    }
    const isOwner = req.user.role === "user" && application.userId === req.user.uid;
    const isAssignedHR = req.user.role === "hr" &&
      application.companyId === req.user.companyId;
    if (!isOwner && !isAssignedHR) {
      return res.status(404).json({ error: "Resume not found." });
    }

    const storageKey = path.basename(application.resumeStorageKey);
    const filePath = path.join(resumeDirectory, storageKey);
    return res.download(filePath, application.resumeFileName || "resume", (error) => {
      if (error && res.headersSent) return next(error);
      if (error) {
        return res.status(error.code === "ENOENT" ? 404 : 500).json({
          error: error.code === "ENOENT" ? "Resume file not found." : "Unable to provide the resume.",
        });
      }
      return undefined;
    });
  });

  app.patch("/api/applications/:id", requireAuth, requireApplicationManager, requireDocumentId, (req, res) => {
    const validated = validateApplication(req.body, true);
    if (validated.error) {
      return res.status(400).json({ error: validated.error });
    }
    const existing = db.prepare("SELECT id, company_id AS companyId FROM applications WHERE id = ?").get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Application not found." });
    }
    if (
      req.user.role === "hr" &&
      existing.companyId !== req.user.companyId
    ) {
      return res.status(404).json({ error: "Application not found." });
    }
    db.prepare("UPDATE applications SET status = ?, updated_at = ? WHERE id = ?")
      .run(validated.value.status, new Date().toISOString(), req.params.id);
    const row = db.prepare(`
      SELECT a.id, a.user_id AS userId, u.username, u.display_name AS displayName,
             a.internship_id AS internshipId, a.internship_title AS internshipTitle,
             a.organization, a.category, a.status,
             a.resume_storage_key AS resumeStorageKey,
             a.applied_at AS appliedAt, a.updated_at AS updatedAt
      FROM applications a
      JOIN users u ON u.id = a.user_id
      WHERE a.id = ?
    `).get(req.params.id);
    return res.json(applicationRecord(row));
  });

  app.patch("/api/internships/:id", requireAuth, requireAdmin, requireDocumentId, (req, res) => {
    const validated = validateInternship(req.body, true);
    if (validated.error) return res.status(400).json({ error: validated.error });
    const existing = db.prepare("SELECT id, company_id AS companyId FROM internships WHERE id = ?").get(req.params.id);
    if (!existing) return res.status(404).json({ error: "Internship not found." });
    if (validated.value.categoryId) {
      const category = db.prepare("SELECT id FROM categories WHERE id = ?").get(validated.value.categoryId);
      if (!category) return res.status(400).json({ error: "categoryId must refer to an existing category." });
    }
    const fields = { ...validated.value };
    if (fields.organization) {
      const company = findOrCreateActiveCompany(db, fields.organization);
      if (!company) return res.status(400).json({ error: "organization must match an active company." });
      fields.organization = company.name;
      fields.companyId = company.id;
    } else if (fields.status === "open") {
      const company = db.prepare("SELECT status FROM companies WHERE id = ?").get(existing.companyId);
      if (!company || company.status !== "active") {
        return res.status(409).json({ error: "An internship cannot be opened while its company is archived." });
      }
    }
    if (fields.requirements) fields.requirements = JSON.stringify(fields.requirements);
    updateRecord(db, "internships", req.params.id, fields, internshipColumns, { updated_at: new Date().toISOString() });
    const row = db.prepare(`
      SELECT i.id, i.title, i.organization, i.company_id AS companyId,
             i.category_id AS categoryId, c.name AS category, i.description, i.location,
             i.requirements, i.application_url AS applicationUrl, i.deadline, i.status,
             i.created_by AS createdBy, i.created_at AS createdAt, i.updated_at AS updatedAt
      FROM internships i JOIN categories c ON c.id = i.category_id WHERE i.id = ?
    `).get(req.params.id);
    return res.json(internshipRecord(row));
  });

  app.delete("/api/internships/:id", requireAuth, requireAdmin, requireDocumentId, (req, res) => {
    const existing = db.prepare("SELECT id FROM internships WHERE id = ?").get(req.params.id);
    if (!existing) return res.status(404).json({ error: "Internship not found." });
    const applications = db.prepare("SELECT COUNT(*) AS count FROM applications WHERE internship_id = ?")
      .get(req.params.id).count;
    if (applications) {
      db.prepare("UPDATE internships SET status = 'closed', updated_at = ? WHERE id = ?")
        .run(new Date().toISOString(), req.params.id);
      return res.json({ archived: true, applicationCount: applications });
    }
    const result = db.prepare("DELETE FROM internships WHERE id = ?").run(req.params.id);
    return res.status(204).end();
  });

  app.get("/api/attendance", requireAuth, (req, res) => {
    const limit = readLimit(req, res);
    if (limit === null) return;
    const parsedOffset = parseOffset(req.query.offset);
    if (parsedOffset.error) {
      return res.status(400).json({ error: parsedOffset.error });
    }
    if (req.query.date && !isValidDate(String(req.query.date))) {
      return res.status(400).json({ error: "date must use YYYY-MM-DD format." });
    }
    if (req.query.month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(req.query.month))) {
      return res.status(400).json({ error: "month must use YYYY-MM format." });
    }
    if (req.query.date && req.query.month) {
      return res.status(400).json({ error: "date and month filters cannot be used together." });
    }
    const clauses = [];
    const values = [];
    if (req.user.role !== "admin") {
      if (req.query.userId && req.query.userId !== req.user.uid) {
        return res.status(403).json({ error: "You may only view your own attendance." });
      }
      clauses.push("user_id = ?");
      values.push(req.user.uid);
    } else if (req.query.userId) {
      clauses.push("user_id = ?");
      values.push(String(req.query.userId));
    }
    if (req.query.date) {
      clauses.push("date = ?");
      values.push(String(req.query.date));
    }
    if (req.query.month) {
      clauses.push("a.date LIKE ?");
      values.push(`${String(req.query.month)}-%`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const total = db.prepare(`SELECT COUNT(*) AS count FROM attendance a ${where}`).get(...values).count;
    const rows = db.prepare(`
      SELECT a.id, a.user_id AS userId, u.username, u.display_name AS displayName,
             a.date, a.status, a.note, a.created_by AS createdBy,
             a.created_at AS createdAt, a.updated_at AS updatedAt
      FROM attendance a
      JOIN users u ON u.id = a.user_id
      ${where}
      ORDER BY a.date DESC, a.id
      LIMIT ? OFFSET ?
    `).all(...values, limit, parsedOffset.value);
    return res.json({
      attendance: rows.map(attendanceRecord),
      total,
      limit,
      offset: parsedOffset.value,
    });
  });

  app.post("/api/attendance", requireAuth, (req, res) => {
    const body = req.body || {};
    if (req.user.role !== "admin" && body.userId !== undefined && body.userId !== req.user.uid) {
      return res.status(403).json({ error: "You may only submit your own attendance." });
    }
    if (req.user.role !== "admin" && body.status !== undefined && body.status !== "present") {
      return res.status(400).json({ error: "You may only submit attendance with status present." });
    }
    const validated = validateAttendance(
      req.user.role === "admin" ? body : { ...body, userId: req.user.uid }
    );
    if (validated.error) return res.status(400).json({ error: validated.error });
    const user = db.prepare("SELECT id FROM users WHERE id = ?").get(validated.value.userId);
    if (!user) return res.status(404).json({ error: "User not found." });

    const id = attendanceIdFor(validated.value.userId, validated.value.date);
    const timestamp = new Date().toISOString();
    try {
      db.prepare(`
        INSERT INTO attendance (id, user_id, date, status, note, created_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        validated.value.userId,
        validated.value.date,
        validated.value.status,
        validated.value.note || "",
        req.user.uid,
        timestamp,
        timestamp
      );
    } catch (error) {
      if (error.message.includes("UNIQUE constraint failed: attendance.user_id, attendance.date")) {
        return res.status(409).json({ error: "Attendance is already recorded for that user and date." });
      }
      throw error;
    }
    const row = db.prepare(`
      SELECT id, user_id AS userId, date, status, note, created_by AS createdBy,
             created_at AS createdAt, updated_at AS updatedAt
      FROM attendance WHERE id = ?
    `).get(id);
    return res.status(201).json(attendanceRecord(row));
  });

  app.get("/api/attendance/:id", requireAuth, requireDocumentId, (req, res) => {
    const row = db.prepare(`
      SELECT id, user_id AS userId, date, status, note, created_by AS createdBy,
             created_at AS createdAt, updated_at AS updatedAt
      FROM attendance WHERE id = ?
    `).get(req.params.id);
    if (!row) return res.status(404).json({ error: "Attendance record not found." });
    if (req.user.role !== "admin" && row.userId !== req.user.uid) {
      return res.status(403).json({ error: "You may only view your own attendance." });
    }
    return res.json(attendanceRecord(row));
  });

  app.patch("/api/attendance/:id", requireAuth, requireAdmin, requireDocumentId, (req, res) => {
    const validated = validateAttendance(req.body, true);
    if (validated.error) return res.status(400).json({ error: validated.error });
    if (validated.value.userId !== undefined || validated.value.date !== undefined) {
      return res.status(400).json({ error: "Attendance userId and date cannot be changed." });
    }
    const existing = db.prepare("SELECT id FROM attendance WHERE id = ?").get(req.params.id);
    if (!existing) return res.status(404).json({ error: "Attendance record not found." });
    updateRecord(db, "attendance", req.params.id, validated.value, { status: "status", note: "note" }, {
      updated_at: new Date().toISOString(),
    });
    const row = db.prepare(`
      SELECT id, user_id AS userId, date, status, note, created_by AS createdBy,
             created_at AS createdAt, updated_at AS updatedAt
      FROM attendance WHERE id = ?
    `).get(req.params.id);
    return res.json(attendanceRecord(row));
  });

  app.delete("/api/attendance/:id", requireAuth, requireAdmin, requireDocumentId, (req, res) => {
    const result = db.prepare("DELETE FROM attendance WHERE id = ?").run(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: "Attendance record not found." });
    return res.status(204).end();
  });

  app.get("/api/conversations", requireAuth, (req, res) => {
    const limit = readLimit(req, res);
    if (limit === null) return;
    const rows = db.prepare(`
      SELECT id, participant_a AS participantA, participant_b AS participantB,
             created_at AS createdAt, updated_at AS updatedAt,
             last_message_text AS lastMessageText, last_message_at AS lastMessageAt,
             last_message_sender_id AS lastMessageSenderId
      FROM conversations
      WHERE participant_a = ? OR participant_b = ?
      ORDER BY COALESCE(last_message_at, created_at) DESC LIMIT ?
    `).all(req.user.uid, req.user.uid, limit);
    return res.json({ conversations: rows.map(conversationRecord) });
  });

  app.post("/api/conversations", requireAuth, (req, res) => {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => key !== "recipientUid")) {
      return res.status(400).json({ error: "A JSON object containing recipientUid is required." });
    }
    if (!isValidDocumentId(body.recipientUid)) {
      return res.status(400).json({ error: "recipientUid must be a valid user ID." });
    }
    if (body.recipientUid === req.user.uid) {
      return res.status(400).json({ error: "You cannot start a conversation with yourself." });
    }
    const recipient = db.prepare("SELECT id FROM users WHERE id = ?").get(body.recipientUid);
    if (!recipient) return res.status(404).json({ error: "Recipient not found." });

    const [participantA, participantB] = [req.user.uid, body.recipientUid].sort();
    const id = conversationIdFor(participantA, participantB);
    const existing = db.prepare(`
      SELECT id, participant_a AS participantA, participant_b AS participantB,
             created_at AS createdAt, updated_at AS updatedAt,
             last_message_text AS lastMessageText, last_message_at AS lastMessageAt,
             last_message_sender_id AS lastMessageSenderId
      FROM conversations WHERE id = ?
    `).get(id);
    if (existing) return res.json(conversationRecord(existing));

    const timestamp = new Date().toISOString();
    db.prepare(`
      INSERT OR IGNORE INTO conversations (
        id, participant_a, participant_b, created_at, updated_at, last_message_text
      ) VALUES (?, ?, ?, ?, ?, '')
    `).run(id, participantA, participantB, timestamp, timestamp);
    const row = db.prepare(`
      SELECT id, participant_a AS participantA, participant_b AS participantB,
             created_at AS createdAt, updated_at AS updatedAt,
             last_message_text AS lastMessageText, last_message_at AS lastMessageAt,
             last_message_sender_id AS lastMessageSenderId
      FROM conversations WHERE id = ?
    `).get(id);
    return res.status(201).json(conversationRecord(row));
  });

  app.get("/api/conversations/:id/messages", requireAuth, requireDocumentId, (req, res) => {
    const limit = readLimit(req, res);
    if (limit === null) return;
    const conversation = db.prepare(`
      SELECT participant_a AS participantA, participant_b AS participantB
      FROM conversations WHERE id = ?
    `).get(req.params.id);
    if (!conversation) return res.status(404).json({ error: "Conversation not found." });
    if (![conversation.participantA, conversation.participantB].includes(req.user.uid)) {
      return res.status(403).json({ error: "You are not a participant in this conversation." });
    }
    const rows = db.prepare(`
      SELECT id, sender_id AS senderId, text, created_at AS createdAt
      FROM messages WHERE conversation_id = ?
      ORDER BY created_at DESC, id DESC LIMIT ?
    `).all(req.params.id, limit);
    return res.json({ messages: rows.reverse().map(messageRecord) });
  });

  app.post("/api/conversations/:id/messages", requireAuth, requireDocumentId, (req, res) => {
    const validated = validateMessage(req.body);
    if (validated.error) return res.status(400).json({ error: validated.error });
    const conversation = db.prepare(`
      SELECT participant_a AS participantA, participant_b AS participantB
      FROM conversations WHERE id = ?
    `).get(req.params.id);
    if (!conversation) return res.status(404).json({ error: "Conversation not found." });
    if (![conversation.participantA, conversation.participantB].includes(req.user.uid)) {
      return res.status(403).json({ error: "You are not a participant in this conversation." });
    }

    const id = randomUUID();
    const timestamp = new Date().toISOString();
    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(`
        INSERT INTO messages (id, conversation_id, sender_id, text, created_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(id, req.params.id, req.user.uid, validated.value.text, timestamp);
      db.prepare(`
        UPDATE conversations
        SET updated_at = ?, last_message_at = ?, last_message_text = ?, last_message_sender_id = ?
        WHERE id = ?
      `).run(timestamp, timestamp, validated.value.text.slice(0, 160), req.user.uid, req.params.id);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    return res.status(201).json(messageRecord({
      id,
      senderId: req.user.uid,
      text: validated.value.text,
      createdAt: timestamp,
    }));
  });

  app.use((req, res) => res.status(404).json({ error: "Endpoint not found." }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must contain valid JSON." });
    }
    if (error.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body is too large." });
    }
    console.error("Request failed:", error);
    return res.status(500).json({ error: "An unexpected server error occurred." });
  });

  return app;
}

module.exports = { createApp };
