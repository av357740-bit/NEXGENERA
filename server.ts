import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createMcpAndOAuthRouter } from './server/mcp/mcpRouter';
import { createOwnerRouter } from './server/routes/ownerRoutes';
import { createPublicRouter } from './server/routes/publicRoutes';
import { AuthService } from './server/services/authService';
import { PortalDataStore } from './server/services/dataStore';
import {
  generateLlmsTxt,
  generateRobotsTxt,
  generateRssFeedXml,
  generateSitemapXml,
  injectDynamicSeoIntoHtml,
  resolveSiteOrigin,
} from './server/services/seoService';

const IS_PROD = process.env.NODE_ENV === 'production';

function resolveServerBind(): { port: number; host: string } {
  const args = process.argv.slice(2);
  let cliPort: number | null = null;
  let cliHost: string | null = null;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if ((arg === '--port' || arg === '-p') && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) cliPort = parsed;
      i += 1;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) cliPort = parsed;
    } else if (arg === '--host' && args[i + 1]) {
      cliHost = args[i + 1];
      i += 1;
    } else if (arg.startsWith('--host=')) {
      cliHost = arg.slice('--host='.length);
    }
  }

  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;

  let port = defaultAppPort;
  if (cliPort) {
    port = cliPort;
  } else if (Number.isInteger(envPort) && envPort > 0) {
    // In dev mode, never collide with nginx proxy port when PORT is inherited from container
    port = !IS_PROD && nginxPort && envPort === nginxPort ? defaultAppPort : envPort;
  }

  const host = cliHost || process.env.HOST || '0.0.0.0';
  return { port, host };
}

const { port: PORT, host: HOST } = resolveServerBind();

/**
 * Built-in Node zlib Brotli (br) + Gzip compression middleware (0 paid/external dependencies).
 */
function createCompressionMiddleware() {
  const COMPRESSIBLE_RE = /text\/|application\/(json|javascript|xml|rss\+xml|manifest\+json)|image\/svg\+xml/i;

  return (req: Request, res: Response, next: NextFunction) => {
    // Never buffer Server-Sent Events streams
    if (
      req.path.endsWith('/events') ||
      req.path.endsWith('/live-events') ||
      req.headers.accept?.includes('text/event-stream')
    ) {
      next();
      return;
    }
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const supportsBr = /\bbr\b/i.test(acceptEncoding);
    const supportsGzip = /\bgzip\b/i.test(acceptEncoding);
    if (!supportsBr && !supportsGzip) {
      next();
      return;
    }

    const originalSend = res.send.bind(res);
    res.send = function patchedSend(body?: unknown): Response {
      if (res.headersSent || res.getHeader('Content-Encoding')) {
        return originalSend(body);
      }
      const contentType = String(res.getHeader('Content-Type') || '');
      let buf: Buffer | null = null;
      if (Buffer.isBuffer(body)) {
        buf = body;
      } else if (typeof body === 'string') {
        buf = Buffer.from(body, 'utf8');
      } else if (body && typeof body === 'object') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        buf = Buffer.from(JSON.stringify(body), 'utf8');
      }

      const finalType = String(res.getHeader('Content-Type') || contentType);
      if (buf && buf.length >= 256 && COMPRESSIBLE_RE.test(finalType)) {
        const compressed = supportsBr
          ? zlib.brotliCompressSync(buf, {
              params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
            })
          : zlib.gzipSync(buf, { level: 6 });
        res.setHeader('Content-Encoding', supportsBr ? 'br' : 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(compressed.length));
        return originalSend(compressed);
      }
      return originalSend(body);
    };

    next();
  };
}

/**
 * Lightweight IP Rate Limiter protecting public search & private auth endpoints.
 */
function createRateLimiter(maxPerMinute: number, bucketName: string) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string' && req.headers['x-forwarded-for'].split(',')[0].trim()) ||
      req.ip ||
      'local';
    const key = `${bucketName}:${ip}`;
    const now = Date.now();
    const rec = hits.get(key);
    if (!rec || rec.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    rec.count += 1;
    if (rec.count > maxPerMinute) {
      res.status(429).json({ error: 'Rate limit exceeded. Please retry shortly.' });
      return;
    }
    next();
  };
}

