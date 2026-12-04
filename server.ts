import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { verifyFirebaseIdToken } from './server/firebaseAuth';
import { createCloudDiskPersistenceAdapter, createWorkspaceRepository } from './server/store';
import { createClickUpService } from './server/clickup';
import { createServerApp, createSseHub, sanitizeString } from './server/app';
import { WebhookRegistry } from './server/webhooks';
import { getAnalyticsClock } from './src/domain/analyticsDate';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const DATA_DIR = process.env.ZENFLOW_DATA_DIR || path.join(process.cwd(), 'data');

async function startServer() {
  const adapter = createCloudDiskPersistenceAdapter(DATA_DIR);
  const repo = createWorkspaceRepository(adapter);
  const webhookRegistry = new WebhookRegistry(path.join(DATA_DIR, 'webhooks.json'));
  const sseHub = createSseHub();

  await repo.init();
  await webhookRegistry.load(repo.getWebhookDb());

  if (process.env.NODE_ENV === 'production') {
    const requireCloud = process.env.ZENFLOW_REQUIRE_CLOUD === '1';
    const missing: string[] = [];
    if (!repo.getFirestoreStatus().connected) {
      missing.push('Firestore connection (FIREBASE_SERVICE_ACCOUNT_KEY)');
      console.warn('[Startup Warning] Firestore is not connected in production; running on local disk fallback (data/store.json).');
    }
    if (!process.env.ZENFLOW_SECRETS_KEY?.trim()) {
      missing.push('ZENFLOW_SECRETS_KEY');
      console.warn('[Startup Warning] ZENFLOW_SECRETS_KEY is unset in production; ClickUp PATs and webhook secrets will be stored unencrypted at rest.');
    }
    if (requireCloud && missing.length > 0) {
      console.error(`[Startup Error] ZENFLOW_REQUIRE_CLOUD=1 is set but required production dependencies are missing: ${missing.join(', ')}. Aborting boot.`);
      process.exit(1);
    }
  }

  const clickup = createClickUpService({
    repo,
    webhookRegistry,
    broadcastEvent: sseHub.broadcastEvent,
    sanitizeString,
  });

  const app = createServerApp({
    repo,
    clickup,
    verifyIdentity: verifyFirebaseIdToken,
    sseHub,
  });

  setInterval(() => {
    void repo.runMutation(() => repo.archiveExpiredDoneTasks(archived => sseHub.broadcastEvent('tasks_reordered', archived)));
  }, 60 * 60 * 1000).unref();

  const captureSnapshot = () => {
    if (!getAnalyticsClock().closing) return;
    void repo.runMutation(() => repo.captureAnalyticsSnapshot()).catch(error =>
      console.error('[Analytics] Snapshot could not be saved:', error)
    );
  };
  captureSnapshot();
  setInterval(captureSnapshot, 15_000).unref();

  const serveStaticFiles = () => {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'private, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'private, no-cache, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  };

  if (process.env.NODE_ENV !== 'production') {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (err) {
      console.warn('[Server] Vite dev server unavailable, falling back to static asset serving:', err);
      serveStaticFiles();
    }
  } else {
    serveStaticFiles();
  }

  app.use((err: unknown, _req: Request, res: Response, _next: () => void) => {
    console.error('[Server Error]:', err);
    if (res.headersSent) return;
    res.status(500).json({ error: 'Internal Server Error' });
  });

  const serverInstance = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Team Management Server running on port ${PORT}`);
  });

  const handleShutdown = (signal: string) => {
    console.log(`[Process] Received ${signal}. Executing zero-loss graceful shutdown...`);
    repo.flushSync();
    sseHub.closeAll();

    serverInstance.close(() => {
      console.log('[Process] HTTP server terminated cleanly.');
      process.exit(0);
    });

    setTimeout(() => {
      console.warn('[Process] Forced exit after timeout.');
      process.exit(0);
    }, 5000);
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
  process.on('uncaughtException', err => {
    console.error('[Process] Uncaught exception, flushing local state before exit:', err);
    repo.flushSync();
    process.exit(1);
  });
  process.on('unhandledRejection', reason => {
    console.error('[Process] Unhandled rejection, flushing local state before exit:', reason);
    repo.flushSync();
    process.exit(1);
  });
}

startServer();
