import { NextResponse, type NextRequest } from "next/server.js";
import {
  contentSecurityPolicy,
  generateNonce,
  NONCE_HEADER,
} from "./lib/security-headers.ts";

const isDevelopment = process.env.NODE_ENV === "development";

export function proxy(request: NextRequest) {
  if (isDevelopment) {
    return NextResponse.next();
  }

  const nonce = generateNonce();
  const policy = contentSecurityPolicy(false, nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(NONCE_HEADER, nonce);
  requestHeaders.set("Content-Security-Policy", policy);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}
