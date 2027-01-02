let settle: (() => void) | null = null;

export function routeArrived(): void {
  if (!settle) return;
  window.scrollTo({ top: 0, behavior: "instant" });
  settle();
  settle = null;
}

export function nextRoute(limit: number): Promise<void> {
  settle?.();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, limit);
    settle = () => {
      clearTimeout(timer);
      resolve();
    };
  });
}
