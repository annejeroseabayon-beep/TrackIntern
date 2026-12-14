const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const { createApp } = require("../app");
const { openDatabase } = require("../database");
const {
  backupDatabase,
  millisecondsUntilNextMidnight,
  pruneBackups,
  scheduleDailyBackups,
} = require("../scripts/backup");
const { hashToken } = require("../auth");

let db;
let server;
let baseUrl;
let user;
let admin;
let outsider;

function readSession(response, profile) {
  const setCookie = response.headers.get("set-cookie") || "";
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  const accessToken = setCookie.match(/(?:^|, )trackintern_access=([^;,]+)/)?.[1];
  const refreshToken = setCookie.match(/(?:^|, )trackintern_refresh=([^;,]+)/)?.[1];
  assert.ok(accessToken);
  assert.ok(refreshToken);
  return {
    ...profile,
    accessToken,
    refreshToken,
    cookieHeader: `trackintern_access=${accessToken}; trackintern_refresh=${refreshToken}`,
  };
}

async function postJson(path, body, session) {
  const headers = { "Content-Type": "application/json" };
  if (session) headers.Cookie = session.cookieHeader;
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

async function register(username, password = "password123") {
  const response = await postJson("/api/auth/register", { username, password });
  assert.equal(response.status, 201);
  return response.json();
}

async function login(username, password = "password123") {
  const response = await postJson("/api/auth/login", { username, password });
  assert.equal(response.status, 200);
  return readSession(response, await response.json());
}

test("starts an in-memory SQLite-backed API", async () => {
  db = await openDatabase(":memory:");
  server = createApp({ db }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  user = await register("person");
  admin = await (async () => {
    const response = await postJson("/api/auth/register", {
      username: "admin",
      password: "password123",
    });
    assert.equal(response.status, 201);
    return response.json();
  })();
  outsider = await register("outsider");
  db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(admin.uid);
  const expiredAt = Date.now() - 1000;
  db.prepare(`
    INSERT INTO sessions (token_hash, refresh_hash, user_id, expires_at, refresh_expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(hashToken("expired-access"), hashToken("expired-refresh"), user.uid, expiredAt, expiredAt, new Date(expiredAt).toISOString());
  user = await login("person");
  assert.equal(db.prepare("SELECT 1 FROM sessions WHERE refresh_hash = ?").get(hashToken("expired-refresh")), undefined);
  admin = await login("admin");
  outsider = await login("outsider");
});

test("returns JSON for health and unknown routes", async () => {
  const health = await fetch(`${baseUrl}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });

  const missing = await fetch(`${baseUrl}/api/not-a-route`);
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { error: "Endpoint not found." });
});

test("registers username accounts, rejects duplicates, and authenticates with HttpOnly cookies", async () => {
  const shortPassword = await postJson("/api/auth/register", {
    username: "short-password",
    password: "1234567",
  });
  assert.equal(shortPassword.status, 400);

  const duplicate = await postJson("/api/auth/register", {
    username: "PERSON",
    password: "password123",
  });
  assert.equal(duplicate.status, 409);

  const badPassword = await postJson("/api/auth/login", {
    username: "person",
    password: "incorrect",
  });
  assert.equal(badPassword.status, 401);

  const studentHRLogin = await postJson("/api/auth/hr-login", {
    username: "person",
    password: "password123",
  });
  assert.equal(studentHRLogin.status, 401);
  assert.equal(studentHRLogin.headers.get("set-cookie"), null);

  const adminHRLogin = await postJson("/api/auth/hr-login", {
    username: "admin",
    password: "password123",
  });
  assert.equal(adminHRLogin.status, 200);
  assert.equal((await adminHRLogin.json()).role, "admin");

  const profile = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(profile.status, 200);
  assert.equal((await profile.json()).username, "person");
  assert.equal(user.idToken, undefined);

  const refreshed = await postJson("/api/auth/refresh", {}, user);
  assert.equal(refreshed.status, 200);
  const refreshedUser = readSession(refreshed, await refreshed.json());
  assert.equal(refreshedUser.idToken, undefined);
  const oldToken = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(oldToken.status, 401);

  const replay = await postJson("/api/auth/refresh", {}, user);
  assert.equal(replay.status, 401);
  user = refreshedUser;

});

