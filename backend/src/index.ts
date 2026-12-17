import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
import fs from 'fs';
import path from 'path';
import { flushDbSync, initDb } from './db';
import { ensureDDragonLoaded, initDDragonCache } from './ddragon';
import { startLcuWatcher } from './lcuWatcher';
import { registerRoutes } from './routes';
import { LcuStatus } from './types';

export interface StartServerOptions {
  port?: number;
  host?: string;
  dataDir?: string;
  publicDir?: string;
  isDesktop?: boolean;
  appVersion?: string;
  enableLcuWatcher?: boolean;
  onLcuStatusChange?: (status: LcuStatus) => void;
}

export async function startClashScoutServer(
  options: StartServerOptions = {}
): Promise<{ port: number; close: () => Promise<void> }> {
  initDb(options.dataDir);
  initDDragonCache(options.dataDir);

  const app = Fastify({
    logger: options.isDesktop ? false : { level: 'info' },
  });

  await app.register(cors, {
    origin: true,
  });

  await registerRoutes(app, {
    isDesktop: options.isDesktop,
    appVersion: options.appVersion,
  });

  const publicDir = options.publicDir || path.join(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    await app.register(fastifyStatic, {
      root: publicDir,
      prefix: '/',
      setHeaders: (res, filePath) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`) || filePath.includes('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
        } else if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    });

    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.code(404).send({ error: 'API route not found' });
      }
      return reply.sendFile('index.html');
    });
  }

  void ensureDDragonLoaded();

  const stopWatcher = options.enableLcuWatcher
    ? startLcuWatcher(options.onLcuStatusChange)
    : null;

  const port = options.port ?? (parseInt(process.env.PORT || '3000', 10) || 3000);
  const host = options.host || '127.0.0.1';
  const address = await app.listen({ port, host });

  const addrInfo = app.server.address();
  const actualPort = typeof addrInfo === 'object' && addrInfo ? addrInfo.port : port;
  if (!options.isDesktop) {
    app.log.info(`ClashScout server listening on ${address}`);
  }

  return {
    port: actualPort,
    close: async () => {
      stopWatcher?.();
      flushDbSync();
      await app.close();
    },
  };
}

if (require.main === module) {
  startClashScoutServer({
    host: '0.0.0.0',
    enableLcuWatcher: process.platform === 'win32',
  }).catch((err) => {
    console.error('Fatal startup error:', err);
    process.exit(1);
  });
}
