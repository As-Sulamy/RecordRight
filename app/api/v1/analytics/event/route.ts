// POST /api/v1/analytics/event — the only server endpoint that receives anything from the app
// (docs/API_CONTRACT.md). Counts only; see lib/analytics/schema.ts for what is allowed in.

import { MAX_BODY_BYTES, validateAnalyticsEvent } from "@/lib/analytics/schema";
import { recordEvent } from "@/lib/analytics/store";

const NO_STORE = { "Cache-Control": "no-store" };

function reject(error: string) {
  // A 400 here can mean a privacy bug upstream, so the developer should see it. The message names
  // the rule broken, never the value sent.
  console.warn(`[analytics] rejected event: ${error}`);
  return Response.json({ accepted: false, error }, { status: 400, headers: NO_STORE });
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    return reject("content-type must be application/json");

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return reject("body too large");
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return reject("body too large");

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return reject("body is not valid JSON");
  }

  const result = validateAnalyticsEvent(body);
  if (!result.ok) return reject(result.error);

  recordEvent(result.event);
  return Response.json({ accepted: true }, { status: 202, headers: NO_STORE });
}