test("rejects unauthenticated and non-admin access to administrator routes", async () => {
  const missing = await fetch(`${baseUrl}/api/categories`);
  assert.equal(missing.status, 401);

  const invalid = await fetch(`${baseUrl}/api/categories`, {
    headers: { Cookie: "trackintern_access=invalid-token" },
  });
  assert.equal(invalid.status, 401);

  const forbidden = await postJson("/api/categories", { name: "IT" }, user);
  assert.equal(forbidden.status, 403);

  const people = await fetch(`${baseUrl}/api/users`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(people.status, 200);
  assert.equal((await people.json()).users.length, 3);
});

test("provides an authenticated public directory without exposing admin-only fields", async () => {
  const missing = await fetch(`${baseUrl}/api/directory`);
  assert.equal(missing.status, 401);

  const response = await fetch(`${baseUrl}/api/directory`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(response.status, 200);
  const { users } = await response.json();
  assert.deepEqual(users.map(({ username }) => username), ["admin", "outsider"]);
  assert.ok(users.every((entry) => (
    Object.keys(entry).sort().join(",") === "displayName,uid,username"
  )));
});

test("stores categories and internships in SQLite while enforcing listing permissions", async () => {
  const createdCategory = await postJson("/api/categories", {
    name: "Information Technology",
    description: "Technology roles",
  }, admin);
  assert.equal(createdCategory.status, 201);
  const category = await createdCategory.json();

  const createdInternship = await postJson("/api/internships", {
    title: "Software Intern",
    organization: "Example Co",
    categoryId: category.id,
    description: "Help build software.",
    requirements: ["JavaScript"],
  }, admin);
  assert.equal(createdInternship.status, 201);
  const internship = await createdInternship.json();
  assert.deepEqual(internship.requirements, ["JavaScript"]);

  const userListings = await fetch(`${baseUrl}/api/internships`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(userListings.status, 200);
  assert.equal((await userListings.json()).internships.length, 1);

  const closed = await fetch(`${baseUrl}/api/internships/${internship.id}`, {
    method: "PATCH",
    headers: {
      Cookie: admin.cookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "closed" }),
  });
  assert.equal(closed.status, 200);

  const hidden = await fetch(`${baseUrl}/api/internships/${internship.id}`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(hidden.status, 404);
  const forbiddenClosed = await fetch(`${baseUrl}/api/internships?status=closed`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(forbiddenClosed.status, 403);
});

test("lets students apply once and restricts application review to administrators", async () => {
  const unauthenticated = await fetch(`${baseUrl}/api/applications`);
  assert.equal(unauthenticated.status, 401);

  const invalidListing = await postJson("/api/applications", { internshipId: "missing-internship" }, user);
  assert.equal(invalidListing.status, 404);

  const created = await postJson("/api/applications", { internshipId: "it-frontend" }, user);
  assert.equal(created.status, 201);
  const application = await created.json();
  assert.equal(application.userId, user.uid);
  assert.equal(application.internshipTitle, "Frontend Developer Intern");
  assert.equal(application.status, "Applied");

  const duplicate = await postJson("/api/applications", { internshipId: "it-frontend" }, user);
  assert.equal(duplicate.status, 409);

  const ownApplications = await fetch(`${baseUrl}/api/applications?limit=1`, {
    headers: { Cookie: user.cookieHeader },
  });
  const ownData = await ownApplications.json();
  assert.equal(ownData.total, 1);
  assert.equal(ownData.counts.Applied, 1);
  assert.deepEqual(ownData.applications.map(({ id }) => id), [application.id]);

  const outsiderApplications = await fetch(`${baseUrl}/api/applications`, {
    headers: { Cookie: outsider.cookieHeader },
  });
  assert.equal((await outsiderApplications.json()).total, 0);

  const forbiddenUpdate = await fetch(`${baseUrl}/api/applications/${application.id}`, {
    method: "PATCH",
    headers: {
      Cookie: user.cookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "Accepted" }),
  });
  assert.equal(forbiddenUpdate.status, 403);

  const invalidStatus = await fetch(`${baseUrl}/api/applications/${application.id}`, {
    method: "PATCH",
    headers: {
      Cookie: admin.cookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "Maybe" }),
  });
  assert.equal(invalidStatus.status, 400);

  const updated = await fetch(`${baseUrl}/api/applications/${application.id}`, {
    method: "PATCH",
    headers: {
      Cookie: admin.cookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "Under review" }),
  });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).status, "Under review");

  const allApplications = await fetch(`${baseUrl}/api/applications?status=Under%20review`, {
    headers: { Cookie: admin.cookieHeader },
  });
  const allData = await allApplications.json();
  assert.equal(allData.total, 1);
  assert.equal(allData.counts["Under review"], 1);

  const invalidOffset = await fetch(`${baseUrl}/api/applications?offset=-1`, {
    headers: { Cookie: admin.cookieHeader },
  });
  assert.equal(invalidOffset.status, 400);
});

