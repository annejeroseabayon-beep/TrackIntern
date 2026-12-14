const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes, randomUUID } = require("node:crypto");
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
const { hashToken, issueTokens } = require("../auth");

let db;
let server;
let baseUrl;
let user;
let admin;
let outsider;
let hr;
let resumeDirectory;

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

async function postForm(path, formData, session) {
  const headers = {};
  if (session) headers.Cookie = session.cookieHeader;
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers,
    body: formData,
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

async function loginAdmin(username, password = "password123") {
  const response = await postJson("/api/auth/admin-login", { username, password });
  assert.equal(response.status, 200);
  return readSession(response, await response.json());
}

function createHRInvite(organization) {
  const inviteCode = randomBytes(32).toString("base64url");
  let company = db.prepare("SELECT id, name FROM companies WHERE name = ? COLLATE NOCASE").get(organization);
  if (!company) {
    const now = new Date().toISOString();
    const id = randomUUID();
    db.prepare(`
      INSERT INTO companies (id, name, status, created_at, updated_at)
      VALUES (?, ?, 'active', ?, ?)
    `).run(id, organization, now, now);
    company = { id, name: organization };
  }
  db.prepare(`
    INSERT INTO hr_invites (id, token_hash, organization, company_id, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    `invite-${organization}-${randomBytes(4).toString("hex")}`,
    hashToken(inviteCode),
    company.name,
    company.id,
    Date.now() + (7 * 24 * 60 * 60 * 1000),
    new Date().toISOString()
  );
  return inviteCode;
}

async function loginHR(username, password = "password123") {
  const response = await postJson("/api/auth/hr-login", { username, password });
  assert.equal(response.status, 200);
  return readSession(response, await response.json());
}

test("starts an in-memory SQLite-backed API", async () => {
  db = await openDatabase(":memory:");
  resumeDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "trackintern-resumes-"));
  server = createApp({ db, resumeDirectory }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  user = await register("person");
  admin = await (async () => {
    const response = await postJson("/api/auth/admin-register", {
      username: "admin",
      password: "password123",
    });
    assert.equal(response.status, 201);
    return await response.json();
  })();
  outsider = await register("outsider");
  const inviteCode = createHRInvite("Brightbyte Studio");
  const hrRegistration = await postJson("/api/auth/hr-register", {
    inviteCode,
    username: "reviewer",
    password: "password123",
  });
  assert.equal(hrRegistration.status, 201);
  assert.equal((await hrRegistration.json()).organization, "Brightbyte Studio");
  const expiredAt = Date.now() - 1000;
  db.prepare(`
    INSERT INTO sessions (token_hash, refresh_hash, user_id, expires_at, refresh_expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(hashToken("expired-access"), hashToken("expired-refresh"), user.uid, expiredAt, expiredAt, new Date(expiredAt).toISOString());
  user = await login("person");
  assert.equal(db.prepare("SELECT 1 FROM sessions WHERE refresh_hash = ?").get(hashToken("expired-refresh")), undefined);
  admin = await loginAdmin("admin");
  outsider = await login("outsider");
  hr = await loginHR("reviewer");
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
  const secondAdmin = await postJson("/api/auth/admin-register", {
    username: "second-admin",
    password: "password123",
  });
  assert.equal(secondAdmin.status, 403);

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
  assert.equal(adminHRLogin.status, 401);
  assert.equal(adminHRLogin.headers.get("set-cookie"), null);

  const hrStudentLogin = await postJson("/api/auth/login", {
    username: "reviewer",
    password: "password123",
  });
  assert.equal(hrStudentLogin.status, 401);

  const studentAdminLogin = await postJson("/api/auth/login", {
    username: "admin",
    password: "password123",
  });
  assert.equal(studentAdminLogin.status, 401);

  const hrProfile = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: hr.cookieHeader },
  });
  assert.equal((await hrProfile.json()).organization, "Brightbyte Studio");

  const inviteCode = createHRInvite("One-time Company");
  const invitedHR = await postJson("/api/auth/hr-register", {
    inviteCode,
    username: "invited-reviewer",
    password: "password123",
  });
  assert.equal(invitedHR.status, 201);
  assert.equal((await invitedHR.json()).role, "hr");
  const reusedInvite = await postJson("/api/auth/hr-register", {
    inviteCode,
    username: "second-reviewer",
    password: "password123",
  });
  assert.equal(reusedInvite.status, 400);

  const profile = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(profile.status, 200);
  const profileData = await profile.json();
  assert.equal(profileData.username, "person");
  assert.equal(typeof profileData.createdAt, "string");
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

test("allows a replacement admin signup after the previous admin is deactivated", async () => {
  const replacementDb = openDatabase(":memory:");
  const replacementServer = createApp({ db: replacementDb }).listen(0);
  try {
    await new Promise((resolve) => replacementServer.once("listening", resolve));
    const url = `http://127.0.0.1:${replacementServer.address().port}/api/auth/admin-register`;
    const registerAdmin = (username) => fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password: "password123" }),
    });

    const first = await registerAdmin("original-admin");
    assert.equal(first.status, 201);
    const originalAdmin = await first.json();
    replacementDb.prepare("UPDATE users SET is_active = 0 WHERE id = ?").run(originalAdmin.uid);

    const replacement = await registerAdmin("replacement-admin");
    assert.equal(replacement.status, 201);
    const replacementAdmin = await replacement.json();
    assert.notEqual(replacementAdmin.uid, originalAdmin.uid);
    assert.equal(
      replacementDb.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active = 1").get().count,
      1
    );
    assert.equal(
      replacementDb.prepare("SELECT is_active FROM users WHERE id = ?").get(originalAdmin.uid).is_active,
      0
    );
  } finally {
    await new Promise((resolve) => replacementServer.close(resolve));
    replacementDb.close();
  }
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
  const peopleData = await people.json();
  assert.deepEqual(peopleData.users.map(({ username }) => username).sort(), ["outsider", "person"]);
});

