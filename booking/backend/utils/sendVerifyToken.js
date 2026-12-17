import { sendVerificationMail } from "./sendEmail.js";

// Without SMTP settings (local development) the link is printed so the account can still be verified
export default async function sendVerify(email, token) {
  const link = `${process.env.FRONTEND_URL}/verify?token=${token}`;
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;

  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    try {
      await sendVerificationMail(email, link);
    } catch (err) {
      console.error("Verification email failed:", err.message, "- link:", link);
    }
  } else {
    console.log("SMTP not configured. Verification link:", link);
  }
}
