export interface SharedAbortableLoader<T> {
  load(signal: AbortSignal): Promise<T>;
}

interface InFlightLoad<T> {
  controller: AbortController;
  promise: Promise<T>;
  settled: boolean;
  subscribers: Set<symbol>;
}

export function createAbortError(): DOMException {
  return new DOMException("The operation was aborted.", "AbortError");
}

/**
 * Share one immutable resource load without allowing one consumer's abort
 * signal to cancel work that another live consumer still needs.
 */
export function createSharedAbortableLoader<T>(
  loadResource: (signal: AbortSignal) => Promise<T>,
): SharedAbortableLoader<T> {
  let hasCachedValue = false;
  let cachedValue: T;
  let inFlight: InFlightLoad<T> | undefined;

  const startLoad = (): InFlightLoad<T> => {
    const controller = new AbortController();
    const resourcePromise = loadResource(controller.signal);
    const current: InFlightLoad<T> = {
      controller,
      promise: resourcePromise,
      settled: false,
      subscribers: new Set<symbol>(),
    };

    current.promise = resourcePromise
      .then((value) => {
        if (controller.signal.aborted) throw createAbortError();
        cachedValue = value;
        hasCachedValue = true;
        return value;
      })
      .catch((error: unknown) => {
        // A resource composed from parallel requests should stop its remaining
        // work as soon as any branch fails.
        if (!controller.signal.aborted) controller.abort();
        throw error;
      })
      .finally(() => {
        current.settled = true;
        if (inFlight === current) inFlight = undefined;
      });
    inFlight = current;
    return current;
  };

  return {
    load(signal) {
      if (signal.aborted) return Promise.reject(createAbortError());
      if (hasCachedValue) return Promise.resolve(cachedValue);

      const current = inFlight ?? startLoad();
      const subscriber = Symbol("shared-resource-subscriber");
      current.subscribers.add(subscriber);

      return new Promise<T>((resolve, reject) => {
        let active = true;

        const detach = () => {
          if (!active) return;
          active = false;
          signal.removeEventListener("abort", onAbort);
          current.subscribers.delete(subscriber);
        };

        const onAbort = () => {
          if (!active) return;
          detach();
          reject(createAbortError());

          if (current.subscribers.size === 0 && !current.settled) {
            // Detach the abandoned flight before aborting it so an immediate
            // retry cannot subscribe to a request that is already ending.
            if (inFlight === current) inFlight = undefined;
            current.controller.abort();
          }
        };

        signal.addEventListener("abort", onAbort, { once: true });
        if (signal.aborted) {
          onAbort();
          return;
        }

        current.promise.then(
          (value) => {
            if (!active) return;
            detach();
            resolve(value);
          },
          (error: unknown) => {
            if (!active) return;
            detach();
            reject(error);
          },
        );
      });
    },
  };
}
