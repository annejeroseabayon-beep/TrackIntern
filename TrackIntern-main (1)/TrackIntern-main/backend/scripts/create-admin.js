require("dotenv").config();

const { randomUUID } = require("node:crypto");
const { stdin, stdout } = require("node:process");
const { openDatabase } = require("../database");
const { hashPassword } = require("../auth");

function isValidUsername(username) {
  return /^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/i.test(username);
}

function readPassword() {
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    throw new Error("Run this command in an interactive terminal to enter the password securely.");
  }

  return new Promise((resolve, reject) => {
    let password = "";
    const previousRawMode = stdin.isRaw;

    const finish = (error) => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(previousRawMode);
      stdin.pause();
      stdout.write("\n");
      if (error) reject(error);
      else resolve(password);
    };

    const onData = (key) => {
      if (key === "\u0003") {
        finish(new Error("Password entry cancelled."));
      } else if (key === "\r" || key === "\n") {
        finish();
      } else if (key === "\u007f" || key === "\b") {
        if (password.length > 0) {
          password = password.slice(0, -1);
          stdout.write("\b \b");
        }
      } else if (key >= " " && key !== "\u007f") {
        password += key;
        stdout.write("*");
      }
    };

    stdin.setEncoding("utf8");
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", onData);
    stdout.write("Password (minimum 8 characters): ");
  });
}

async function main() {
  const username = process.argv[2]?.trim();
  if (!username || !isValidUsername(username)) {
    throw new Error("Usage: npm run create-admin -- username (3-30 letters, numbers, ., _, or -)");
  }

  const normalizedUsername = username.toLowerCase();
  const db = openDatabase();
  try {
    const existing = db.prepare("SELECT role FROM users WHERE username = ? COLLATE NOCASE").get(normalizedUsername);
    if (existing) {
      throw new Error(`The account ${normalizedUsername} already exists. Use the set-admin command to promote it.`);
    }

    const password = await readPassword();
    if (password.length < 8) {
      throw new Error("Password must be at least 8 characters.");
    }

    const timestamp = new Date().toISOString();
    const passwordHash = await hashPassword(password);
    db.prepare(`
      INSERT INTO users (id, username, password_hash, display_name, role, created_at, updated_at)
      VALUES (?, ?, ?, '', 'admin', ?, ?)
    `).run(randomUUID(), normalizedUsername, passwordHash, timestamp, timestamp);

    console.log(`Administrator account ${normalizedUsername} created.`);
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error("Could not create administrator account:", error.message);
  process.exitCode = 1;
});
