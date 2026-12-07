import { z, objectId, boolish, paginationQuery } from './common.js';

export const notificationIdParams = z.object({ id: objectId });

export const listNotificationsQuery = paginationQuery.extend({
  unread: z.preprocess((v) => (v === '' ? undefined : v), boolish.optional()),
});
