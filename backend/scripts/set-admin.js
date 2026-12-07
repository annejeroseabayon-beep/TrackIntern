require("dotenv").config();

const { openDatabase } = require("../database");

async function main() {
  const username = process.argv[2];
  if (!username) {
    throw new Error("Usage: npm run set-admin -- username");
  }

  const db = await openDatabase();
  try {
    const result = db.prepare("UPDATE users SET role = 'admin', updated_at = ? WHERE username = ? COLLATE NOCASE")
      .run(new Date().toISOString(), username.trim());
    if (result.changes === 0) {
      throw new Error(`No account found for ${username}. Register the account before assigning administrator access.`);
    }
    console.log(`Administrator role assigned to ${username.trim()}.`);
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error("Could not assign admin role:", error);
  process.exitCode = 1;
});
