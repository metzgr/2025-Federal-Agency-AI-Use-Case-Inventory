import { describe, expect, it, vi } from "vitest";

import {
  createAbortError,
  createSharedAbortableLoader,
} from "./shared-abortable-loader";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, reject, resolve };
}

describe("createSharedAbortableLoader", () => {
  it("shares an in-flight load and caches only its successful value", async () => {
    const pending = deferred<string>();
    const loadResource = vi.fn(() => pending.promise);
    const loader = createSharedAbortableLoader(loadResource);
    const first = loader.load(new AbortController().signal);
    const second = loader.load(new AbortController().signal);

    expect(loadResource).toHaveBeenCalledTimes(1);
    pending.resolve("inventory");
    await expect(Promise.all([first, second])).resolves.toEqual([
      "inventory",
      "inventory",
    ]);
    await expect(loader.load(new AbortController().signal)).resolves.toBe(
      "inventory",
    );
    expect(loadResource).toHaveBeenCalledTimes(1);
  });

  it("lets one subscriber abort while another completes", async () => {
    const pending = deferred<string>();
    let sharedSignal: AbortSignal | undefined;
    const loader = createSharedAbortableLoader((signal) => {
      sharedSignal = signal;
      return pending.promise;
    });
    const firstController = new AbortController();
    const first = loader.load(firstController.signal);
    const second = loader.load(new AbortController().signal);

    firstController.abort();
    await expect(first).rejects.toMatchObject({ name: "AbortError" });
    expect(sharedSignal?.aborted).toBe(false);

    pending.resolve("inventory");
    await expect(second).resolves.toBe("inventory");
  });

  it("aborts an abandoned load and allows a clean retry", async () => {
    const loads: Array<ReturnType<typeof deferred<string>>> = [];
    const signals: AbortSignal[] = [];
    const loadResource = vi.fn((signal: AbortSignal) => {
      const pending = deferred<string>();
      loads.push(pending);
      signals.push(signal);
      signal.addEventListener("abort", () => pending.reject(createAbortError()), {
        once: true,
      });
      return pending.promise;
    });
    const loader = createSharedAbortableLoader(loadResource);
    const controller = new AbortController();
    const abandoned = loader.load(controller.signal);

    controller.abort();
    await expect(abandoned).rejects.toMatchObject({ name: "AbortError" });
    expect(signals[0]?.aborted).toBe(true);

    const retry = loader.load(new AbortController().signal);
    expect(loadResource).toHaveBeenCalledTimes(2);
    loads[1]?.resolve("retry-success");
    await expect(retry).resolves.toBe("retry-success");
  });

  it("does not cache failures and honors a pre-aborted signal", async () => {
    const loadSignals: AbortSignal[] = [];
    const loadResource = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockImplementationOnce((signal) => {
        loadSignals.push(signal);
        return Promise.reject(new Error("network unavailable"));
      })
      .mockImplementationOnce((signal) => {
        loadSignals.push(signal);
        return Promise.resolve("recovered");
      });
    const loader = createSharedAbortableLoader(loadResource);

    await expect(
      loader.load(new AbortController().signal),
    ).rejects.toThrow("network unavailable");
    await expect(loader.load(new AbortController().signal)).resolves.toBe(
      "recovered",
    );
    expect(loadSignals[0]?.aborted).toBe(true);
    expect(loadSignals[1]?.aborted).toBe(false);

    const controller = new AbortController();
    controller.abort();
    await expect(loader.load(controller.signal)).rejects.toMatchObject({
      name: "AbortError",
    });
    expect(loadResource).toHaveBeenCalledTimes(2);
  });
});
