export const ERROR_PAGE_MESSAGE =
  "An unexpected error occurred. You can try again, or browse the work and write when ready.";

export function errorDebugDetail(
  error: { name?: string; message?: string; stack?: string } | null | undefined,
): string | null {
  if (!error) return null;
  const message = error.message?.trim() ?? "";
  const stack = error.stack?.trim() ?? "";
  if (!message && !stack) return null;
  if (stack && message && !stack.includes(message)) {
    return `${message}\n\n${stack}`;
  }
  return stack || message;
}
