import { useEffect, useRef } from "react";

/** Mark on the history entry that the app added for an open sheet. */
const FLAG = "__subGuardSheet";

/** Tells the popstate handler to ignore the entry this app removes itself. */
let suppress = 0;

function isSheetEntry(state: unknown): boolean {
  return Boolean(
    state && typeof state === "object" && (state as Record<string, unknown>)[FLAG] === true,
  );
}

/**
 * The back button closes an open sheet and keeps the page in place.
 * A second press on the page leaves it as normal.
 */
export function useBackClose(open: boolean, onClose: () => void): void {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const current = window.history.state;
    const pushed = !isSheetEntry(current);
    if (pushed) {
      window.history.pushState({ ...(current ?? {}), [FLAG]: true }, "");
    }

    let handled = false;
    const onPop = () => {
      if (suppress > 0) {
        suppress -= 1;
        return;
      }
      handled = true;
      closeRef.current();
    };
    window.addEventListener("popstate", onPop);

    return () => {
      window.removeEventListener("popstate", onPop);
      // Closed by Escape, a button or an outside tap: drop our own entry.
      if (!handled && pushed && isSheetEntry(window.history.state)) {
        suppress += 1;
        window.setTimeout(() => {
          suppress = Math.max(0, suppress - 1);
        }, 700);
        window.history.back();
      }
    };
  }, [open]);
}
