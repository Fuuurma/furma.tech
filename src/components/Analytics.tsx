declare global {
  interface Window {
    va?: (
      type: string,
      payload: { eventName: string; data?: Record<string, unknown> },
    ) => void;
  }
}

export function Analytics() {
  return null;
}
