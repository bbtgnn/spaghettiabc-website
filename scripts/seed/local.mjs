#!/usr/bin/env node
/** Seeds the local `data.db` + `uploads/` with schema, real content and demo data. Never touches a remote site. */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { composeSeed } from "./load.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const seedDir = path.join(root, "seed");
// Inside seed/, because `emdash seed` refuses media outside the seed file's own folder.
const composed = path.join(seedDir, ".composed.json");

writeFileSync(composed, JSON.stringify(composeSeed(seedDir)));
const result = spawnSync("npx --no-install emdash seed seed/.composed.json --on-conflict=update", { cwd: root, stdio: "inherit", shell: true });
process.exit(result.status ?? 1);