test("provides an authenticated public directory without exposing admin-only fields", async () => {
  const missing = await fetch(`${baseUrl}/api/directory`);
  assert.equal(missing.status, 401);

  const response = await fetch(`${baseUrl}/api/directory`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(response.status, 200);
  const { users } = await response.json();
  assert.deepEqual(users.map(({ username }) => username), ["outsider"]);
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
  const availableInternships = (await userListings.json()).internships;
  assert.ok(availableInternships.some((item) => item.id === internship.id));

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
  assert.equal(application.hasResume, false);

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

test("admin deactivates unused intern accounts and blocks deletion when activity exists", async () => {
  const unused = await register("unusedintern");
  const unusedTokens = issueTokens(db, unused.uid);
  const unusedSession = {
    cookieHeader: `trackintern_access=${unusedTokens.idToken}; trackintern_refresh=${unusedTokens.refreshToken}`,
  };

  const forbidden = await fetch(`${baseUrl}/api/admin/users`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(forbidden.status, 403);

  const listingResponse = await fetch(`${baseUrl}/api/admin/users?limit=100`, {
    headers: { Cookie: admin.cookieHeader },
  });
  assert.equal(listingResponse.status, 200);
  const listing = await listingResponse.json();
  assert.ok(listing.users.some((entry) => entry.uid === unused.uid));
  assert.ok(listing.users.every((entry) => entry.uid !== admin.uid && entry.uid !== hr.uid));

  const deactivated = await fetch(`${baseUrl}/api/admin/users/${unused.uid}`, {
    method: "PATCH",
    headers: {
      Cookie: admin.cookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ isActive: false }),
  });
  assert.equal(deactivated.status, 200);
  const blockedSession = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: unusedSession.cookieHeader },
  });
  assert.equal(blockedSession.status, 401);
  const reactivated = await fetch(`${baseUrl}/api/admin/users/${unused.uid}`, {
    method: "PATCH",
    headers: {
      Cookie: admin.cookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ isActive: true }),
  });
  assert.equal(reactivated.status, 200);
  const deleted = await fetch(`${baseUrl}/api/admin/users/${unused.uid}`, {
    method: "DELETE",
    headers: { Cookie: admin.cookieHeader },
  });
  assert.equal(deleted.status, 204);

  const protectedDelete = await fetch(`${baseUrl}/api/admin/users/${user.uid}`, {
    method: "DELETE",
    headers: { Cookie: admin.cookieHeader },
  });
  assert.equal(protectedDelete.status, 409);
});

