import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import helmet from 'helmet';
import cron from 'node-cron';
import { Server as SocketIOServer } from 'socket.io';
import { connectDB } from './db/connect.js';
import { dbStore } from './db/store.js';
import { seedDatabase } from './seed.js';
import { createApiRouter } from './routes/api.js';
import { registerSocketHandlers } from './socket/handlers.js';
import { escalateUnclaimedRequests } from './services/matchingService.js';

const PORT = Number(process.env.PORT) || 5000;
// Where the React app runs in development (Vite). Used for CORS on REST + Socket.io.
const CLIENT_URL = process.env.CLIENT_URL?.trim() || 'http://localhost:5173';

/**
 * Function: startServer
 * Purpose: API server entry point. Connects MongoDB, seeds demo data on first run,
 *          mounts REST (/api), static uploads (/uploads), Socket.io and the cron escalator.
 *          In production it also serves the built React app from ../client/dist.
 */
async function startServer() {
  await connectDB();
  await seedDatabase(false);

  const app = express();
  app.set('trust proxy', 1);

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: CLIENT_URL, methods: ['GET', 'POST', 'PATCH'] },
  });

  // Security headers. The CSP is off because the built React app loads Google Maps/Fonts scripts;
  // cross-origin resource policy is relaxed so uploaded slip images load from the API origin.
  app.use(
    helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }),
  );
  app.use(cors({ origin: CLIENT_URL }));
  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true }));

  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir));

  // REST API + real-time channels
  app.use('/api', createApiRouter(io));
  registerSocketHandlers(io);

  // Background scheduler (every 60 s):
  // 1. Escalate unclaimed requests (5 min -> 5 km, 10 min -> 10 km + compatible blood groups)
  // 2. Delete chat rooms whose 24 h post-completion window has passed
  cron.schedule('* * * * *', async () => {
    try {
      await escalateUnclaimedRequests(io);
      await dbStore.purgeExpiredChats();
    } catch (err) {
      console.error('[cron] job failed:', err.message);
    }
  });

  // Production: serve the compiled React app (run `npm run build` in client/ first)
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), '../client/dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Central error handler: always answer with JSON, e.g. for multer upload errors
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error('[api] error:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Internal server error.' });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Blood Buddy API running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Blood Buddy server:', err);
  process.exit(1);
});
