import type { DatabaseSync } from 'node:sqlite';

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface SendEmailInput {
  to: string;
  recipientName: string;
  templateType:
    | 'donation_receipt'
    | 'org_approved'
    | 'org_rejected'
    | 'org_docs_required'
    | 'campaign_approved'
    | 'campaign_rejected'
    | 'otp_verify'
    | 'password_reset';
  subject: string;
  html: string;
  text: string;
  attachment?: EmailAttachment;
}

export function getActiveEmailProvider(): 'resend' | 'sendgrid' | 'smtp_sandbox' {
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0) {
    return 'resend';
  }
  if (process.env.SENDGRID_API_KEY && process.env.SENDGRID_API_KEY.trim().length > 0) {
    return 'sendgrid';
  }
  return 'smtp_sandbox';
}

export async function sendPlatformEmail(
  db: DatabaseSync,
  input: SendEmailInput
): Promise<{ provider: string; status: string; messageId: string }> {
  const provider = getActiveEmailProvider();
  const fromEmail = process.env.EMAIL_FROM || 'GiveHope – Helping Hands <noreply@givehope.org>';
  let deliveryStatus = 'Queued (Sandbox)';
  let messageId = `sandbox_${Date.now()}`;

  try {
    if (provider === 'resend' && process.env.RESEND_API_KEY) {
      const payload: Record<string, unknown> = {
        from: fromEmail,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      };
      if (input.attachment) {
        payload.attachments = [
          {
            filename: input.attachment.filename,
            content: input.attachment.content.toString('base64'),
          },
        ];
      }
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = (await res.json()) as { id?: string };
        deliveryStatus = 'Sent';
        messageId = json.id || `resend_${Date.now()}`;
      } else {
        const errBody = await res.text();
        console.error('Resend API delivery error:', errBody);
        deliveryStatus = 'Failed';
      }
    } else if (provider === 'sendgrid' && process.env.SENDGRID_API_KEY) {
      const senderMatch = fromEmail.match(/<([^>]+)>/);
      const cleanFrom = senderMatch ? senderMatch[1] : fromEmail;
      const payload: Record<string, unknown> = {
        personalizations: [{ to: [{ email: input.to, name: input.recipientName }] }],
        from: { email: cleanFrom, name: 'GiveHope – Helping Hands' },
        subject: input.subject,
        content: [
          { type: 'text/plain', value: input.text },
          { type: 'text/html', value: input.html },
        ],
      };
      if (input.attachment) {
        payload.attachments = [
          {
            content: input.attachment.content.toString('base64'),
            filename: input.attachment.filename,
            type: input.attachment.contentType,
            disposition: 'attachment',
          },
        ];
      }
      const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (res.ok || res.status === 202) {
        deliveryStatus = 'Sent';
        messageId = res.headers.get('x-message-id') || `sendgrid_${Date.now()}`;
      } else {
        const errBody = await res.text();
        console.error('SendGrid API delivery error:', errBody);
        deliveryStatus = 'Failed';
      }
    }
  } catch (err) {
    console.error('Email dispatch exception:', err);
    deliveryStatus = provider === 'smtp_sandbox' ? 'Queued (Sandbox)' : 'Failed';
  }

  db.prepare(
    `INSERT INTO email_logs
     (recipient_email, recipient_name, template_type, subject, provider, delivery_status, provider_message_id, has_pdf_attachment, preview_text)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    input.to,
    input.recipientName,
    input.templateType,
    input.subject,
    provider,
    deliveryStatus,
    messageId,
    input.attachment ? 1 : 0,
    input.text.slice(0, 600)
  );

  return { provider, status: deliveryStatus, messageId };
}
