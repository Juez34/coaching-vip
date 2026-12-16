"use client";

import { useEffect } from "react";

export function useScreenWakeLock(active) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let disposed = false;
    let lock = null;
    let pending = false;
    async function acquire() {
      if (disposed || pending || lock || document.visibilityState !== "visible") return;
      pending = true;
      try {
        const acquired = await navigator.wakeLock.request("screen");
        if (disposed || document.visibilityState !== "visible") {
          await acquired.release();
          return;
        }
        lock = acquired;
        acquired.addEventListener("release", () => { if (lock === acquired) lock = null; });
      } catch {
        // The browser or battery settings may refuse a wake lock.
      } finally {
        pending = false;
      }
    }
    function onVisibilityChange() {
      if (document.visibilityState === "visible") acquire();
      else if (lock) { lock.release().catch(() => {}); lock = null; }
    }
    acquire();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (lock) lock.release().catch(() => {});
    };
  }, [active]);
}
