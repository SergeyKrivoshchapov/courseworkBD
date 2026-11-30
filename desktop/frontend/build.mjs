import { access, cp, copyFile, mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL(".", import.meta.url));
process.chdir(cwd);

const result = spawnSync(
  process.execPath,
  ["node_modules/typescript/bin/tsc", "-p", "tsconfig.json"],
  { stdio: "inherit" },
);
if (result.status !== 0) process.exit(result.status ?? 1);

await mkdir("dist", { recursive: true });
await Promise.all([
  copyFile("index.html", "dist/index.html"),
  copyFile("src/style.css", "dist/style.css"),
]);
const manual = "../../assets/manual";
if (
  await access(manual).then(
    () => true,
    () => false,
  )
) {
  await cp(manual, "dist/manual", { recursive: true });
}
