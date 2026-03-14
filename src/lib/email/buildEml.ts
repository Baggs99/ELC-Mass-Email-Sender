/**
 * Build valid RFC-822 style .eml file content for Outlook-friendly draft emails.
 * Uses X-Unsent: 1 and multipart/alternative for optimal draft behavior.
 */

import { markdownToHtml, htmlToPlainText, markdownToPlainText } from "./markdownToHtml";

export interface EmlOptions {
  from?: string;
  to: string;
  subject: string;
  bodyText?: string;
  bodyHtml?: string;
  cc?: string;
  bcc?: string;
  replyTo?: string;
  senderName?: string;
}

const CRLF = "\r\n";

function rfc822Date(): string {
  return new Date().toUTCString().replace(" GMT", " +0000");
}

function generateMessageId(): string {
  const t = Date.now().toString(36);
  const r = Math.random().toString(36).slice(2, 10);
  return `<${t}.${r}@elc.local>`;
}

function normalizeToCrlf(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n/g, CRLF);
}

export function buildEml(options: EmlOptions): string {
  const { to, subject, cc, bcc, replyTo, senderName } = options;

  let bodyText = options.bodyText?.trim() ?? "";
  let bodyHtml = options.bodyHtml?.trim() ?? "";

  // Auto-generate one from the other
  if (bodyHtml && !bodyText) {
    bodyText = htmlToPlainText(bodyHtml);
  } else if (bodyText && !bodyHtml) {
    bodyHtml = markdownToHtml(bodyText);
    bodyText = markdownToPlainText(bodyText);
  } else if (!bodyText && !bodyHtml) {
    bodyText = "";
    bodyHtml = "";
  }

  const fromEmail = options.from ?? process.env.ELC_SENDER_EMAIL ?? "dan.baglini@yale.edu";
  const fromName = senderName ?? process.env.ELC_SENDER_NAME ?? "Dan Baglini";
  const fromHeader =
    fromName && fromName.trim()
      ? `${fromName.trim()} <${fromEmail}>`
      : fromEmail;

  const boundary = `boundary_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  const headers: string[] = [
    `From: ${fromHeader}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    `Date: ${rfc822Date()}`,
    `Message-ID: ${generateMessageId()}`,
    `MIME-Version: 1.0`,
    `X-Unsent: 1`,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];

  if (cc) headers.splice(3, 0, `Cc: ${cc}`);
  if (bcc) headers.splice(3, 0, `Bcc: ${bcc}`);
  if (replyTo) headers.splice(3, 0, `Reply-To: ${replyTo}`);

  const plainPart = [
    `--${boundary}`,
    `Content-Type: text/plain; charset="UTF-8"`,
    `Content-Transfer-Encoding: 8bit`,
    "",
    normalizeToCrlf(bodyText),
    "",
  ].join(CRLF);

  const wrappedHtml =
    bodyHtml.startsWith("<html") ? bodyHtml : `<html><body>${bodyHtml}</body></html>`;

  const htmlPart = [
    `--${boundary}`,
    `Content-Type: text/html; charset="UTF-8"`,
    `Content-Transfer-Encoding: 8bit`,
    "",
    normalizeToCrlf(wrappedHtml),
    "",
  ].join(CRLF);

  const endBoundary = `--${boundary}--`;

  return [
    headers.join(CRLF),
    "",
    plainPart,
    htmlPart,
    endBoundary,
  ].join(CRLF);
}