test("resolves database internships and blocks applications after a listing closes", async () => {
  const categoryResponse = await postJson("/api/categories", { name: "Design" }, admin);
  assert.equal(categoryResponse.status, 201);
  const category = await categoryResponse.json();
  const internshipResponse = await postJson("/api/internships", {
    title: "Design Intern",
    organization: "Example Studio",
    categoryId: category.id,
    description: "Support the design team.",
  }, admin);
  assert.equal(internshipResponse.status, 201);
  const internship = await internshipResponse.json();

  const applicationResponse = await postJson("/api/applications", {
    internshipId: internship.id,
  }, user);
  assert.equal(applicationResponse.status, 201);
  assert.equal((await applicationResponse.json()).organization, "Example Studio");

  const closeResponse = await fetch(`${baseUrl}/api/internships/${internship.id}`, {
    method: "PATCH",
    headers: {
      Cookie: admin.cookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "closed" }),
  });
  assert.equal(closeResponse.status, 200);

  const closedApplication = await postJson("/api/applications", {
    internshipId: internship.id,
  }, outsider);
  assert.equal(closedApplication.status, 409);
});

test("keeps attendance records private and prevents duplicate user-date entries", async () => {
  const created = await postJson("/api/attendance", {
    userId: user.uid,
    date: "2026-12-06",
    status: "present",
  }, admin);
  assert.equal(created.status, 201);
  const record = await created.json();

  const duplicate = await postJson("/api/attendance", {
    userId: user.uid,
    date: "2026-12-06",
    status: "late",
  }, admin);
  assert.equal(duplicate.status, 409);

  const ownRecord = await fetch(`${baseUrl}/api/attendance/${record.id}`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(ownRecord.status, 200);

  const privateRecord = await fetch(`${baseUrl}/api/attendance/${record.id}`, {
    headers: { Cookie: outsider.cookieHeader },
  });
  assert.equal(privateRecord.status, 403);
});

test("lets users submit their own attendance and browse it by month", async () => {
  const submitted = await postJson("/api/attendance", {
    date: "2026-12-07",
    status: "present",
  }, user);
  assert.equal(submitted.status, 201);
  const record = await submitted.json();
  assert.equal(record.userId, user.uid);
  assert.equal(record.createdBy, user.uid);

  const forgedUser = await postJson("/api/attendance", {
    userId: outsider.uid,
    date: "2026-12-08",
  }, user);
  assert.equal(forgedUser.status, 403);

  const invalidStatus = await postJson("/api/attendance", {
    date: "2026-12-08",
    status: "absent",
  }, user);
  assert.equal(invalidStatus.status, 400);

  const monthRecords = await fetch(`${baseUrl}/api/attendance?month=2026-12`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(monthRecords.status, 200);
  assert.deepEqual((await monthRecords.json()).attendance.map(({ date }) => date).sort(), [
    "2026-12-06",
    "2026-12-07",
  ]);

  const firstAdminPage = await fetch(
    `${baseUrl}/api/attendance?month=2026-12&limit=1&offset=0`,
    { headers: { Cookie: admin.cookieHeader } }
  );
  const firstAdminPageData = await firstAdminPage.json();
  assert.equal(firstAdminPageData.total, 2);
  assert.equal(firstAdminPageData.attendance.length, 1);
  assert.equal(firstAdminPageData.attendance[0].username, "person");

  const secondAdminPage = await fetch(
    `${baseUrl}/api/attendance?month=2026-12&limit=1&offset=1`,
    { headers: { Cookie: admin.cookieHeader } }
  );
  assert.equal((await secondAdminPage.json()).attendance.length, 1);

  const invalidOffset = await fetch(`${baseUrl}/api/attendance?offset=-1`, {
    headers: { Cookie: admin.cookieHeader },
  });
  assert.equal(invalidOffset.status, 400);

  const invalidMonth = await fetch(`${baseUrl}/api/attendance?month=2026-13`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(invalidMonth.status, 400);
});

test("restricts conversations and messages to their two participants", async () => {
  const started = await postJson("/api/conversations", { recipientUid: admin.uid }, user);
  assert.equal(started.status, 201);
  const conversation = await started.json();

  const repeated = await postJson("/api/conversations", { recipientUid: user.uid }, admin);
  assert.equal((await repeated.json()).id, conversation.id);

  const sent = await postJson(`/api/conversations/${conversation.id}/messages`, { text: "Hello" }, user);
  assert.equal(sent.status, 201);

  const messages = await fetch(`${baseUrl}/api/conversations/${conversation.id}/messages`, {
    headers: { Cookie: admin.cookieHeader },
  });
  assert.deepEqual((await messages.json()).messages.map((message) => message.text), ["Hello"]);

  const privateMessages = await fetch(`${baseUrl}/api/conversations/${conversation.id}/messages`, {
    headers: { Cookie: outsider.cookieHeader },
  });
  assert.equal(privateMessages.status, 403);
});

test("logout revokes the session and expires authentication cookies", async () => {
  const response = await postJson("/api/auth/logout", {}, outsider);
  assert.equal(response.status, 204);
  assert.match(response.headers.get("set-cookie"), /Max-Age=0/);

  const profile = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: outsider.cookieHeader },
  });
  assert.equal(profile.status, 401);
});

