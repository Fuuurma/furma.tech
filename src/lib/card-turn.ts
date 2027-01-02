const POSTED_PAUSE = 900;
const TURN_AWAY = 320;
const TURN_BACK = 620;
const PATIENCE = 600;
const DEPTH = "perspective(1600px)";

function still(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export async function turnCardAway(card: HTMLElement | null): Promise<void> {
  if (!card || still()) return;
  await wait(POSTED_PAUSE);
  const turn = card.animate(
    [
      { transform: `${DEPTH} rotateY(0deg)` },
      { transform: `${DEPTH} rotateY(-90deg)` },
    ],
    { duration: TURN_AWAY, easing: "cubic-bezier(0.55, 0, 0.85, 0.4)", fill: "forwards" },
  );
  await Promise.race([turn.finished.catch(() => {}), wait(TURN_AWAY + PATIENCE)]);
}

export function turnCardBack(card: HTMLElement | null): void {
  if (!card) return;
  for (const animation of card.getAnimations()) animation.cancel();
  if (still()) return;
  card.animate(
    [
      { transform: `${DEPTH} rotateY(90deg)` },
      { transform: `${DEPTH} rotateY(0deg)` },
    ],
    { duration: TURN_BACK, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
  );
}
