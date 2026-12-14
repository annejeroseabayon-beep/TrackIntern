const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const { randomUUID } = require("crypto");

const SCHEMA_VERSION = 6;

const schema = `
  CREATE TABLE IF NOT EXISTS companies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS companies_status_idx ON companies(status);

  CREATE TABLE IF NOT EXISTS catalog_seed_state (
    seed_key TEXT PRIMARY KEY,
    seeded_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    email TEXT COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'hr')),
    organization TEXT,
    company_id TEXT REFERENCES companies(id),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique_idx
    ON users(email COLLATE NOCASE) WHERE email IS NOT NULL;

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    refresh_hash TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    refresh_expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);

  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS internships (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    organization TEXT NOT NULL,
    company_id TEXT REFERENCES companies(id),
    category_id TEXT NOT NULL REFERENCES categories(id),
    description TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    requirements TEXT NOT NULL DEFAULT '[]',
    application_url TEXT,
    deadline TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    created_by TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS internships_category_idx ON internships(category_id);
  CREATE INDEX IF NOT EXISTS internships_status_idx ON internships(status);

  CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    internship_id TEXT NOT NULL,
    internship_title TEXT NOT NULL,
    organization TEXT NOT NULL,
    company_id TEXT REFERENCES companies(id),
    category TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Applied'
      CHECK (status IN ('Applied', 'Under review', 'Accepted', 'Rejected')),
    resume_storage_key TEXT,
    resume_file_name TEXT,
    resume_mime_type TEXT,
    resume_size INTEGER,
    applied_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (user_id, internship_id)
  );
  CREATE INDEX IF NOT EXISTS applications_status_date_idx ON applications(status, applied_at);
  CREATE INDEX IF NOT EXISTS applications_user_date_idx ON applications(user_id, applied_at);

  CREATE TABLE IF NOT EXISTS hr_invites (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    organization TEXT NOT NULL,
    company_id TEXT REFERENCES companies(id),
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    used_at TEXT,
    used_by TEXT REFERENCES users(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS hr_invites_expiry_idx ON hr_invites(expires_at);

  CREATE TABLE IF NOT EXISTS attendance (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    date TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
    note TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (user_id, date)
  );
  CREATE INDEX IF NOT EXISTS attendance_date_idx ON attendance(date);

  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    participant_a TEXT NOT NULL REFERENCES users(id),
    participant_b TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_message_text TEXT NOT NULL DEFAULT '',
    last_message_at TEXT,
    last_message_sender_id TEXT REFERENCES users(id),
    UNIQUE (participant_a, participant_b),
    CHECK (participant_a < participant_b)
  );
  CREATE INDEX IF NOT EXISTS conversations_participant_a_idx ON conversations(participant_a);
  CREATE INDEX IF NOT EXISTS conversations_participant_b_idx ON conversations(participant_b);

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id TEXT NOT NULL REFERENCES users(id),
    text TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS messages_conversation_date_idx ON messages(conversation_id, created_at);
`;

function usernameFromLegacyEmail(email, userId, usedUsernames) {
  let base = String(email || "")
    .split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 30)
    .replace(/[._-]+$/g, "");

  if (!/^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/.test(base)) {
    base = `user${String(userId).replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase()}`;
  }

  let username = base;
  let suffix = 2;
  while (usedUsernames.has(username)) {
    const suffixText = String(suffix++);
    username = `${base.slice(0, 30 - suffixText.length).replace(/[._-]+$/g, "")}${suffixText}`;
  }
  usedUsernames.add(username);
  return username;
}

function migrateEmailUsersToUsernames(db) {
  const users = db.prepare(`
    SELECT id, email, password_hash, display_name, role, created_at, updated_at
    FROM users ORDER BY id
  `).all();
  const usedUsernames = new Set();
  db.exec("PRAGMA foreign_keys = OFF");
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(`
      CREATE TABLE users_v2 (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL COLLATE NOCASE UNIQUE,
        email TEXT COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    const insertUser = db.prepare(`
      INSERT INTO users_v2 (id, username, email, password_hash, display_name, role, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const user of users) {
      insertUser.run(
        user.id,
        usernameFromLegacyEmail(user.email, user.id, usedUsernames),
        user.email,
        user.password_hash,
        user.display_name,
        user.role,
        user.created_at,
        user.updated_at
      );
    }
    db.exec("DROP TABLE users");
    db.exec("ALTER TABLE users_v2 RENAME TO users");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  } finally {
    db.exec("PRAGMA foreign_keys = ON");
  }
  const violations = db.prepare("PRAGMA foreign_key_check").all();
  if (violations.length > 0) {
    throw new Error("Database migration found foreign-key violations.");
  }
}

