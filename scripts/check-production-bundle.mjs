import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const assetsDirectory = path.resolve("dist/assets");
const maximumJavaScriptChunkBytes = 500_000;
const csvAssetPrefixes = [
  "2025_consolidated_COTS_AI_use_cases-",
  "2025_individually_reported_AI_use_cases-",
];
const embeddedDataSentinel = "AskBEP AI ChatBot";

const assetNames = await readdir(assetsDirectory);
const javascriptAssets = assetNames.filter((name) => name.endsWith(".js"));
const oversizedChunks = [];

for (const name of javascriptAssets) {
  const { size } = await stat(path.join(assetsDirectory, name));
  if (size > maximumJavaScriptChunkBytes) oversizedChunks.push({ name, size });

  const source = await readFile(path.join(assetsDirectory, name), "utf8");
  if (source.includes(embeddedDataSentinel)) {
    throw new Error(
      `${name} contains inventory CSV content; keep production data in emitted CSV assets.`,
    );
  }
}

if (oversizedChunks.length > 0) {
  const details = oversizedChunks
    .map(({ name, size }) => `${name}: ${size.toLocaleString("en-US")} bytes`)
    .join("\n");
  throw new Error(
    `Production JavaScript exceeds the ${maximumJavaScriptChunkBytes.toLocaleString(
      "en-US",
    )}-byte chunk budget:\n${details}`,
  );
}

for (const prefix of csvAssetPrefixes) {
  if (!assetNames.some((name) => name.startsWith(prefix) && name.endsWith(".csv"))) {
    throw new Error(`Missing emitted inventory asset matching ${prefix}*.csv.`);
  }
}

const largestChunkBytes = Math.max(
  0,
  ...(await Promise.all(
    javascriptAssets.map(async (name) =>
      (await stat(path.join(assetsDirectory, name))).size,
    ),
  )),
);

process.stdout.write(
  `Bundle check passed: ${javascriptAssets.length} JavaScript chunks; largest ${largestChunkBytes.toLocaleString(
    "en-US",
  )} bytes; inventory CSVs emitted separately.\n`,
);
