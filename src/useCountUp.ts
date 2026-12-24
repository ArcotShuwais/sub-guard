import { useEffect, useRef, useState } from "react";

/** True when the phone asks for less motion. */
export function reducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Count a number up on the first paint and glide to new values.
 * With reduced motion the value is shown at once.
 */
export function useCountUp(target: number, duration = 720): number {
  const quiet = reducedMotion();
  const [value, setValue] = useState(() => (quiet ? target : 0));
  const fromRef = useRef(quiet ? target : 0);

  useEffect(() => {
    if (quiet) {
      fromRef.current = target;
      setValue(target);
      return;
    }
    const from = fromRef.current;
    if (from === target) return;
    let frame = 0;
    let start = 0;
    const step = (now: number) => {
      if (!start) start = now;
      const part = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - part, 3);
      setValue(from + (target - from) * eased);
      if (part < 1) {
        frame = requestAnimationFrame(step);
      } else {
        fromRef.current = target;
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, quiet]);

  return value;
}
