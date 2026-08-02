import { access, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";

const repositoryRoot = resolve(import.meta.dirname, "..");
const artifactRoot = resolve(repositoryRoot, ".cf-dist");

if (basename(artifactRoot) !== ".cf-dist") {
  throw new Error("Refusing to replace an unexpected deployment directory.");
}

const requiredPaths = [
  "dist/index.html",
  "dist-server/index.js",
  "Data/2025_individually_reported_AI_use_cases.csv",
  "Data/2025_consolidated_COTS_AI_use_cases.csv",
  "licenses/ui-shell/LICENSE",
  "THIRD_PARTY_NOTICES.md",
];

await Promise.all(
  requiredPaths.map(async (relativePath) => {
    try {
      await access(resolve(repositoryRoot, relativePath));
    } catch {
      throw new Error(
        `Cannot build the Cloud Foundry artifact; ${relativePath} is missing. Run pnpm build first.`,
      );
    }
  }),
);

await rm(artifactRoot, { recursive: true, force: true });
await mkdir(resolve(artifactRoot, "server"), { recursive: true });
await mkdir(resolve(artifactRoot, "Data"), { recursive: true });
await mkdir(resolve(artifactRoot, "licenses/ui-shell"), { recursive: true });

await Promise.all([
  cp(resolve(repositoryRoot, "dist"), resolve(artifactRoot, "dist"), {
    recursive: true,
  }),
  cp(
    resolve(repositoryRoot, "dist-server/index.js"),
    resolve(artifactRoot, "server/index.js"),
  ),
  cp(
    resolve(
      repositoryRoot,
      "Data/2025_individually_reported_AI_use_cases.csv",
    ),
    resolve(
      artifactRoot,
      "Data/2025_individually_reported_AI_use_cases.csv",
    ),
  ),
  cp(
    resolve(repositoryRoot, "Data/2025_consolidated_COTS_AI_use_cases.csv"),
    resolve(artifactRoot, "Data/2025_consolidated_COTS_AI_use_cases.csv"),
  ),
  cp(
    resolve(repositoryRoot, "licenses/ui-shell/LICENSE"),
    resolve(artifactRoot, "licenses/ui-shell/LICENSE"),
  ),
  cp(
    resolve(repositoryRoot, "THIRD_PARTY_NOTICES.md"),
    resolve(artifactRoot, "THIRD_PARTY_NOTICES.md"),
  ),
]);

const packageJson = {
  name: "federal-ai-use-case-inventory-runtime",
  private: true,
  version: "1.0.0",
  type: "module",
  engines: { node: ">=22 <23" },
  scripts: { start: "node server/index.js" },
};
const cfIgnore = await readFile(resolve(repositoryRoot, ".cfignore"), "utf8");

await Promise.all([
  writeFile(
    resolve(artifactRoot, "package.json"),
    `${JSON.stringify(packageJson, null, 2)}\n`,
  ),
  writeFile(resolve(artifactRoot, ".cfignore"), cfIgnore),
]);

console.log(`Cloud Foundry artifact created at ${artifactRoot}`);
