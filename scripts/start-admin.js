const { spawn } = require("child_process");

const port = process.env.ADMIN_PORT || "3002";
const reactScriptsStart = require.resolve("react-scripts/scripts/start");
const child = spawn(process.execPath, [reactScriptsStart], {
  env: {
    ...process.env,
    PORT: port,
    REACT_APP_PORTAL_APP: "admin",
  },
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("exit", (code, signal) => {
  process.exitCode = code === null ? (signal ? 1 : 0) : code;
});
