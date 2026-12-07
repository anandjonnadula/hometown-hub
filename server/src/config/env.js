import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const jwtSecret = process.env.JWT_SECRET || (isProd ? undefined : 'dev-only-insecure-secret-change-me');
if (isProd && (!jwtSecret || jwtSecret.length < 32)) {
  throw new Error('JWT_SECRET must be set to a random string of at least 32 characters in production');
}

// IANA time zone that defines "today" and the day buckets on the admin dashboard.
const appTimezone = (process.env.APP_TIMEZONE || '').trim() || 'Asia/Kolkata';
try {
  new Intl.DateTimeFormat('en-US', { timeZone: appTimezone });
} catch {
  throw new Error(`APP_TIMEZONE must be a valid IANA time zone such as Asia/Kolkata or UTC (got "${appTimezone}")`);
}

const clientUrls = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((url) => url.trim().replace(/\/$/, ''))
  .filter(Boolean);

export const env = {
  nodeEnv,
  isProd,
  isTest,
  port: Number(process.env.PORT) || 5000,
  mongoUri: isTest
    ? process.env.MONGO_URI_TEST || ''
    : required('MONGO_URI', isProd ? undefined : 'mongodb://127.0.0.1:27017/hometown-hub'),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrls,
  cookieName: 'hh_token',
  cookieSameSite: process.env.COOKIE_SAMESITE || (isProd ? 'lax' : 'lax'),
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProd,
  serveClient: process.env.SERVE_CLIENT === 'true',
  // Number of reverse proxies in front of Express. 0 = exposed directly (docker run -p, bare VM).
  // Never default to more than 0: with no proxy in front, req.ip would come from the
  // client-controlled X-Forwarded-For header and the rate limits could be bypassed.
  trustProxy: process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : 0,
  // Public demo deploys: protects the seeded demo accounts from password, status and role changes.
  demoMode: process.env.DEMO_MODE === 'true',
  demoEmails: ['admin@hometownhub.dev', 'priya@hometownhub.dev', 'kiran@hometownhub.dev', 'ravi@hometownhub.dev'],
  publicUrl: (process.env.PUBLIC_URL || '').replace(/\/$/, ''),
  appTimezone,
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
};

env.useCloudinary = Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret);

export const DEMO_PROTECTED_MESSAGE = 'Demo accounts are protected so everyone can keep using them';

/** True when DEMO_MODE is on and the email belongs to one of the seeded demo accounts. */
export function isProtectedDemoAccount(email) {
  return env.demoMode && env.demoEmails.includes(String(email || '').toLowerCase());
}
