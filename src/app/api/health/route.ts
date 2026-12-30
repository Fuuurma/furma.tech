import { resolveEventDataset } from "../../../lib/event-dataset.ts";
import { buildHealthResponse } from "../../../lib/health-check.ts";

export async function GET() {
  const resolution = await resolveEventDataset();
  const { status, body } = buildHealthResponse(
    undefined,
    undefined,
    resolution.kind,
  );
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
