import { Notification } from '../models/index.js';

/**
 * Creates in-app notifications. Never throws: a failed notification must not
 * break the action that triggered it. Skips notifying actors about their own actions.
 *
 * @param {object} opts
 * @param {string|ObjectId|Array} opts.recipients one id or an array of ids
 * @param {string|ObjectId} [opts.actor]
 * @param {string} opts.type one of NOTIFICATION_TYPES
 * @param {string} opts.message human-readable sentence, e.g. "Ravi liked your post"
 * @param {string} [opts.link] client route to open, e.g. "/posts/123"
 * @param {string} [opts.refModel]
 * @param {string|ObjectId} [opts.refId]
 */
const MAX_MESSAGE = 300;

/** Fits a message into the 300-character limit, ending with "..." instead of a hard cut. */
export function fitMessage(message) {
  const text = String(message ?? '');
  return text.length > MAX_MESSAGE ? `${text.slice(0, MAX_MESSAGE - 3).trimEnd()}...` : text;
}

export async function notify({ recipients, actor, type, message, link = '', refModel, refId }) {
  try {
    const list = (Array.isArray(recipients) ? recipients : [recipients])
      .filter(Boolean)
      .map(String)
      .filter((id) => !actor || id !== String(actor));
    const unique = [...new Set(list)];
    if (!unique.length) return;
    const text = fitMessage(message);
    await Notification.insertMany(
      unique.map((recipient) => ({ recipient, actor, type, message: text, link, refModel, refId })),
      { ordered: false }
    );
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') console.error('[notify] failed:', err.message);
  }
}
