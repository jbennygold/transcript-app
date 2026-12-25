// Runs every test file named in package.json's test:* scripts in one `node --test` process,
// so the files run in parallel. Backs `npm test`.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const { scripts } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const prefix = "node --import tsx --test ";
const files = Object.entries(scripts)
  .filter(([name]) => name.startsWith("test:"))
  .flatMap(([name, command]) => {
    if (!command.startsWith(prefix)) throw new Error(`${name} must start with "${prefix.trim()}"`);
    return command.slice(prefix.length).trim().split(/\s+/);
  });

const { status } = spawnSync(process.execPath, ["--import", "tsx", "--test", ...new Set(files)], { stdio: "inherit" });
process.exit(status ?? 1);
