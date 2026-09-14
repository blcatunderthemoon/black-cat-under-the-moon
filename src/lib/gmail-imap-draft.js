/**
 * Append a message to Gmail Drafts via IMAP (does not send).
 *
 * Env: GMAIL_USER, GMAIL_APP_PASSWORD
 */

import nodemailer from 'nodemailer';
import { ImapFlow } from 'imapflow';

export function isGmailDraftConfigured() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

function normalizeAddressList(value) {
  if (!value) return undefined;
  if (Array.isArray(value)) {
    const list = value.map((v) => String(v || '').trim()).filter(Boolean);
    return list.length ? list : undefined;
  }
  const s = String(value).trim();
  return s || undefined;
}

async function buildRawMime({ from, to, cc, bcc, subject, html, text, attachments }) {
  const streamTransport = nodemailer.createTransport({ streamTransport: true, newline: 'unix' });
  const info = await streamTransport.sendMail({
    from,
    ...(to ? { to } : {}),
    ...(cc ? { cc } : {}),
    ...(bcc ? { bcc } : {}),
    subject,
    html,
    text,
    ...(attachments?.length ? { attachments } : {}),
  });
  const chunks = [];
  for await (const chunk of info.message) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function findDraftsPath(client) {
  const tree = await client.listTree();
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.specialUse && String(node.specialUse).toLowerCase().includes('drafts')) {
        return node.path;
      }
      if (node.folders?.length) {
        const found = walk(node.folders);
        if (found) return found;
      }
    }
    return null;
  };
  return walk(tree.folders || []) || '[Gmail]/Drafts';
}

/**
 * @param {{
 *   to?: string | string[],
 *   cc?: string | string[],
 *   bcc?: string | string[],
 *   subject: string,
 *   html: string,
 *   text?: string,
 *   attachments?: Array<{
 *     filename: string,
 *     content: Buffer | string,
 *     contentType?: string,
 *     cid?: string,
 *   }>,
 * }} opts
 * @returns {Promise<{ ok: true, draftsPath: string } | { ok: false, error: string, hint?: string }>}
 */
export async function appendGmailDraft(opts) {
  if (!isGmailDraftConfigured()) {
    return {
      ok: false,
      error: 'Gmail not configured.',
      hint: 'Add GMAIL_USER and GMAIL_APP_PASSWORD to .env.local and restart.',
    };
  }

  const from = `"Black Cat Under The Moon" <${process.env.GMAIL_USER}>`;
  const subject = String(opts.subject || '').trim();
  const html = String(opts.html || '');
  const text = opts.text != null ? String(opts.text) : undefined;
  const to = normalizeAddressList(opts.to);
  const cc = normalizeAddressList(opts.cc);
  const bcc = normalizeAddressList(opts.bcc);
  const attachments = Array.isArray(opts.attachments) ? opts.attachments : undefined;

  if (!subject || !html) {
    return { ok: false, error: 'subject and html are required.' };
  }

  const rawMime = await buildRawMime({
    from,
    to,
    cc,
    bcc,
    subject,
    html,
    text,
    attachments,
  });

  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
    logger: false,
  });

  try {
    await client.connect();
    const draftsPath = await findDraftsPath(client);
    await client.append(draftsPath, rawMime, ['\\Draft', '\\Seen']);
    await client.logout();
    return { ok: true, draftsPath };
  } catch (err) {
    try { await client.logout(); } catch { /* ignore */ }
    console.error('[gmail-imap-draft]', err);
    return { ok: false, error: err.message || 'Failed to create Gmail draft.' };
  }
}
