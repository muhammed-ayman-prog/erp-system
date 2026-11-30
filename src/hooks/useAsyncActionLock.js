import { useCallback, useRef, useState } from "react";

/**
 * Prevents the same UI action from being started more than once while its
 * returned promise is pending. The ref lock is synchronous, so it also covers
 * rapid double-clicks before React has a chance to re-render.
 */
export default function useAsyncActionLock(action, { disabled = false } = {}) {
  const [pending, setPending] = useState(false);
  const lockedRef = useRef(false);

  const run = useCallback((...args) => {
    if (lockedRef.current || disabled || typeof action !== "function") {
      const event = args[0];
      event?.preventDefault?.();
      return undefined;
    }

    lockedRef.current = true;

    const release = () => {
      lockedRef.current = false;
      setPending(false);
    };

    let result;
    try {
      result = action(...args);
    } catch (error) {
      release();
      throw error;
    }

    if (result && typeof result.then === "function") {
      setPending(true);
      Promise.resolve(result).then(release, release);
    } else {
      // Synchronous actions (navigation, tabs, filters, opening dialogs) are
      // not held disabled after they have completed.
      release();
    }

    return result;
  }, [action, disabled]);

  return { pending, run };
}
