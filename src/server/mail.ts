import "server-only";
import { env } from "./env";

type Mail = { to: string; subject: string; text: string; html?: string };

/**
 * Pluggable mailer. In development the "console" driver prints the email (including
 * password-reset links) to the server log instead of sending it.
 */
export async function sendMail(mail: Mail) {
  if (env.MAIL_DRIVER === "resend" && env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: env.MAIL_FROM, ...mail }),
    });
    if (!res.ok) {
      console.error("[mail] Resend error", res.status, await res.text().catch(() => ""));
      throw new Error("Email could not be sent");
    }
    return;
  }
  console.info(`\n[mail:console] To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
}
