import type { CatalogRequest, UiShellDataSource } from "@/types";

import { createAbortError } from "./shared-abortable-loader";

type InventoryModule = typeof import("./federal-inventory-data-source");

let inventoryModulePromise: Promise<InventoryModule> | undefined;

function loadInventoryModule(): Promise<InventoryModule> {
  inventoryModulePromise ??= import("./federal-inventory-data-source").catch(
    (error: unknown) => {
      inventoryModulePromise = undefined;
      throw error;
    },
  );
  return inventoryModulePromise;
}

async function withInventoryDataSource<T>(
  signal: AbortSignal,
  operation: (dataSource: UiShellDataSource) => Promise<T>,
): Promise<T> {
  if (signal.aborted) throw createAbortError();
  const { federalInventoryDataSource } = await loadInventoryModule();
  if (signal.aborted) throw createAbortError();
  return operation(federalInventoryDataSource);
}

/**
 * Keep the catalog adapter out of the API-documentation entry path while
 * retaining one truthful provider when client navigation later opens the
 * catalog or a profile.
 */
export const lazyFederalInventoryDataSource: UiShellDataSource = {
  searchCatalog(request, signal) {
    return withInventoryDataSource(signal, (dataSource) =>
      dataSource.searchCatalog(request, signal),
    );
  },
  loadCatalogMatches(request, signal) {
    return withInventoryDataSource(signal, (dataSource) =>
      dataSource.loadCatalogMatches!(request, signal),
    );
  },
  loadPreview(target, signal) {
    return withInventoryDataSource(signal, (dataSource) =>
      dataSource.loadPreview!(target, signal),
    );
  },
  loadProfile(profileId, signal) {
    return withInventoryDataSource(signal, (dataSource) =>
      dataSource.loadProfile(profileId, signal),
    );
  },
  searchProfileCatalog(request, signal) {
    return withInventoryDataSource(signal, (dataSource) =>
      dataSource.searchProfileCatalog!(request, signal),
    );
  },
  searchProfile(request, signal) {
    return withInventoryDataSource(signal, (dataSource) =>
      dataSource.searchProfile!(request, signal),
    );
  },
};

export const FEDERAL_INVENTORY_CSV_FILENAME =
  "2025-federal-ai-use-case-inventory.csv";

export async function exportFederalInventoryCatalogCsv(
  request: CatalogRequest = {},
  signal: AbortSignal = new AbortController().signal,
): Promise<string> {
  if (signal.aborted) throw createAbortError();
  const inventoryModule = await loadInventoryModule();
  if (signal.aborted) throw createAbortError();
  return inventoryModule.exportFederalInventoryCatalogCsv(request, signal);
}

export function preloadLazyFederalInventoryData(): void {
  void loadInventoryModule()
    .then(({ preloadFederalInventoryData }) => preloadFederalInventoryData())
    .catch(() => {
      // Foreground catalog/profile requests receive the real import or data
      // error. A failed preload stays retryable because the module promise is
      // cleared above.
    });
}
