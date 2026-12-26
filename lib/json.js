// Safe JSON body reader for API routes.
export async function readJson(req) {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