export async function createPortalApp(dataDir?: string) {
  const app = express();
  app.set('trust proxy', 1);

  const store = new PortalDataStore(dataDir);
  const auth = new AuthService(store.dataDir);

  // Security headers (iFrame-safe for AI Studio preview & Android WebView/TWA)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "frame-ancestors 'self' https://*.google.com https://*.aistudio.google.com https://*.run.app http://localhost:*"
    );
    next();
  });

  app.use(createCompressionMiddleware());
  app.use(express.json({ limit: '5mb' }));

  // Lazy one-shot Cloud SQL hydration on first incoming HTTP request (zero module-load probes).
  // Never blocks GET /, static/Vite assets, or /api/health so cold scale-to-zero DB wakeups
  // never cause dev server startup or health-check timeouts.
  let cloudHydrationPromise: Promise<void> | null = null;
  let cloudHydrated = false;
  const CLOUD_HYDRATION_API_WAIT_MS = 2500;

  const triggerCloudHydration = () => {
    if (!cloudHydrationPromise) {
      cloudHydrationPromise = Promise.all([
        store.hydrateFromCloudSql().catch((err) => {
          console.error('[Cloud SQL] Store hydration warning:', err instanceof Error ? err.message : err);
        }),
        auth.hydrateFromCloudSql().catch((err) => {
          console.error('[Cloud SQL] Auth hydration warning:', err instanceof Error ? err.message : err);
        }),
      ]).then(() => {
        cloudHydrated = true;
      });
    }
    return cloudHydrationPromise;
  };

  app.use((req, _res, next) => {
    if (cloudHydrated) {
      if (
        req.method === 'GET' &&
        req.path.startsWith('/api/public/') &&
        req.path !== '/api/public/live-events'
      ) {
        const syncPromise = store.syncFromCloudSqlIfStale(15_000);
        let done = false;
        const finish = () => {
          if (!done) {
            done = true;
            next();
          }
        };
        const timer = setTimeout(finish, 450);
        syncPromise.then(
          () => {
            clearTimeout(timer);
            finish();
          },
          () => {
            clearTimeout(timer);
            finish();
          }
        );
        return;
      }
      next();
      return;
    }
    const hydration = triggerCloudHydration();
    const needsDataHydration =
      (req.path.startsWith('/api/') && req.path !== '/api/health') ||
      req.path === '/mcp' ||
      req.path.startsWith('/mcp/') ||
      req.path.startsWith('/oauth/');

    if (!needsDataHydration) {
      next();
      return;
    }

    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        next();
      }
    };
    const timer = setTimeout(finish, CLOUD_HYDRATION_API_WAIT_MS);
    hydration.then(
      () => {
        clearTimeout(timer);
        finish();
      },
      () => {
        clearTimeout(timer);
        finish();
      }
    );
  });

  // Targeted rate limits
  app.use('/api/owner/unlock', createRateLimiter(20, 'owner_unlock'));
  app.use('/api/owner/claim-pin', createRateLimiter(15, 'owner_claim'));
  app.use('/api/public/search', createRateLimiter(120, 'public_search'));
  app.use('/api/mcp', createRateLimiter(600, 'mcp'));
  app.use('/mcp', createRateLimiter(600, 'mcp'));

  // Dynamic SEO XML & Robots endpoints
  app.get('/sitemap.xml', (req, res) => {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(generateSitemapXml(resolveSiteOrigin(req), store));
  });

  app.get('/robots.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(generateRobotsTxt(resolveSiteOrigin(req)));
  });

  app.get('/feed.xml', (req, res) => {
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(generateRssFeedXml(resolveSiteOrigin(req), store));
  });

  app.get('/llms.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=600');
    res.send(generateLlmsTxt(resolveSiteOrigin(req), store));
  });

  // Mount API, OAuth 2.1, MCP, and Owner Routers
  app.use(createPublicRouter(store, auth));
  app.use(createMcpAndOAuthRouter(store, auth));
  app.use(createOwnerRouter(store, auth));

  // Explicit cache policy for PWA sw.js & manifest.json
  const publicDir = path.resolve(process.cwd(), 'public');
  app.get('/sw.js', (_req, res, next) => {
    const swFile = path.join(publicDir, 'sw.js');
    if (fs.existsSync(swFile)) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
      res.send(fs.readFileSync(swFile, 'utf8'));
      return;
    }
    next();
  });

  app.get('/manifest.json', (_req, res, next) => {
    const mfFile = path.join(publicDir, 'manifest.json');
    if (fs.existsSync(mfFile)) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(fs.readFileSync(mfFile, 'utf8'));
      return;
    }
    next();
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    const assetsDir = path.join(distDir, 'assets');

    // Hashed Vite assets: 1-year immutable cache
    if (fs.existsSync(assetsDir)) {
      app.use(
        '/assets',
        express.static(assetsDir, {
          maxAge: '1y',
          immutable: true,
        })
      );
    }

    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      })
    );

    const templatePath = path.join(distDir, 'index.html');
    app.get('*', (req, res, next) => {
      if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/oauth/') ||
        req.path.startsWith('/.well-known/') ||
        req.path === '/mcp' ||
        req.path.startsWith('/mcp/')
      ) {
        next();
        return;
      }
      if (!fs.existsSync(templatePath)) {
        res.status(503).send('Application build not found.');
        return;
      }
      const rawHtml = fs.readFileSync(templatePath, 'utf8');
      const queryMap: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.query || {})) {
        if (typeof v === 'string') queryMap[k] = v;
      }
      const finalHtml = injectDynamicSeoIntoHtml(rawHtml, req.path, resolveSiteOrigin(req), store, queryMap);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(finalHtml);
    });
  } else {
    // Dev mode: Mount Vite middlewares cleanly inside Express (lazy-loaded so prod never needs vite)
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(disableHmr ? { hmr: false, ws: false, watch: null } : {}),
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/oauth/') ||
        req.path.startsWith('/.well-known/') ||
        req.path === '/mcp' ||
        req.path.startsWith('/mcp/')
      ) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        let html = fs.readFileSync(indexPath, 'utf8');
        const queryMap: Record<string, string> = {};
        for (const [k, v] of Object.entries(req.query || {})) {
          if (typeof v === 'string') queryMap[k] = v;
        }
        html = injectDynamicSeoIntoHtml(html, req.path, resolveSiteOrigin(req), store, queryMap);
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  // Global clean JSON error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('[Server Error]', message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return { app, store, auth };
}

// Start server when executed directly
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isMain) {
  createPortalApp()
    .then(({ app }) => {
      const server = app.listen(PORT, HOST, () => {
        console.log(`NEXGEN ERA AI CYBER Portal listening on http://${HOST}:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
      });

      server.on('error', (err) => {
        console.error('[Server Listen Error]', err);
        process.exit(1);
      });

      const shutdown = () => {
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(0), 2000).unref();
      };
      process.on('SIGTERM', shutdown);
      process.on('SIGINT', shutdown);
    })
    .catch((err) => {
      console.error('[Server Startup Error]', err);
      process.exit(1);
    });
}
