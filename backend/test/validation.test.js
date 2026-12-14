const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isValidDate,
  isValidEmail,
  parseLimit,
  parseOffset,
  validateApplication,
  validateAttendance,
  validateCategory,
  validateInternship,
  validateMessage,
} = require("../validation");

test("validates real calendar dates rather than only date-shaped strings", () => {
  assert.equal(isValidDate("2026-02-28"), true);
  assert.equal(isValidDate("2026-02-30"), false);
  assert.equal(isValidDate("26-02-28"), false);
});

test("validates email addresses without accepting whitespace or malformed domains", () => {
  assert.equal(isValidEmail("person@example.com"), true);
  assert.equal(isValidEmail("person+intern@example.co.uk"), true);
  assert.equal(isValidEmail(" person@example.com"), false);
  assert.equal(isValidEmail("person@@example.com"), false);
  assert.equal(isValidEmail("person@example"), false);
});

test("rejects unknown category fields and empty category patches", () => {
  assert.match(validateCategory({ name: "IT", role: "admin" }).error, /Unknown field/);
  assert.match(validateCategory({}, true).error, /At least one/);
  assert.deepEqual(validateCategory({ name: "  IT  " }).value, { name: "IT" });
});

test("validates internship URLs, deadlines, statuses, and empty patches", () => {
  const valid = {
    title: "Software Intern",
    organization: "Example Co",
    categoryId: "it",
    description: "Help build software.",
  };
  assert.equal(validateInternship(valid).value.status, "open");
  assert.match(validateInternship({ ...valid, applicationUrl: "javascript:alert(1)" }).error, /HTTP or HTTPS/);
  assert.match(validateInternship({ ...valid, deadline: "2026-02-30" }).error, /YYYY-MM-DD/);
  assert.match(validateInternship({}, true).error, /At least one/);
});

test("requires a user, real date, and allowed status for attendance", () => {
  assert.deepEqual(
    validateAttendance({ userId: "uid-1", date: "2026-12-06" }).value.status,
    "present"
  );
  assert.match(validateAttendance({ userId: "uid-1", date: "2026-12-06", status: "remote" }).error, /status/);
  assert.match(validateAttendance({ userId: "uid-1", date: "2026-02-30" }).error, /YYYY-MM-DD/);
});

test("validates application submissions, HR status updates, and pagination offsets", () => {
  assert.deepEqual(validateApplication({ internshipId: "it-frontend" }).value, {
    internshipId: "it-frontend",
  });
  assert.match(validateApplication({ internshipId: "it-frontend", status: "Accepted" }).error, /Unknown field/);
  assert.match(validateApplication({}, true).error, /status/);
  assert.deepEqual(validateApplication({ status: "Under review" }, true).value, {
    status: "Under review",
  });
  assert.equal(parseOffset("25").value, 25);
  assert.equal(parseOffset(undefined).value, 0);
  assert.match(parseOffset("-1").error, /non-negative integer/);
});

test("limits message content and pagination bounds", () => {
  assert.equal(validateMessage({ text: " Hello " }).value.text, "Hello");
  assert.match(validateMessage({ text: " " }).error, /text/);
  assert.equal(parseLimit("100").value, 100);
  assert.match(parseLimit("101").error, /between 1 and 100/);
});
