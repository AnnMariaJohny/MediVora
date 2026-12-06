import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { env } from './config/env';
import authRoutes from './routes/authRoutes';
import facilityRoutes from './routes/facilityRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import redistributionRoutes from './routes/redistributionRoutes';
import intelligenceRoutes from './routes/intelligenceRoutes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
  );
  const allowedOrigins = new Set([
    ...env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean),
    'https://medi-vora.vercel.app',
    'http://localhost:5173',
  ]);
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.has(origin)) cb(null, true);
        else cb(new Error('CORS origin not allowed'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Rate limiting (relaxed in test environment)
  if (env.NODE_ENV !== 'test') {
    app.use(
      '/api/auth/login',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 30,
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Too many login attempts. Please try again later.' },
      })
    );
    app.use(
      '/api/',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 600,
        standardHeaders: true,
        legacyHeaders: false,
      })
    );
  }

  // Structured request logging
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (env.NODE_ENV !== 'test') {
        console.log(
          JSON.stringify({
            method: req.method,
            path: req.originalUrl,
            status: res.statusCode,
            durationMs: Date.now() - start,
          })
        );
      }
    });
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'medivora-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/facilities', facilityRoutes);
  app.use('/api/inventory', inventoryRoutes);
  // Also expose /api/consumption directly as specified in API contract
  app.use('/api', inventoryRoutes);
  app.use('/api/redistributions', redistributionRoutes);
  app.use('/api', intelligenceRoutes);

  // Serve built Vite frontend in production (single-service Render deployment)
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '365d',
        immutable: true,
      })
    );
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get(/^\/(?!api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Global error handler
  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error(JSON.stringify({ level: 'error', message: err.message }));
      res.status(500).json({ error: 'Internal server error' });
    }
  );

  return app;
}
