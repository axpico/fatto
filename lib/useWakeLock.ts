import { useEffect } from "react";

export function useWakeLock(onUnavailable?: () => void) {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let notified = false;

    function notifyOnce() {
      if (notified) return;
      notified = true;
      onUnavailable?.();
    }

    async function acquire() {
      // the lock is released automatically when the page is hidden, and requesting it while
      // hidden always fails: only (re)acquire on the way back to visible
      if (document.visibilityState !== "visible") return;
      if (!("wakeLock" in navigator)) {
        notifyOnce();
        return;
      }
      try {
        lock = await navigator.wakeLock.request("screen");
      } catch {
        // wake lock negato/non disponibile: segnaliamo una volta sola, la cottura funziona comunque
        notifyOnce();
      }
    }

    acquire();
    document.addEventListener("visibilitychange", acquire);

    return () => {
      document.removeEventListener("visibilitychange", acquire);
      lock?.release().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onUnavailable è una callback one-shot catturata al mount
  }, []);
}
