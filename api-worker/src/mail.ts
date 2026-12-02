// Transactional email through Cloudflare Email Sending (the EMAIL binding).
import type { Env } from "./env";

type Mail = { to: string; subject: string; text: string; html: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Wraps paragraphs (and an optional button) in Reborn's simple Candlelight email layout. */
function layout(paragraphs: string[], button?: { label: string; url: string }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#1C1814">${esc(p)}</p>`).join("");
  const btn = button
    ? `<p style="margin:24px 0"><a href="${esc(button.url)}" style="background:#9A5B0E;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;display:inline-block">${esc(button.label)}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#F1EFEA;padding:24px 12px;font-family:Georgia,'Times New Roman',serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:16px;padding:28px" cellpadding="0" cellspacing="0"><tr><td>
<p style="margin:0 0 20px;font-size:22px;font-weight:700;color:#9A5B0E">Reborn</p>${body}${btn}
<p style="margin:24px 0 0;font-size:13px;color:#6b625a">Reborn · Big ideas from great books, in one minute</p>
</td></tr></table></td></tr></table></body></html>`;
}

export async function sendMail(env: Env, m: Mail): Promise<void> {
  if (!env.EMAIL) {
    console.log("email (no EMAIL binding)", m.to, m.subject);
    return;
  }
  try {
    await env.EMAIL.send({
      from: { email: env.MAIL_FROM, name: env.MAIL_FROM_NAME || "Reborn" },
      to: m.to,
      subject: m.subject,
      text: m.text,
      html: m.html,
    } as any);
  } catch (e) {
    console.error("send email failed", (e as any)?.code ?? "", String(e));
  }
}

export function welcomeEmail(env: Env, to: string, name: string): Mail {
  const lines = [
    `Hi ${name},`,
    "Welcome to Reborn. Every day you'll find big ideas from great books and thinkers, each one short enough to read or listen to in a minute.",
    "Pick the topics you care about and Reborn shapes your feed around them. Save the ideas you love to a collection, and come back to them when you need them.",
  ];
  const url = env.WEB_BASE_URL + "/";
  return {
    to,
    subject: "Welcome to Reborn",
    text: lines.join("\n\n") + `\n\nStart reading: ${url}\n\nReborn`,
    html: layout(lines, { label: "Start reading", url }),
  };
}

export function resetEmail(env: Env, to: string, name: string, link: string): Mail {
  const lines = [
    `Hi ${name},`,
    "Someone asked to reset the password for your Reborn account. If it was you, use the button below within an hour to choose a new password.",
    "If it wasn't you, ignore this email and your password stays the same.",
  ];
  return {
    to,
    subject: "Reset your Reborn password",
    text: `${lines[0]}\n\n${lines[1]}\n\n${link}\n\n${lines[2]}\n\nReborn`,
    html: layout(lines, { label: "Choose a new password", url: link }),
  };
}

export function passwordChangedEmail(env: Env, to: string, name: string): Mail {
  const lines = [
    `Hi ${name},`,
    "The password for your Reborn account was just changed.",
    "If you didn't do this, reset your password straight away from the sign-in screen.",
  ];
  return { to, subject: "Your Reborn password was changed", text: lines.join("\n\n") + "\n\nReborn", html: layout(lines) };
}
