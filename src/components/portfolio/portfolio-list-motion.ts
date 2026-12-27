import { motionDuration } from "../../lib/motion.ts";
import { EASE_OUT_EXPO_CSS } from "../../lib/spring-motion.ts";

export const LIST_ROW_TIMING = {
  delayChildren: 0.18,
  staggerChildren: 0.07,
} as const;

export interface ListMotionStyle {
  opacity: number;
  transform: string;
  filter?: string;
  transition: string;
}

export function rowIndexStyle(expanded: boolean): ListMotionStyle {
  const timing = `${motionDuration.base}s ${EASE_OUT_EXPO_CSS}`;
  return {
    opacity: expanded ? 0.7 : 0.35,
    transform: expanded ? "scale(1.2)" : "scale(1)",
    transition: `opacity ${timing}, transform ${timing}`,
  };
}

export function expandChildStyle(
  expanded: boolean,
  order: number,
): ListMotionStyle {
  const delay = expanded
    ? LIST_ROW_TIMING.delayChildren + order * LIST_ROW_TIMING.staggerChildren
    : 0;
  const timing = `${motionDuration.slow}s ${EASE_OUT_EXPO_CSS} ${delay}s`;
  return {
    opacity: expanded ? 1 : 0,
    transform: expanded ? "translate3d(0, 0, 0)" : "translate3d(0, 20px, 0)",
    filter: expanded ? "blur(0px)" : "blur(6px)",
    transition: `opacity ${timing}, transform ${timing}, filter ${timing}`,
  };
}

export function previewVisualStyle(expanded: boolean): ListMotionStyle {
  const delay = expanded ? LIST_ROW_TIMING.delayChildren : 0;
  const timing = `${motionDuration.slow}s ${EASE_OUT_EXPO_CSS} ${delay}s`;
  return {
    opacity: expanded ? 1 : 0.85,
    transform: expanded ? "scale(1)" : "scale(0.92)",
    transition: `opacity ${timing}, transform ${timing}`,
  };
}
