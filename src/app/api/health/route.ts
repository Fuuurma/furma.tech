import { buildHealthResponse } from "../../../lib/health-check.ts";

export function GET() {
  const { status, body } = buildHealthResponse();
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
