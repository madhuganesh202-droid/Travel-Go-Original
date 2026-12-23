import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export type DeliveryStatus = 'sent' | 'inbox' | 'failed';

export interface EmailSendResult {
  status: DeliveryStatus;
  note: string | null;
}

let cachedTransporter: Transporter | null = null;
let cachedConfigKey = '';

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST ?? '').trim();
  const portRaw = Number(process.env.SMTP_PORT ?? '587');
  const port = Number.isFinite(portRaw) && portRaw > 0 && portRaw <= 65535 ? portRaw : 587;
  const user = (process.env.SMTP_USER ?? '').trim();
  const pass = (process.env.SMTP_PASS ?? '').trim();
  const from = (process.env.SMTP_FROM ?? '').trim() || user;
  const configured = Boolean(host && from && ((user && pass) || port === 25 || port === 1025));
  return { host, port, user, pass, from, configured };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig().configured;
}

function getTransporter(): { transporter: Transporter; from: string } | null {
  const cfg = getSmtpConfig();
  if (!cfg.configured) return null;

  const key = `${cfg.host}:${cfg.port}:${cfg.user}:${cfg.from}`;
  if (!cachedTransporter || cachedConfigKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      ...(cfg.user && cfg.pass ? { auth: { user: cfg.user, pass: cfg.pass } } : {}),
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
    cachedConfigKey = key;
  }

  return { transporter: cachedTransporter, from: cfg.from };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildHtmlEmail(subject: string, body: string, type: 'booking_confirmation' | 'cancellation_alert' | 'account_welcome'): string {
  const accentColor =
    type === 'booking_confirmation'
      ? '#059669'
      : type === 'cancellation_alert'
        ? '#DC2626'
        : '#2563EB';
  const badgeLabel =
    type === 'booking_confirmation'
      ? 'Booking Confirmed'
      : type === 'cancellation_alert'
        ? 'Booking Cancelled'
        : 'Welcome to TravelGo';

  const safeSubject = escapeHtml(subject);
  const safeBody = escapeHtml(body).replace(/\n/g, '<br />');

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F172A;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:20px 24px;border-bottom:1px solid #F1F5F9;background:#EFF6FF;">
          <div style="font-size:16px;font-weight:700;color:#1D4ED8;">TravelGo</div>
          <div style="margin-top:4px;font-size:12px;font-weight:600;color:${accentColor};">${badgeLabel}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <h1 style="margin:0 0 12px;font-size:18px;font-weight:700;color:#0F172A;">${safeSubject}</h1>
          <div style="font-size:14px;line-height:1.6;color:#334155;">${safeBody}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:14px 24px;background:#F8FAFC;border-top:1px solid #F1F5F9;font-size:12px;color:#64748B;">
          This notification was sent for your TravelGo account. If you did not request this action, please change your password right away.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function deliverEmailNotification(params: {
  to: string;
  subject: string;
  body: string;
  type: 'booking_confirmation' | 'cancellation_alert' | 'account_welcome';
}): Promise<EmailSendResult> {
  const clean = getTransporter();
  if (!clean) {
    return {
      status: 'inbox',
      note: 'Saved privately in your TravelGo Mail Inbox.',
    };
  }

  try {
    await clean.transporter.sendMail({
      from: clean.from,
      to: params.to,
      subject: params.subject,
      text: params.body,
      html: buildHtmlEmail(params.subject, params.body, params.type),
    });
    return {
      status: 'sent',
      note: `Delivered to ${params.to}.`,
    };
  } catch (err) {
    console.error('Outbound email delivery failed:', err instanceof Error ? err.message : 'SMTP error');
    return {
      status: 'failed',
      note: 'Saved in your TravelGo Mail Inbox (external mail server could not deliver).',
    };
  }
}