test("admin archives jobs and companies that have application records", async () => {
  const categoryResponse = await postJson("/api/categories", { name: "Admin Test" }, admin);
  const category = await categoryResponse.json();
  const unusedCompanyResponse = await postJson("/api/admin/companies", { name: "Unused Company" }, admin);
  const unusedCompany = await unusedCompanyResponse.json();
  const unusedJobResponse = await postJson("/api/internships", {
    title: "Unused Job",
    organization: unusedCompany.name,
    categoryId: category.id,
    description: "A listing with no applicants.",
  }, admin);
  const unusedJob = await unusedJobResponse.json();
  const deleteUnusedJob = await fetch(`${baseUrl}/api/internships/${unusedJob.id}`, {
    method: "DELETE",
    headers: { Cookie: admin.cookieHeader },
  });
  assert.equal(deleteUnusedJob.status, 204);
  const deleteUnusedCompany = await fetch(`${baseUrl}/api/admin/companies/${unusedCompany.id}`, {
    method: "DELETE",
    headers: { Cookie: admin.cookieHeader },
  });
  assert.equal(deleteUnusedCompany.status, 204);

  const companyResponse = await postJson("/api/admin/companies", { name: "Admin Test Company" }, admin);
  assert.equal(companyResponse.status, 201);
  const company = await companyResponse.json();
  const jobResponse = await postJson("/api/internships", {
    title: "Admin Test Internship",
    organization: company.name,
    categoryId: category.id,
    description: "A listing used to test admin archival.",
  }, admin);
  assert.equal(jobResponse.status, 201);
  const job = await jobResponse.json();

  const applicationResponse = await postJson("/api/applications", { internshipId: job.id }, user);
  assert.equal(applicationResponse.status, 201);

  const deleteJob = await fetch(`${baseUrl}/api/internships/${job.id}`, {
    method: "DELETE",
    headers: { Cookie: admin.cookieHeader },
  });
  assert.equal(deleteJob.status, 200);
  assert.equal((await deleteJob.json()).archived, true);

  const archivedApplicationTarget = await postJson("/api/applications", { internshipId: job.id }, outsider);
  assert.equal(archivedApplicationTarget.status, 409);

  const rejectCompanyDelete = await fetch(`${baseUrl}/api/admin/companies/${company.id}`, {
    method: "DELETE",
    headers: { Cookie: admin.cookieHeader },
  });
  assert.equal(rejectCompanyDelete.status, 409);

  const archiveCompany = await fetch(`${baseUrl}/api/admin/companies/${company.id}`, {
    method: "PATCH",
    headers: {
      Cookie: admin.cookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "archived" }),
  });
  assert.equal(archiveCompany.status, 200);
  assert.equal((await archiveCompany.json()).status, "archived");

  const reopenArchivedJob = await fetch(`${baseUrl}/api/internships/${job.id}`, {
    method: "PATCH",
    headers: {
      Cookie: admin.cookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "open" }),
  });
  assert.equal(reopenArchivedJob.status, 409);
});

