/** Motion values, following Apple's fluid-interface guidance (springs, momentum projection). */

/** Critically damped default: no overshoot. */
export const SPRING = { type: 'spring', bounce: 0, duration: 0.4 } as const;
/** For things the finger threw (sheet flick, week swipe): a little bounce. */
export const SPRING_MOMENTUM = { type: 'spring', bounce: 0.15, duration: 0.35 } as const;
/** Reduced motion: a short cross-fade instead of movement. */
export const FADE = { duration: 0.2, ease: 'easeOut' } as const;

/** Where a flick would come to rest (Apple's deceleration projection). */
export function project(velocity: number, decelerationRate = 0.998): number {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}
