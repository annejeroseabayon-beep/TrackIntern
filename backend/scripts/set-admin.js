require("dotenv").config();

const { openDatabase } = require("../database");

async function main() {
  const identity = process.argv[2];
  if (!identity) {
    throw new Error("Usage: npm run set-admin -- email-or-username");
  }

  const db = await openDatabase();
  try {
    const column = identity.includes("@") ? "email" : "username";
    const result = db.prepare(`
      UPDATE users SET role = 'admin', updated_at = ?
      WHERE ${column} = ? COLLATE NOCASE
    `).run(new Date().toISOString(), identity.trim());
    if (result.changes === 0) {
      throw new Error(`No account found for ${identity}. Register the account before assigning administrator access.`);
    }
    console.log(`Administrator role assigned to ${identity.trim()}.`);
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error("Could not assign admin role:", error);
  process.exitCode = 1;
});
