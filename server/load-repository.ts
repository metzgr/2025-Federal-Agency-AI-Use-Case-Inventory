import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import Papa from "papaparse";

import { buildFederalInventoryDomainDataset } from "../src/data/federal-inventory-domain";
import { API_SCHEMA_VERSION } from "./api-contract";
import {
  createInventoryRepository,
  type InventoryRepository,
} from "./inventory-repository";

const INDIVIDUAL_FILE = "2025_individually_reported_AI_use_cases.csv";
const COTS_FILE = "2025_consolidated_COTS_AI_use_cases.csv";

function datasetVersion(individualCsv: string, cotsCsv: string): string {
  const hash = createHash("sha256")
    .update(API_SCHEMA_VERSION)
    .update("\u001f")
    .update(individualCsv)
    .update("\u001f")
    .update(cotsCsv)
    .digest("hex");
  return `sha256:${hash}`;
}

export async function loadInventoryRepository(
  dataDirectory = process.env.INVENTORY_DATA_DIR ?? resolve("Data"),
): Promise<InventoryRepository> {
  const [individualCsv, cotsCsv] = await Promise.all([
    readFile(resolve(dataDirectory, INDIVIDUAL_FILE), "utf8"),
    readFile(resolve(dataDirectory, COTS_FILE), "utf8"),
  ]);
  const dataset = buildFederalInventoryDomainDataset(
    Papa,
    individualCsv,
    cotsCsv,
  );
  return createInventoryRepository(
    dataset,
    datasetVersion(individualCsv, cotsCsv),
  );
}
