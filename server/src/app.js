import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { authenticate } from './middleware/auth.js';
import { sanitize } from './middleware/sanitize.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { UPLOAD_ROOT } from './services/uploadService.js';
import apiRoutes from './routes/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

export function createApp() {
  const app = express();

  app.set('trust proxy', env.trustProxy);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      // HSTS and upgrade-insecure-requests only make sense over HTTPS. On a plain-HTTP deploy
      // (docker compose with COOKIE_SECURE=false) they would make the browser request assets
      // over https and the page would stay blank.
      strictTransportSecurity: env.cookieSecure ? undefined : false,
      contentSecurityPolicy: env.serveClient
        ? {
            useDefaults: true,
            directives: {
              'img-src': ["'self'", 'data:', 'blob:', 'https:'],
              'style-src': ["'self'", "'unsafe-inline'"],
              'font-src': ["'self'", 'data:'],
              'connect-src': ["'self'"],
              'upgrade-insecure-requests': env.cookieSecure ? [] : null,
            },
          }
        : false,
    })
  );

  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || env.clientUrls.includes(origin.replace(/\/$/, ''))) return cb(null, true);
        return cb(null, false);
      },
      credentials: true,
    })
  );

  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());
  if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));

  // fallthrough + an explicit 404: serve-static's own 404 error carries the absolute file path.
  app.use('/uploads', express.static(UPLOAD_ROOT, { maxAge: '30d', immutable: true, index: false, fallthrough: true }));
  app.use('/uploads', (_req, res) => res.status(404).json({ success: false, message: 'File not found' }));

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        uptime: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/v1', apiLimiter, sanitize, authenticate, apiRoutes);
  app.use('/api', notFound);

  if (env.serveClient && fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { maxAge: '1y', index: false }));
    app.get(/^(?!\/api|\/uploads).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export default createApp;
