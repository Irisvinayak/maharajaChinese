import { v2 as cloudinary } from "cloudinary";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";

export const runtime = "nodejs";
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function POST(req) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return fail("Image upload is not configured (Cloudinary keys missing)", 503);
  }

  let file;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return fail("Invalid upload");
  }
  if (!file || typeof file === "string") return fail("No file");
  if (!TYPES.includes(file.type)) return fail("Only JPG, PNG or WebP images");
  if (file.size > MAX_BYTES) return fail("Image must be under 4 MB");

  cloudinary.config({ cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET });
  const buffer = Buffer.from(await file.arrayBuffer());
  try {
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: "maharaja/dishes", transformation: [{ width: 800, crop: "limit", quality: "auto" }] }, (err, r) =>
          err ? reject(err) : resolve(r)
        )
        .end(buffer);
    });
    return ok({ url: result.secure_url });
  } catch {
    return fail("Upload failed", 502);
  }
}
