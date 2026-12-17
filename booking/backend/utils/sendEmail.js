import nodemailer from "nodemailer";

const APP_NAME = process.env.APP_NAME || "MediMap AI";
const BRAND_COLOR = process.env.BRAND_COLOR || "#5B7ABA";

export const sendVerificationMail = async (to, link) => {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  await transporter.sendMail({
    from: `"${APP_NAME}" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
    to,
    subject: "Verify your email",
    html: `
      <h2>Welcome to ${APP_NAME}</h2>
      <p>Click the button below (or paste the URL in your browser) to verify your account:</p>
      <p><a href="${link}" style="padding:10px 18px;background:${BRAND_COLOR};color:#fff;border-radius:6px;text-decoration:none">Verify email</a></p>
      <p>If you did not create an account, please ignore this message.</p>
    `
  });

  // Log only the recipient: the message body contains the account's verification link
  console.log("Verification email sent to", to);
};
