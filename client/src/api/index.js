/**
 * Every API call the client makes. Each function returns the unwrapped `data`
 * (or { items, meta } for paginated lists). Follows docs/API_CONTRACT.md.
 */
import { http, unwrap, unwrapPage, toFormData } from '@/lib/api';

/** Sends JSON, or multipart when files are present. */
function body(fields, files) {
  const hasFiles = files && Object.values(files).some((f) => (Array.isArray(f) ? f.length : f));
  return hasFiles ? toFormData(fields, files) : fields;
}

const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));

/* ------------------------------ Query keys ------------------------------ */
export const qk = {
  me: ['auth', 'me'],
  user: (id) => ['users', id],
  userPosts: (id) => ['users', id, 'posts'],
  myCommunities: (status = 'approved') => ['me', 'communities', status],
  myCommunityRequests: ['me', 'community-requests'],
  communities: (params) => ['communities', 'list', clean(params)],
  suggested: ['communities', 'suggested'],
  filters: ['communities', 'filters'],
  community: (slug) => ['community', slug],
  members: (id, params) => ['community', id, 'members', clean(params)],
  communityPosts: (id, params) => ['community', id, 'posts', clean(params)],
  communityEvents: (id, params) => ['community', id, 'events', clean(params)],
  communityReports: (id, params) => ['community', id, 'reports', clean(params)],
  feed: ['feed'],
  post: (id) => ['post', id],
  comments: (postId) => ['post', postId, 'comments'],
  myEvents: (params) => ['events', 'mine', clean(params)],
  event: (id) => ['event', id],
  attendees: (id) => ['event', id, 'attendees'],
  notifications: (params) => ['notifications', clean(params)],
  unreadCount: ['notifications', 'unread-count'],
  categories: (type) => ['categories', type || 'all'],
  publicStats: ['stats', 'public'],
  admin: {
    stats: ['admin', 'stats'],
    communities: (params) => ['admin', 'communities', clean(params)],
    users: (params) => ['admin', 'users', clean(params)],
    reports: (params) => ['admin', 'reports', clean(params)],
    categories: (type) => ['admin', 'categories', type || 'all'],
  },
};

/* --------------------------------- Auth --------------------------------- */
export const authApi = {
  register: (data) => http.post('/auth/register', data).then(unwrap), // -> { user, token }
  login: (data) => http.post('/auth/login', data).then(unwrap), // -> { user, token }
  me: () => http.get('/auth/me').then(unwrap), // -> User
  session: () => http.get('/auth/session').then(unwrap), // -> User | null (no 401 for guests)
  logout: () => http.post('/auth/logout').then(unwrap),
  changePassword: (data) => http.put('/auth/password', data).then(unwrap),
};

/* --------------------------------- Users -------------------------------- */
export const usersApi = {
  get: (id) => http.get(`/users/${id}`).then(unwrap), // -> { user, stats, communities }
  posts: (id, params) => http.get(`/users/${id}/posts`, { params: clean(params) }).then(unwrapPage),
  /** fields: { name, bio, currentCity, hometown, onboarded, removeAvatar, removeCover }; files: { avatar, cover } */
  updateMe: (fields, files) => http.put('/users/me', body(fields, files)).then(unwrap), // -> User
  myCommunities: (status = 'approved') => http.get('/users/me/communities', { params: { status } }).then(unwrap),
  myCommunityRequests: () => http.get('/users/me/community-requests').then(unwrap),
};

/* ------------------------------ Communities ----------------------------- */
export const communitiesApi = {
  list: (params) => http.get('/communities', { params: clean(params) }).then(unwrapPage),
  suggested: () => http.get('/communities/suggested').then(unwrap),
  filters: () => http.get('/communities/filters').then(unwrap), // -> { states, categories }
  /** fields: { name, description, location, category, tags, rules, privacy }; files: { cover } */
  create: (fields, files) => http.post('/communities', body(fields, files)).then(unwrap),
  get: (slug) => http.get(`/communities/${slug}`).then(unwrap), // -> { community, membership, permissions, stats, team }
  update: (id, fields, files) => http.put(`/communities/${id}`, body(fields, files)).then(unwrap),
  join: (id) => http.post(`/communities/${id}/join`).then(unwrap), // -> { membership, memberCount }
  leave: (id) => http.delete(`/communities/${id}/leave`).then(unwrap), // -> { memberCount }
  members: (id, params) => http.get(`/communities/${id}/members`, { params: clean(params) }).then(unwrapPage),
  /** action: approve | reject | ban | unban | remove | set_role (with role) */
  updateMember: (id, userId, data) => http.patch(`/communities/${id}/members/${userId}`, data).then(unwrap),
  /** Approves or declines every pending request at once. action: approve | reject -> { action, updated } */
  bulkRequests: (id, action) => http.post(`/communities/${id}/members/bulk`, { action }).then(unwrap),
  reports: (id, params) => http.get(`/communities/${id}/reports`, { params: clean(params) }).then(unwrapPage),
};

