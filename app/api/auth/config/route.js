import { ok } from "@/lib/api";
import { emailVerificationOn, passwordResetOn } from "@/lib/authConfig";

export async function GET() {
  return ok({ emailVerification: emailVerificationOn(), passwordReset: passwordResetOn() });
}
