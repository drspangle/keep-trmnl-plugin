import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const shared = readFileSync("shared.liquid", "utf8");
const scripts = [...shared.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)];

if (scripts.length === 0) {
  console.log("No scripts found in shared.liquid");
  process.exit(0);
}

const tempDir = mkdtempSync(path.join(tmpdir(), "keep-trmnl-"));

try {
  scripts.forEach((match, index) => {
    const file = path.join(tempDir, `shared-${index}.js`);
    writeFileSync(file, match[1], "utf8");
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });

    if (result.status !== 0) {
      process.stderr.write(result.stderr || result.stdout);
      process.exit(result.status || 1);
    }
  });

  console.log(`Checked ${scripts.length} script block(s) from shared.liquid`);
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}