function migrateUserRoles(db) {
  const usersTable = db.prepare("SELECT sql FROM sqlite_schema WHERE type = 'table' AND name = 'users'").get();
  if (!usersTable || usersTable.sql.includes("'hr'")) return;

  const columns = db.prepare("PRAGMA table_info(users)").all();
  const hasOrganization = columns.some((column) => column.name === "organization");
  db.exec("PRAGMA foreign_keys = OFF");
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(`
      CREATE TABLE users_v5 (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL COLLATE NOCASE UNIQUE,
        email TEXT COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'hr')),
        organization TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    db.exec(`
      INSERT INTO users_v5 (
        id, username, email, password_hash, display_name, role, organization, created_at, updated_at
      )
      SELECT id, username, email, password_hash, display_name, role,
             ${hasOrganization ? "organization" : "NULL"}, created_at, updated_at
      FROM users
    `);
    db.exec("DROP TABLE users");
    db.exec("ALTER TABLE users_v5 RENAME TO users");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  } finally {
    db.exec("PRAGMA foreign_keys = ON");
  }
  const violations = db.prepare("PRAGMA foreign_key_check").all();
  if (violations.length > 0) {
    throw new Error("Database migration found foreign-key violations.");
  }
}

function addColumnIfMissing(db, tableName, columnName, definition) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!columns.some((column) => column.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

function migrateCompanyLinks(db) {
  addColumnIfMissing(db, "users", "company_id", "TEXT REFERENCES companies(id)");
  addColumnIfMissing(db, "users", "is_active", "INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))");
  addColumnIfMissing(db, "internships", "company_id", "TEXT REFERENCES companies(id)");
  addColumnIfMissing(db, "applications", "company_id", "TEXT REFERENCES companies(id)");
  addColumnIfMissing(db, "hr_invites", "company_id", "TEXT REFERENCES companies(id)");

  const names = db.prepare(`
    SELECT organization AS name FROM users WHERE role = 'hr'
    UNION ALL SELECT organization AS name FROM internships
    UNION ALL SELECT organization AS name FROM applications
    UNION ALL SELECT organization AS name FROM hr_invites
  `).all();
  const now = new Date().toISOString();
  const insertCompany = db.prepare(`
    INSERT OR IGNORE INTO companies (id, name, status, created_at, updated_at)
    VALUES (?, ?, 'active', ?, ?)
  `);
  for (const { name } of names) {
    const normalizedName = String(name || "").trim();
    if (normalizedName) insertCompany.run(randomUUID(), normalizedName, now, now);
  }

  db.exec(`
    UPDATE users SET company_id = (
      SELECT id FROM companies WHERE name = TRIM(users.organization) COLLATE NOCASE
    ) WHERE role = 'hr' AND company_id IS NULL AND organization IS NOT NULL;
    UPDATE internships SET company_id = (
      SELECT id FROM companies WHERE name = TRIM(internships.organization) COLLATE NOCASE
    ) WHERE company_id IS NULL;
    UPDATE applications SET company_id = (
      SELECT id FROM companies WHERE name = TRIM(applications.organization) COLLATE NOCASE
    ) WHERE company_id IS NULL;
    UPDATE hr_invites SET company_id = (
      SELECT id FROM companies WHERE name = TRIM(hr_invites.organization) COLLATE NOCASE
    ) WHERE company_id IS NULL;
    CREATE INDEX IF NOT EXISTS users_company_idx ON users(company_id);
    CREATE INDEX IF NOT EXISTS internships_company_idx ON internships(company_id);
    CREATE INDEX IF NOT EXISTS applications_company_idx ON applications(company_id);
    CREATE INDEX IF NOT EXISTS hr_invites_company_idx ON hr_invites(company_id);
  `);
}

function openDatabase(databasePath = process.env.SQLITE_DATABASE_PATH || path.join(__dirname, "data", "trackintern.sqlite")) {
  if (databasePath !== ":memory:") {
    const resolvedPath = path.resolve(databasePath);
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
    try {
      const file = fs.openSync(resolvedPath, "wx", 0o600);
      fs.closeSync(file);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    if (process.platform !== "win32") fs.chmodSync(resolvedPath, 0o600);
  }

  const db = new DatabaseSync(databasePath);
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA busy_timeout = 5000");
  if (databasePath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL");
  }

  const { user_version: schemaVersion } = db.prepare("PRAGMA user_version").get();
  if (schemaVersion > SCHEMA_VERSION) {
    db.close();
    throw new Error(`Database schema version ${schemaVersion} is newer than this backend supports.`);
  }

  const hasUsersTable = db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'users'").get();
  const userColumns = hasUsersTable ? db.prepare("PRAGMA table_info(users)").all() : [];
  const hasEmailColumn = userColumns.some((column) => column.name === "email");
  const hasUsernameColumn = userColumns.some((column) => column.name === "username");
  if (hasEmailColumn && !hasUsernameColumn) {
    migrateEmailUsersToUsernames(db);
  } else if (hasUsersTable && !hasEmailColumn) {
    db.exec("ALTER TABLE users ADD COLUMN email TEXT COLLATE NOCASE");
  }
  migrateUserRoles(db);
  db.exec(schema);
  migrateCompanyLinks(db);
  const applicationColumns = db.prepare("PRAGMA table_info(applications)").all();
  const applicationColumnNames = new Set(applicationColumns.map((column) => column.name));
  if (!applicationColumnNames.has("resume_storage_key")) {
    db.exec("ALTER TABLE applications ADD COLUMN resume_storage_key TEXT");
  }
  if (!applicationColumnNames.has("resume_file_name")) {
    db.exec("ALTER TABLE applications ADD COLUMN resume_file_name TEXT");
  }
  if (!applicationColumnNames.has("resume_mime_type")) {
    db.exec("ALTER TABLE applications ADD COLUMN resume_mime_type TEXT");
  }
  if (!applicationColumnNames.has("resume_size")) {
    db.exec("ALTER TABLE applications ADD COLUMN resume_size INTEGER");
  }
  if (schemaVersion < SCHEMA_VERSION) {
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  }
  return db;
}

module.exports = { openDatabase };
