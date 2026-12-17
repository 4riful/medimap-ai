import nodemailer from "nodemailer";

const APP_NAME = process.env.APP_NAME || "MediMap AI";
const BRAND_COLOR = process.env.BRAND_COLOR || "#5B7ABA";

export const smtpConfigured = () => Boolean(process.env.SMTP_HOST);

const createTransport = () =>
  nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

const sender = () => `"${APP_NAME}" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`;

const escapeHtml = text =>
  String(text).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const sendReminderMail = async (to, { patientName, doctorName, when }) => {
  await createTransport().sendMail({
    from: sender(),
    to,
    subject: `Reminder: your appointment on ${when}`,
    html: `
      <h2>Appointment reminder</h2>
      <p>Hello ${escapeHtml(patientName)},</p>
      <p>This is a reminder of your appointment with ${escapeHtml(doctorName)} on <strong>${escapeHtml(when)}</strong>.</p>
      <p>If you can't come, please reschedule or cancel it from My Appointments on ${escapeHtml(APP_NAME)}.</p>
    `
  });
};

export const sendVerificationMail = async (to, link) => {
  const transporter = createTransport();

  await transporter.sendMail({
    from: sender(),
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
