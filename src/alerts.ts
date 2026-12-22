import { escapeHtml } from "./template.ts";

const TITLES: Record<string, string> = {
  "Email Form": "Newsletter signup",
  "General Contact Form": "Contact message",
  "donation form": "Donation form",
  "Event Registration Form": "Event registration",
};
const LABELS: Record<string, string> = {
  "Newsletter Email 2": "Email",
  "Email 3": "Email",
  "Subject 3": "Subject",
  "Field 2": "Message",
  "First Name 2": "First name",
};

export interface Alert {
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

/** Turns a form submission into the email sent to the office. */
export function buildAlert(form: string, page: string, fields: Record<string, string>): Alert {
  const title = TITLES[form] ?? form;
  // Headers must stay on one line, whatever someone typed into the form.
  const who = (fields["Name"] || fields["First Name 2"] || "").replace(/\s+/g, " ").trim().slice(0, 80);
  const rows = Object.entries(fields)
    .filter(([, value]) => value !== "" && value !== "false")
    .map(([name, value]) => [LABELS[name] ?? name, value === "true" ? "Yes" : value] as const);
  const from = page ? `Sent from ${page} on the website.` : "Sent from the website.";
  const replyTo = Object.entries(fields).find(([name, value]) => name.includes("Email") && value)?.[1];
  return {
    subject: who ? `${title}: ${who}` : title,
    text: `${title}\n\n${rows.map(([name, value]) => `${name}: ${value}`).join("\n")}\n\n${from}\n`,
    html:
      `<h2>${escapeHtml(title)}</h2><table cellpadding="6">` +
      rows.map(([name, value]) =>
        `<tr><td valign="top"><strong>${escapeHtml(name)}</strong></td><td style="white-space:pre-wrap">${escapeHtml(value)}</td></tr>`,
      ).join("") +
      `</table><p>${escapeHtml(from)}</p>`,
    ...(replyTo ? { replyTo } : {}),
  };
}

/** Emails the office. The submission is already saved, so a failure is logged, not shown to the visitor. */
export async function sendAlert(env: Env, id: string, alert: Alert): Promise<void> {
  try {
    await env.EMAIL.send({
      from: { email: env.ALERT_FROM, name: "Alpha Ministries website" },
      to: env.ALERT_TO,
      ...(env.ALERT_BCC ? { bcc: env.ALERT_BCC } : {}),
      ...alert,
    });
  } catch (error) {
    const code = error instanceof Error && "code" in error ? String(error.code) : "unknown";
    console.error(JSON.stringify({ message: "form alert not sent", submission: id, code, error: String(error) }));
  }
}
