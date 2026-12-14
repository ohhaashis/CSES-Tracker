/** A small, one-shot confetti burst. Skipped when the user prefers reduced motion. */
export async function celebrate(): Promise<void> {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const { default: confetti } = await import('canvas-confetti');
  await confetti({
    particleCount: 70,
    spread: 70,
    startVelocity: 35,
    scalar: 0.8,
    ticks: 140,
    origin: { y: 0.75 },
    disableForReducedMotion: true,
  });
}