test("rejects malformed JSON with an API JSON error", async () => {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "Request body must contain valid JSON." });
});

test("limits repeated failed login attempts", async () => {
  const isolatedServer = createApp({ db }).listen(0);
  await new Promise((resolve) => isolatedServer.once("listening", resolve));
  const isolatedUrl = `http://127.0.0.1:${isolatedServer.address().port}`;
  try {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await fetch(`${isolatedUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "person", password: "wrong-password" }),
      });
      assert.equal(response.status, 401);
    }
    const limited = await fetch(`${isolatedUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "person", password: "wrong-password" }),
    });
    assert.equal(limited.status, 429);
  } finally {
    await new Promise((resolve, reject) => {
      isolatedServer.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("closes the API test server and in-memory database", async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  db.close();
});

test("persists SQLite data when reopening the database file", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "trackintern-sqlite-"));
  const databasePath = path.join(directory, "test.sqlite");
  const backupPath = path.join(directory, "backup.sqlite");
  try {
    const first = await openDatabase(databasePath);
    first.prepare(`
      INSERT INTO users (id, username, password_hash, display_name, role, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'user', ?, ?)
    `).run("persisted-user", "persisted", "test-hash", "", "2026-12-07T00:00:00.000Z", "2026-12-07T00:00:00.000Z");
    const second = await openDatabase(databasePath);
    second.prepare(`
      INSERT INTO users (id, username, password_hash, display_name, role, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'user', ?, ?)
    `).run("second-user", "second", "test-hash", "", "2026-12-07T00:00:00.000Z", "2026-12-07T00:00:00.000Z");
    assert.equal(first.prepare("SELECT username FROM users WHERE id = ?").get("second-user").username, "second");

    backupDatabase(second, backupPath);
    const backup = await openDatabase(backupPath);
    assert.equal(backup.prepare("SELECT COUNT(*) AS count FROM users").get().count, 2);
    backup.close();
    second.close();
    first.close();

    const reopened = await openDatabase(databasePath);
    assert.equal(reopened.prepare("SELECT COUNT(*) AS count FROM users").get().count, 2);
    reopened.close();
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("migrates existing email accounts to usernames without losing email or relations", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "trackintern-email-migration-"));
  const databasePath = path.join(directory, "legacy.sqlite");
  try {
    const legacy = new DatabaseSync(databasePath);
    legacy.exec(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE attendance (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id),
        date TEXT NOT NULL,
        status TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (user_id, date)
      );
      PRAGMA user_version = 1;
    `);
    const insertUser = legacy.prepare(`
      INSERT INTO users (id, email, password_hash, display_name, role, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertUser.run("user-a", "alex@example.com", "hash-a", "Alex", "admin", "created-a", "updated-a");
    insertUser.run("user-b", "alex@other.example", "hash-b", "Alex B", "user", "created-b", "updated-b");
    legacy.prepare(`
      INSERT INTO attendance (id, user_id, date, status, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run("attendance-a", "user-a", "2026-12-01", "present", "user-a", "created-a", "updated-a");
    legacy.close();

    const migrated = openDatabase(databasePath);
    assert.equal(migrated.prepare("SELECT username FROM users WHERE id = ?").get("user-a").username, "alex");
    assert.equal(migrated.prepare("SELECT username FROM users WHERE id = ?").get("user-b").username, "alex2");
    assert.equal(migrated.prepare("SELECT email FROM users WHERE id = ?").get("user-a").email, "alex@example.com");
    assert.equal(migrated.prepare("SELECT password_hash FROM users WHERE id = ?").get("user-a").password_hash, "hash-a");
    assert.equal(migrated.prepare("SELECT COUNT(*) AS count FROM attendance").get().count, 1);
    assert.deepEqual(migrated.prepare("PRAGMA foreign_key_check").all(), []);
    assert.equal(migrated.prepare("PRAGMA user_version").get().user_version, 4);
    migrated.close();
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("adds the email column to an existing username database", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "trackintern-email-column-"));
  const databasePath = path.join(directory, "existing.sqlite");
  try {
    const existing = new DatabaseSync(databasePath);
    existing.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL COLLATE NOCASE UNIQUE,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO users (id, username, password_hash, created_at, updated_at)
      VALUES ('old-user', 'old_user', 'stored-hash', 'created', 'updated');
      PRAGMA user_version = 2;
    `);
    existing.close();

    const migrated = openDatabase(databasePath);
    try {
      const oldUser = migrated.prepare("SELECT username, email FROM users WHERE id = ?").get("old-user");
      assert.equal(oldUser.username, "old_user");
      assert.equal(oldUser.email, null);
      assert.equal(migrated.prepare("PRAGMA user_version").get().user_version, 4);
      migrated.prepare(`
        INSERT INTO users (id, username, email, password_hash, created_at, updated_at)
        VALUES ('new-user', 'new_user', 'new@example.com', 'stored-hash', 'created', 'updated')
      `).run();
      assert.throws(() => migrated.prepare(`
        INSERT INTO users (id, username, email, password_hash, created_at, updated_at)
        VALUES ('duplicate-email', 'another_user', 'NEW@example.com', 'stored-hash', 'created', 'updated')
      `).run(), /UNIQUE constraint failed/);
    } finally {
      migrated.close();
    }
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("keeps the newest seven daily backups and preserves unrelated files", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "trackintern-backups-"));
  try {
    for (let day = 1; day <= 8; day += 1) {
      const date = String(day).padStart(2, "0");
      fs.writeFileSync(path.join(directory, `trackintern-2026-12-${date}.sqlite`), "backup");
    }
    fs.writeFileSync(path.join(directory, "notes.txt"), "keep");

    const removed = pruneBackups(directory, 7);
    const remaining = fs.readdirSync(directory).sort();
    assert.deepEqual(removed, ["trackintern-2026-12-01.sqlite"]);
    assert.equal(remaining.length, 8);
    assert.ok(remaining.includes("notes.txt"));
    assert.ok(remaining.includes("trackintern-2026-12-08.sqlite"));
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("schedules the next daily backup at local midnight", () => {
  const delay = millisecondsUntilNextMidnight(new Date(2026, 11, 7, 23, 0, 0));
  assert.ok(delay > 0);
  assert.ok(delay <= 25 * 60 * 60 * 1000);
});

test("creates a backup when the daily scheduler fires", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "trackintern-scheduled-backup-"));
  const scheduledDb = await openDatabase(":memory:");
  const originalSetTimeout = global.setTimeout;
  const originalClearTimeout = global.clearTimeout;
  let scheduledCallback;
  global.setTimeout = (callback) => {
    scheduledCallback = callback;
    return { unref() {} };
  };
  global.clearTimeout = () => {};
  try {
    const stop = scheduleDailyBackups(scheduledDb, directory, { log() {}, error() {} });
    scheduledCallback();
    assert.equal(fs.readdirSync(directory).filter((file) => file.endsWith(".sqlite")).length, 1);
    stop();
  } finally {
    global.setTimeout = originalSetTimeout;
    global.clearTimeout = originalClearTimeout;
    scheduledDb.close();
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
