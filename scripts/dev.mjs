import { spawn } from "node:child_process";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const env = {
  ...process.env,
  NODE_ENV: "development",
  NEXT_PUBLIC_AUTH_ORIGIN: "http://127.0.0.1:53440",
  BACKEND_ORIGIN: "http://127.0.0.1:53451",
};
const child = spawn(
  process.execPath,
  [
    path.join(root, "node_modules/next/dist/bin/next"),
    "dev",
    "--hostname",
    "127.0.0.1",
    "--port",
    "53450",
  ],
  { cwd: root, env, stdio: "inherit" },
);
process.on("SIGINT", () => child.kill());
process.on("SIGTERM", () => child.kill());
child.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
