import nodemailer from 'nodemailer';
import { execute, json, rows } from './db';
import { trackingPath, type OrderRow } from './commerce';
import { orderLabel, type OrderStatus, type Snapshot } from './commerce-model';
import { appOrigin } from './security';
import { site } from './store';
import { dueMail } from './mail-retry';

export const dueOrderMail = dueMail('state', 'updated_at', 'attempts');

export async function deliverOrderMail(id: string, only?: { event: OrderStatus; recipient: string }) {
  const [order] = await rows<OrderRow>(
    'SELECT * FROM commerce_orders WHERE id=?',
    [id],
  );
  if (!order) return;
  const jobs = only ? [only] : await rows<{ event: OrderStatus; recipient: string }>(
    "SELECT event,recipient FROM commerce_mail WHERE order_id=? AND state<>'sent' ORDER BY updated_at",
    [id],
  );
  const adminRecipient =
    (await site()).notificationTo || process.env.NOTIFICATION_TO;
  const snapshot = json<Snapshot>(order.snapshot);
  for (const job of jobs) {
    const claim = await execute(
      "UPDATE commerce_mail SET state='sending',attempts=attempts+1 WHERE order_id=? AND event=? AND recipient=? AND " +
        (only ? dueOrderMail : "(state IN ('pending','failed') OR (state='sending' AND updated_at<DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 15 MINUTE)))"),
      [id, job.event, job.recipient],
    );
    if (!claim.affectedRows) continue;
    let state = 'failed';
    try {
      const to = job.recipient === 'admin' ? adminRecipient : order.email;
      if (!process.env.SMTP_HOST || !process.env.SMTP_FROM || !to)
        throw new Error('SMTP configuration');
      const secure = process.env.SMTP_SECURE === 'true';
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || (secure ? 465 : 587)),
        secure,
        requireTLS: !secure,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
          : undefined,
        disableFileAccess: true,
        disableUrlAccess: true,
        connectionTimeout: 4500,
        greetingTimeout: 4500,
        socketTimeout: 6500,
      });
      const title = orderLabel(
        job.event,
        job.recipient === 'admin' ? 'tr' : order.locale,
      );
      const url =
        job.recipient === 'admin'
          ? appOrigin() + '/admin/siparisler'
          : appOrigin() + trackingPath(id, order.locale);
      const escape = (value: string) =>
        value.replace(
          /[&<>"']/g,
          (c) =>
            ({
              '&': '&amp;',
              '<': '&lt;',
              '>': '&gt;',
              '"': '&quot;',
              "'": '&#39;',
            })[c] || c,
        );
      const lines = snapshot.lines.map((line) =>
        [line.quantity + ' × ' + line.name, line.option]
          .filter(Boolean)
          .join(' · '),
      );
      const result = await transport.sendMail({
        from: process.env.SMTP_FROM,
        to,
        subject: 'Mirbahçe · ' + title + ' · ' + id,
        messageId:
          '<' +
          id +
          '.' +
          job.event +
          '.' +
          job.recipient +
          '@' +
          new URL(appOrigin()).hostname +
          '>',
        text: ['Mirbahçe', title, id, ...lines, url].join('\n'),
        html:
          '<main style="background:#f6f4ee;color:#26382d;padding:32px;font-family:Arial"><strong>Mirbahçe</strong><h1>' +
          escape(title) +
          '</h1><p>' +
          id +
          '</p><ul>' +
          lines.map((line) => '<li>' + escape(line) + '</li>').join('') +
          '</ul><p><a href="' +
          escape(url) +
          '">' +
          escape(title) +
          '</a></p></main>',
      });
      if (result.accepted.length) state = 'sent';
    } catch (error) {
      console.error(
        'Order email failed',
        id,
        job.event,
        job.recipient,
        (error as { code?: string }).code || 'SMTP',
      );
    }
    await execute(
      'UPDATE commerce_mail SET state=?,updated_at=UTC_TIMESTAMP(3) WHERE order_id=? AND event=? AND recipient=?',
      [state, id, job.event, job.recipient],
    );
  }
  return jobs.length;
}
