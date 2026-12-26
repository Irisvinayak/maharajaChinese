import { ok } from "@/lib/api";
import { emailVerificationOn } from "@/lib/authConfig";

export async function GET() {
  return ok({ emailVerification: emailVerificationOn() });
}
