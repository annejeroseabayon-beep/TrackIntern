require("dotenv").config();

const fs = require("fs");
const path = require("path");
const { openDatabase } = require("../database");

function backupDatabase(db, backupPath) {
  const resolvedPath = path.resolve(backupPath);
  if (fs.existsSync(resolvedPath)) {
    throw new Error(`Backup destination already exists: ${resolvedPath}`);
  }
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  const sqlPath = resolvedPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${sqlPath}'`);
  if (process.platform !== "win32") fs.chmodSync(resolvedPath, 0o600);
  return resolvedPath;
}

function dateStamp(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function pruneBackups(backupDirectory, keep = 7) {
  if (!Number.isInteger(keep) || keep < 1) {
    throw new Error("At least one backup must be retained.");
  }
  if (!fs.existsSync(backupDirectory)) return [];

  const backups = fs.readdirSync(backupDirectory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^trackintern-\d{4}-\d{2}-\d{2}\.sqlite$/.test(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => b.localeCompare(a));
  const removed = backups.slice(keep);
  for (const filename of removed) {
    fs.unlinkSync(path.join(backupDirectory, filename));
  }
  return removed;
}

function millisecondsUntilNextMidnight(now = new Date()) {
  const nextMidnight = new Date(now);
  nextMidnight.setHours(24, 0, 0, 0);
  return nextMidnight.getTime() - now.getTime();
}

function scheduleDailyBackups(
  db,
  backupDirectory = process.env.SQLITE_BACKUP_DIR || path.join(__dirname, "..", "backups"),
  logger = console
) {
  let timer;
  let stopped = false;

  function schedule(delay) {
    if (stopped) return;
    timer = setTimeout(runBackup, delay);
    if (typeof timer.unref === "function") timer.unref();
  }

  function runBackup() {
    const destination = path.join(backupDirectory, `trackintern-${dateStamp(new Date())}.sqlite`);
    try {
      if (!fs.existsSync(destination)) backupDatabase(db, destination);
      pruneBackups(backupDirectory, 7);
      logger.log(`Daily SQLite backup is ready at ${destination}`);
      schedule(millisecondsUntilNextMidnight());
    } catch (error) {
      logger.error("Daily SQLite backup failed; retrying in one hour.", error);
      schedule(60 * 60 * 1000);
    }
  }

  schedule(millisecondsUntilNextMidnight());
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

async function main() {
  const backupPath = process.argv[2];
  if (!backupPath) {
    throw new Error("Usage: npm run backup -- path\\to\\backup.sqlite");
  }

  const db = await openDatabase();
  try {
    const destination = backupDatabase(db, backupPath);
    console.log(`SQLite database backed up to ${destination}`);
  } finally {
    db.close();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Could not back up the SQLite database:", error);
    process.exitCode = 1;
  });
}

module.exports = { backupDatabase, millisecondsUntilNextMidnight, pruneBackups, scheduleDailyBackups };
