// GET /api/v1/health — liveness check for the developer during setup and deploy. Not used by the app.

// Not exported: route files may only export route handlers and segment config.
const API_VERSION = "1.0.0";

export async function GET() {
  return Response.json({ status: "ok", version: API_VERSION }, { headers: { "Cache-Control": "no-store" } });
}
