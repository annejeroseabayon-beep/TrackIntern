require("dotenv").config();

const { randomBytes, randomUUID } = require("crypto");
const { openDatabase } = require("../database");
const { hashToken } = require("../auth");

async function main() {
  const organization = process.argv.slice(2).join(" ").trim();
  if (!organization || organization.length > 100) {
    throw new Error("Usage: npm --prefix backend run create-hr-invite -- \"Company name\" (max 100 characters)");
  }

  const db = await openDatabase();
  try {
    const token = randomBytes(32).toString("base64url");
    const createdAt = new Date();
    const expiresAt = createdAt.getTime() + (7 * 24 * 60 * 60 * 1000);
    db.prepare(`
      INSERT INTO hr_invites (id, token_hash, organization, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(randomUUID(), hashToken(token), organization, expiresAt, createdAt.toISOString());
    console.log(`HR invitation for ${organization}: ${token}`);
    console.log(`Expires: ${new Date(expiresAt).toISOString()}`);
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error("Could not create HR invitation:", error.message);
  process.exitCode = 1;
});
