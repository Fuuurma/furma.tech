import { buildHealthPayload } from "../../../lib/health-check.ts";

export function GET() {
  return Response.json(buildHealthPayload(), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
