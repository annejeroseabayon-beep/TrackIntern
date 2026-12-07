require("dotenv").config();

const { createApp } = require("./app");
const { openDatabase } = require("./database");
const { scheduleDailyBackups } = require("./scripts/backup");

const port = Number(process.env.PORT) || 3001;
let db;
let server;
let stopDailyBackups;
let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down.`);
  if (stopDailyBackups) stopDailyBackups();
  if (!server) {
    if (db) db.close();
    return;
  }
  server.close((error) => {
    if (error) {
      console.error("Could not close the server cleanly:", error);
      process.exitCode = 1;
    }
    try {
      db.close();
    } catch (closeError) {
      console.error("Could not close the SQLite database:", closeError);
      process.exitCode = 1;
    }
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

async function start() {
  db = await openDatabase();
  server = createApp({ db }).listen(port, () => {
    console.log(`TrackIntern backend listening on port ${port}`);
    stopDailyBackups = scheduleDailyBackups(db);
  });
}

start().catch((error) => {
  console.error("Could not start the TrackIntern backend:", error);
  if (db) db.close();
  process.exitCode = 1;
});
