import "dotenv/config";
import { execFileSync } from "node:child_process";
import path from "node:path";
const run = (file, ...args) =>
  execFileSync(process.execPath, [path.resolve(file), ...args], {
    stdio: "inherit",
    env: process.env,
  });
run("scripts/check-deploy-env.mjs");
run("node_modules/prisma/build/index.js", "generate");
run("node_modules/prisma/build/index.js", "migrate", "deploy");
run("node_modules/next/dist/bin/next", "build");
