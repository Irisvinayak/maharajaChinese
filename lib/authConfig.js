// EMAIL_VERIFICATION=true in .env turns on OTP email verification (sign-up) and forgot-password.
export const emailVerificationOn = () => String(process.env.EMAIL_VERIFICATION || "").toLowerCase() === "true";
