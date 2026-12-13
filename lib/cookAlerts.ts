// Android Chrome forbids `new Notification()` (TypeError "Illegal constructor"): pages must go
// through the service worker registration. Never throws: a missing notification must not take
// down cook mode mid-timer.
export function showSystemNotification(title: string, options: NotificationOptions) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then((registration) => registration.showNotification(title, options))
        .catch(() => {});
      return;
    }
    new Notification(title, options);
  } catch {
    // unsupported here: the in-page banner and beep still fire
  }
}

// one context for the page's lifetime: browsers (iOS Safari especially) cap how many can be open,
// and the repeating timer alarm would otherwise create a new one every few seconds
let beepContext: AudioContext | null = null;

export function playBeep() {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  beepContext ??= new Ctx();
  const ctx = beepContext;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.frequency.value = 880;
  gain.gain.setValueAtTime(0.3, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start();
  oscillator.stop(ctx.currentTime + 0.6);
}