test("HR reviews only assigned-company applications and authorized resumes", async () => {
  const categoryResponse = await postJson("/api/categories", { name: "Resume Review" }, admin);
  assert.equal(categoryResponse.status, 201);
  const category = await categoryResponse.json();
  const companyInternshipResponse = await postJson("/api/internships", {
    title: "Brightbyte Intern",
    organization: "Brightbyte Studio",
    categoryId: category.id,
    description: "Internship for the HR resume review test.",
  }, admin);
  const companyInternship = await companyInternshipResponse.json();
  const otherInternshipResponse = await postJson("/api/internships", {
    title: "Other Company Intern",
    organization: "Other Company",
    categoryId: category.id,
    description: "Internship outside the HR account's company.",
  }, admin);
  const otherInternship = await otherInternshipResponse.json();
  const otherCompanyInvite = createHRInvite("Other Company");
  const otherHRRegistration = await postJson("/api/auth/hr-register", {
    inviteCode: otherCompanyInvite,
    username: "other-reviewer",
    password: "password123",
  });
  assert.equal(otherHRRegistration.status, 201);
  const otherHR = await loginHR("other-reviewer");

  const applicationForm = new FormData();
  applicationForm.append("internshipId", companyInternship.id);
  applicationForm.append(
    "resume",
    new Blob(["%PDF-1.7\nCandidate resume"], { type: "application/pdf" }),
    "candidate-resume.pdf"
  );
  const createdResponse = await postForm("/api/applications", applicationForm, user);
  assert.equal(createdResponse.status, 201);
  const application = await createdResponse.json();
  assert.equal(application.hasResume, true);

  const otherApplicationForm = new FormData();
  otherApplicationForm.append("internshipId", otherInternship.id);
  otherApplicationForm.append(
    "resume",
    new Blob(["%PDF-1.7\nOther company candidate"], { type: "application/pdf" }),
    "other-candidate.pdf"
  );
  const otherApplicationResponse = await postForm("/api/applications", otherApplicationForm, outsider);
  assert.equal(otherApplicationResponse.status, 201);
  const otherApplication = await otherApplicationResponse.json();
  assert.equal(otherApplication.hasResume, true);

  const companyApplicationsResponse = await fetch(`${baseUrl}/api/applications`, {
    headers: { Cookie: hr.cookieHeader },
  });
  assert.equal(companyApplicationsResponse.status, 200);
  const companyApplications = await companyApplicationsResponse.json();
  assert.ok(companyApplications.applications.some((item) => item.id === application.id));
  assert.ok(companyApplications.applications.every(
    (item) => item.organization.toLowerCase() === "brightbyte studio"
  ));
  assert.equal(companyApplications.applications.find((item) => item.id === application.id).hasResume, true);

  const otherCompanyApplicationsResponse = await fetch(`${baseUrl}/api/applications`, {
    headers: { Cookie: otherHR.cookieHeader },
  });
  const otherCompanyApplications = await otherCompanyApplicationsResponse.json();
  assert.ok(otherCompanyApplications.applications.some((item) => item.id === otherApplication.id));
  assert.ok(otherCompanyApplications.applications.every(
    (item) => item.organization.toLowerCase() === "other company"
  ));

  const updated = await fetch(`${baseUrl}/api/applications/${application.id}`, {
    method: "PATCH",
    headers: {
      Cookie: hr.cookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "Under review" }),
  });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).status, "Under review");

  const forbiddenUpdate = await fetch(`${baseUrl}/api/applications/${otherApplication.id}`, {
    method: "PATCH",
    headers: {
      Cookie: hr.cookieHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "Rejected" }),
  });
  assert.equal(forbiddenUpdate.status, 404);

  const crossCompanyResume = await fetch(`${baseUrl}/api/applications/${otherApplication.id}/resume`, {
    headers: { Cookie: hr.cookieHeader },
  });
  assert.equal(crossCompanyResume.status, 404);

  const hrResume = await fetch(`${baseUrl}/api/applications/${application.id}/resume`, {
    headers: { Cookie: hr.cookieHeader },
  });
  assert.equal(hrResume.status, 200);
  assert.match(hrResume.headers.get("content-disposition"), /candidate-resume\.pdf/);
  assert.equal(Buffer.from(await hrResume.arrayBuffer()).toString(), "%PDF-1.7\nCandidate resume");

  const otherHRResume = await fetch(`${baseUrl}/api/applications/${otherApplication.id}/resume`, {
    headers: { Cookie: otherHR.cookieHeader },
  });
  assert.equal(otherHRResume.status, 200);

  const applicantResume = await fetch(`${baseUrl}/api/applications/${application.id}/resume`, {
    headers: { Cookie: user.cookieHeader },
  });
  assert.equal(applicantResume.status, 200);

  const otherUserResume = await fetch(`${baseUrl}/api/applications/${application.id}/resume`, {
    headers: { Cookie: outsider.cookieHeader },
  });
  assert.equal(otherUserResume.status, 404);

  const adminResume = await fetch(`${baseUrl}/api/applications/${application.id}/resume`, {
    headers: { Cookie: admin.cookieHeader },
  });
  assert.equal(adminResume.status, 403);

  const invalidResumeForm = new FormData();
  invalidResumeForm.append("internshipId", "it-qa");
  invalidResumeForm.append(
    "resume",
    new Blob(["not a PDF"], { type: "application/pdf" }),
    "invalid.pdf"
  );
  const invalidResume = await postForm("/api/applications", invalidResumeForm, outsider);
  assert.equal(invalidResume.status, 400);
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
  fs.rmSync(resumeDirectory, { recursive: true, force: true });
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
    assert.equal(migrated.prepare("PRAGMA user_version").get().user_version, 6);
    migrated.prepare(`
      INSERT INTO users (id, username, password_hash, role, organization, created_at, updated_at)
      VALUES ('hr-user', 'hr_user', 'hash', 'hr', 'Company', 'created', 'updated')
    `).run();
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
      assert.equal(migrated.prepare("PRAGMA user_version").get().user_version, 6);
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

