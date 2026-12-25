export const ROUTE_FOCUS_TARGET_ID = "main-content";

export type RouteFocusInput = {
  lastPathname: string | null;
  pathname: string;
  hash: string;
};

export function shouldMoveRouteFocus({
  lastPathname,
  pathname,
  hash,
}: RouteFocusInput): boolean {
  return lastPathname !== null && lastPathname !== pathname && hash === "";
}
