import { useCallback, useEffect, useRef, useState } from "react";

import type {
  CatalogItem,
  ProfilePreview,
  UiShellDataSource,
} from "@/types";

export function useCatalogPreview(dataSource: UiShellDataSource) {
  const [item, setItem] = useState<CatalogItem | null>(null);
  const [preview, setPreview] = useState<ProfilePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!item || !dataSource.loadPreview) {
      setPreview(null);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setPreview(null);
    setLoading(true);
    setError(null);

    void dataSource
      .loadPreview(item.target, controller.signal)
      .then(setPreview)
      .catch((requestError: unknown) => {
        if ((requestError as { name?: string }).name !== "AbortError") {
          setError("The preview could not be loaded.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [dataSource, item, retryKey]);

  const open = useCallback((nextItem: CatalogItem, trigger?: HTMLElement) => {
    triggerRef.current =
      trigger ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    setItem(nextItem);
  }, []);
  const close = useCallback(() => {
    const trigger = triggerRef.current;
    triggerRef.current = null;
    setItem(null);
    window.setTimeout(() => {
      if (trigger?.isConnected) trigger.focus();
    }, 0);
  }, []);
  const retry = useCallback(() => setRetryKey((value) => value + 1), []);

  return {
    item,
    preview,
    loading,
    error,
    open,
    close,
    retry,
  };
}