test("migrates organization names to company links and activates legacy intern accounts", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "trackintern-company-migration-"));
  const databasePath = path.join(directory, "legacy.sqlite");
  try {
    const legacy = new DatabaseSync(databasePath);
    legacy.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, email TEXT,
        password_hash TEXT NOT NULL, display_name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL CHECK (role IN ('user', 'admin', 'hr')), organization TEXT,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE categories (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
        created_by TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE internships (
        id TEXT PRIMARY KEY, title TEXT NOT NULL, organization TEXT NOT NULL,
        category_id TEXT NOT NULL, description TEXT NOT NULL, location TEXT NOT NULL DEFAULT '',
        requirements TEXT NOT NULL DEFAULT '[]', application_url TEXT, deadline TEXT,
        status TEXT NOT NULL DEFAULT 'open', created_by TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE applications (
        id TEXT PRIMARY KEY, user_id TEXT NOT NULL, internship_id TEXT NOT NULL,
        internship_title TEXT NOT NULL, organization TEXT NOT NULL, category TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Applied', resume_storage_key TEXT, resume_file_name TEXT,
        resume_mime_type TEXT, resume_size INTEGER, applied_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        UNIQUE (user_id, internship_id)
      );
      CREATE TABLE hr_invites (
        id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, organization TEXT NOT NULL,
        expires_at INTEGER NOT NULL, created_at TEXT NOT NULL, used_at TEXT, used_by TEXT
      );
      INSERT INTO users VALUES
        ('admin-old', 'admin_old', NULL, 'hash', 'Admin', 'admin', NULL, 'created', 'updated'),
        ('intern-old', 'intern_old', NULL, 'hash', 'Intern', 'user', NULL, 'created', 'updated'),
        ('hr-old', 'hr_old', NULL, 'hash', 'HR', 'hr', 'Legacy Company', 'created', 'updated');
      INSERT INTO categories VALUES ('category-old', 'IT', '', 'admin-old', 'created', 'updated');
      INSERT INTO internships VALUES
        ('job-old', 'Legacy job', 'Legacy Company', 'category-old', 'Description', '', '[]', NULL, NULL, 'open', 'admin-old', 'created', 'updated');
      INSERT INTO applications VALUES
        ('application-old', 'intern-old', 'job-old', 'Legacy job', 'Legacy Company', 'IT', 'Applied', NULL, NULL, NULL, NULL, 'created', 'updated');
      INSERT INTO hr_invites VALUES ('invite-old', 'hash', 'Legacy Company', 9999999999999, 'created', NULL, NULL);
      PRAGMA user_version = 5;
    `);
    legacy.close();

    const migrated = openDatabase(databasePath);
    try {
      const company = migrated.prepare("SELECT id, name FROM companies WHERE name = ?").get("Legacy Company");
      assert.ok(company);
      assert.equal(migrated.prepare("SELECT company_id FROM users WHERE id = 'hr-old'").get().company_id, company.id);
      assert.equal(migrated.prepare("SELECT company_id FROM internships WHERE id = 'job-old'").get().company_id, company.id);
      assert.equal(migrated.prepare("SELECT company_id FROM applications WHERE id = 'application-old'").get().company_id, company.id);
      assert.equal(migrated.prepare("SELECT company_id FROM hr_invites WHERE id = 'invite-old'").get().company_id, company.id);
      assert.equal(migrated.prepare("SELECT is_active FROM users WHERE id = 'intern-old'").get().is_active, 1);
      assert.deepEqual(migrated.prepare("PRAGMA foreign_key_check").all(), []);
      assert.equal(migrated.prepare("PRAGMA user_version").get().user_version, 6);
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
