import confetti from 'canvas-confetti'

const COLORS = ['#1fb37b', '#ffc233', '#3ba8ff', '#ff8a3d', '#8b5cf6']

/** Confetti for big moments. Skipped when the phone asks for reduced motion. */
export function celebrate() {
  confetti({ particleCount: 120, spread: 80, origin: { y: 0.35 }, colors: COLORS, disableForReducedMotion: true })
}

export const haptic = {
  tap: () => navigator.vibrate?.(8),
  good: () => navigator.vibrate?.(15),
  bad: () => navigator.vibrate?.([30, 40, 30]),
}