/* ---------------------------- Posts & comments --------------------------- */
export const postsApi = {
  feed: (params) => http.get('/feed', { params: clean(params) }).then(unwrapPage),
  list: (communityId, params) => http.get(`/communities/${communityId}/posts`, { params: clean(params) }).then(unwrapPage),
  /** fields: { content, type, tags, category }; images: File[] */
  create: (communityId, fields, images = []) =>
    http.post(`/communities/${communityId}/posts`, body(fields, { images })).then(unwrap),
  get: (id) => http.get(`/posts/${id}`).then(unwrap),
  update: (id, data) => http.put(`/posts/${id}`, data).then(unwrap),
  remove: (id) => http.delete(`/posts/${id}`).then(unwrap),
  like: (id) => http.post(`/posts/${id}/like`).then(unwrap), // -> { liked, likeCount }
  share: (id) => http.post(`/posts/${id}/share`).then(unwrap), // -> { shareCount, url }
  pin: (id, isPinned) => http.patch(`/posts/${id}/pin`, isPinned === undefined ? {} : { isPinned }).then(unwrap),
  hide: (id, isHidden) => http.patch(`/posts/${id}/hide`, isHidden === undefined ? {} : { isHidden }).then(unwrap),
  comments: (id, params) => http.get(`/posts/${id}/comments`, { params: clean(params) }).then(unwrapPage),
  addComment: (id, content) => http.post(`/posts/${id}/comments`, { content }).then(unwrap),
  removeComment: (commentId) => http.delete(`/comments/${commentId}`).then(unwrap),
  hideComment: (commentId, isHidden) =>
    http.patch(`/comments/${commentId}/hide`, isHidden === undefined ? {} : { isHidden }).then(unwrap),
};

/* --------------------------------- Events ------------------------------- */
export const eventsApi = {
  mine: (params) => http.get('/events', { params: clean(params) }).then(unwrapPage),
  list: (communityId, params) => http.get(`/communities/${communityId}/events`, { params: clean(params) }).then(unwrapPage),
  /** fields: { title, description, venue, isOnline, meetingLink, startDateTime, endDateTime, capacity }; files: { cover } */
  create: (communityId, fields, files) => http.post(`/communities/${communityId}/events`, body(fields, files)).then(unwrap),
  get: (id) => http.get(`/events/${id}`).then(unwrap),
  update: (id, fields, files) => http.put(`/events/${id}`, body(fields, files)).then(unwrap),
  cancel: (id) => http.delete(`/events/${id}`).then(unwrap),
  rsvp: (id) => http.post(`/events/${id}/rsvp`).then(unwrap), // -> { attending, attendeeCount }
  attendees: (id, params) => http.get(`/events/${id}/attendees`, { params: clean(params) }).then(unwrapPage),
};

/* ------------------------------ Notifications ---------------------------- */
export const notificationsApi = {
  list: (params) => http.get('/notifications', { params: clean(params) }).then(unwrapPage), // meta.unreadCount
  unreadCount: () => http.get('/notifications/unread-count').then(unwrap), // -> { count }
  readAll: () => http.patch('/notifications/read-all').then(unwrap),
  read: (id) => http.patch(`/notifications/${id}/read`).then(unwrap),
  remove: (id) => http.delete(`/notifications/${id}`).then(unwrap),
};

/* -------------------------------- Reports ------------------------------- */
export const reportsApi = {
  create: (data) => http.post('/reports', data).then(unwrap), // { targetType, targetId, reason, details }
  /** Whether the caller already has an open report on this target -> { reported } */
  mine: (targetType, targetId) => http.get('/reports/mine', { params: { targetType, targetId } }).then(unwrap),
  resolve: (id, data) => http.patch(`/reports/${id}`, data).then(unwrap), // { status, resolution, action }
};

/* --------------------------------- Public ------------------------------- */
export const publicApi = {
  categories: (type) => http.get('/categories', { params: clean({ type }) }).then(unwrap),
  stats: () => http.get('/stats/public').then(unwrap),
};

/* ------------------------------ Platform admin --------------------------- */
export const adminApi = {
  stats: () => http.get('/admin/stats').then(unwrap),
  communities: (params) => http.get('/admin/communities', { params: clean(params) }).then(unwrapPage),
  reviewCommunity: (id, data) => http.patch(`/admin/communities/${id}`, data).then(unwrap), // { status, rejectionReason }
  deleteCommunity: (id) => http.delete(`/admin/communities/${id}`).then(unwrap),
  users: (params) => http.get('/admin/users', { params: clean(params) }).then(unwrapPage),
  updateUser: (id, data) => http.patch(`/admin/users/${id}`, data).then(unwrap), // { status, role }
  reports: (params) => http.get('/admin/reports', { params: clean(params) }).then(unwrapPage),
  resolveReport: (id, data) => http.patch(`/admin/reports/${id}`, data).then(unwrap),
  categories: (type) => http.get('/admin/categories', { params: clean({ type }) }).then(unwrap),
  createCategory: (data) => http.post('/admin/categories', data).then(unwrap),
  updateCategory: (id, data) => http.put(`/admin/categories/${id}`, data).then(unwrap),
  deleteCategory: (id) => http.delete(`/admin/categories/${id}`).then(unwrap),
};
