import nodemailer from 'nodemailer';
import { tk } from './format';

function siteUrl() {
  const value = process.env.SITE_URL?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

function channelConfig(channel) {
  const site = siteUrl();
  const required = channel === 'email'
    ? ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'NOTIFY_EMAIL']
    : ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'];
  const missing = required.filter(key => !process.env[key]?.trim());
  if (!site) missing.push('SITE_URL');
  if (channel === 'email' && process.env.SMTP_PORT?.trim()
    && (!Number.isInteger(Number(process.env.SMTP_PORT)) || Number(process.env.SMTP_PORT) < 1 || Number(process.env.SMTP_PORT) > 65535))
    return { error: 'SMTP_PORT must be a valid port number.' };
  if (missing.length) return { error: `Not configured: ${missing.join(', ')}.` };
  return { site };
}

function orderMessage(order, site) {
  const items = order.items.map(item => `- ${item.qty} x ${item.name} @ ${tk(item.price)} = ${tk(item.qty * item.price)}`);
  return [
    `New Nasta order: ${order.code}`,
    `Customer: ${order.name}`,
    `Phone: ${order.phone}`,
    `Address: ${order.address}`,
    'Items:',
    ...items,
    `Subtotal: ${tk(order.subtotal)}`,
    `Delivery charge: ${tk(order.delivery)}`,
    `Total: ${tk(order.total)}`,
    `Payment method: ${order.payment}`,
    `Transaction ID: ${order.trx || 'Not provided'}`,
    `Admin order: ${site}/admin/orders/${order.id}`
  ].join('\n');
}

function splitTelegramText(text) {
  const chunks = [];
  let chunk = '';
  for (const line of text.split('\n')) {
    if (line.length > 3900) {
      if (chunk) chunks.push(chunk);
      chunk = '';
      for (let i = 0; i < line.length; i += 3900) chunks.push(line.slice(i, i + 3900));
      continue;
    }
    if (chunk && chunk.length + line.length + 1 > 3900) {
      chunks.push(chunk);
      chunk = '';
    }
    chunk += `${chunk ? '\n' : ''}${line}`;
  }
  if (chunk) chunks.push(chunk);
  return chunks;
}

async function sendEmail(text, subject) {
  const config = channelConfig('email');
  if (config.error) {
    console.error(`[notifications] Email not sent: ${config.error}`);
    return { ok: false, message: config.error };
  }
  const port = Number(process.env.SMTP_PORT);
  let transporter;
  try {
    transporter = createEmailTransporter(port);
    await transporter.sendMail({
      from: process.env.SMTP_USER,
      to: process.env.NOTIFY_EMAIL,
      subject,
      text
    });
    return { ok: true, message: 'Sent.' };
  } catch {
    console.error('[notifications] Email delivery failed.');
    return { ok: false, message: 'Failed. Check the server logs.' };
  } finally {
    try {
      transporter?.close();
    } catch {
      console.error('[notifications] Email transport close failed.');
    }
  }
}

function createEmailTransporter(port) {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000
  });
}

export async function sendPasswordResetEmail(email, resetUrl) {
  const required = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS'];
  const missing = required.some(key => !process.env[key]?.trim());
  const port = Number(process.env.SMTP_PORT);
  if (missing || !Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('[notifications] Password reset email not sent: SMTP configuration is incomplete or invalid.');
    return;
  }

  let transporter;
  try {
    transporter = createEmailTransporter(port);
    await transporter.sendMail({
      from: process.env.SMTP_USER,
      to: email,
      subject: 'Reset your Nasta password',
      text: `Use this link to reset your password within 30 minutes:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`
    });
  } catch {
    console.error('[notifications] Password reset email delivery failed.');
  } finally {
    try {
      transporter?.close();
    } catch {
      console.error('[notifications] Password reset email transport close failed.');
    }
  }
}

async function sendTelegram(text) {
  const config = channelConfig('telegram');
  if (config.error) {
    console.error(`[notifications] Telegram not sent: ${config.error}`);
    return { ok: false, message: config.error };
  }
  try {
    for (const part of splitTelegramText(text)) {
      const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: part }),
        signal: AbortSignal.timeout(10_000)
      });
      if (!response.ok || !(await response.json()).ok) throw new Error('Telegram delivery failed');
    }
    return { ok: true, message: 'Sent.' };
  } catch {
    console.error('[notifications] Telegram delivery failed.');
    return { ok: false, message: 'Failed. Check the server logs.' };
  }
}

export async function sendOrderNotifications(order) {
  const site = siteUrl();
  const text = site ? orderMessage(order, site) : '';
  if (!site) {
    console.error('[notifications] Order notifications not sent: SITE_URL is missing or invalid.');
    return;
  }
  const subject = `New Nasta order ${order.code}`;
  await Promise.all([sendEmail(text, subject), sendTelegram(text)]);
}

export async function sendTestNotifications() {
  const site = siteUrl();
  const text = `Nasta notification test\nAdmin: ${site ? `${site}/admin` : 'SITE_URL is not configured'}`;
  const [email, telegram] = await Promise.all([
    sendEmail(text, 'Nasta notification test'),
    sendTelegram(text)
  ]);
  return { email, telegram };
}
