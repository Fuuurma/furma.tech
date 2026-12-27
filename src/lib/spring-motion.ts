import { EASE_OUT_EXPO } from "./motion.ts";

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass?: number;
  restDelta?: number;
  restSpeed?: number;
}

export interface SpringState {
  value: number;
  velocity: number;
}

export const EASE_OUT_EXPO_CSS = `cubic-bezier(${EASE_OUT_EXPO.join(", ")})`;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function stepSpring(
  state: SpringState,
  target: number,
  config: SpringConfig,
  dtSeconds: number,
): { state: SpringState; settled: boolean } {
  const mass = config.mass ?? 1;
  const restDelta = config.restDelta ?? 0.001;
  const restSpeed = config.restSpeed ?? 0.001;
  const clampedDt = clamp(dtSeconds, 0, 0.064);

  if (clampedDt === 0) {
    const settled =
      Math.abs(state.value - target) <= restDelta &&
      Math.abs(state.velocity) <= restSpeed;
    return { state, settled };
  }

  const maxStep = 1 / 120;
  const steps = Math.max(1, Math.ceil(clampedDt / maxStep));
  const step = clampedDt / steps;

  let value = state.value;
  let velocity = state.velocity;

  for (let i = 0; i < steps; i += 1) {
    const springForce = -config.stiffness * (value - target);
    const damperForce = -config.damping * velocity;
    const acceleration = (springForce + damperForce) / mass;
    velocity += acceleration * step;
    value += velocity * step;
  }

  if (
    Math.abs(value - target) <= restDelta &&
    Math.abs(velocity) <= restSpeed
  ) {
    return { state: { value: target, velocity: 0 }, settled: true };
  }

  return { state: { value, velocity }, settled: false };
}
