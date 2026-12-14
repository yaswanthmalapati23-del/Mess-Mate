import confetti from 'canvas-confetti';

let workerFreeFire: confetti.CreateTypes | null = null;

/**
 * Triggers confetti on the main thread (`useWorker: false`) so strict
 * Content-Security-Policy headers without `worker-src blob:` never log errors.
 */
export function fireConfetti(options?: confetti.Options): void {
  if (typeof window === 'undefined') return;
  try {
    if (!workerFreeFire) {
      workerFreeFire = confetti.create(undefined, {
        resize: true,
        useWorker: false,
      });
    }
    workerFreeFire({
      disableForReducedMotion: true,
      ...options,
    });
  } catch {
    // Decorative animation should never break meal logging
  }
}
