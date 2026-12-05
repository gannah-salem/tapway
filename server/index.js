/* TapWay — Node.js + Express API server.
 *
 * Serves the REST API described in docs/api-contracts.md and the built React app.
 * Business rules (governorate isolation, analytics, speed-limit verification…) live
 * in the shared service layer (shared/legacy/api.js) so they are written once.
 *
 * DATA: the server currently runs on the same clearly-labelled DEMO data generator
 * as the offline demo. Replacing it with PostgreSQL (docs/schema.sql) means
 * reimplementing the service functions with SQL queries — the routes and the
 * React client stay the same.
 *
 * Run:  npm start            (production: API + built client on http://localhost:3001)
 *       npm run dev          (API on :3001 + Vite dev server on :5173 with proxy) */
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import TW from '../shared/core.js';
import { ROUTES, decodeQuery } from '../shared/routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;
const SIM_INTERVAL_SEC = 5;

TW.config.mockLatencyMs = [0, 0]; // no artificial delay on the real server
TW.config.dataMode = 'server';

const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const api = express.Router();

api.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'tapway-api', dataSource: 'demo', simulationIntervalSec: SIM_INTERVAL_SEC, time: Date.now() });
});

const bearer = req => {
  const h = req.get('authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
};

for (const route of ROUTES) {
  const handler = async (req, res) => {
    try {
      // The service layer reads the caller's session from its token. It captures the
      // token at call time, so concurrent requests cannot see each other's session.
      TW.api.setToken(route.public ? null : bearer(req));
      req.params_ = decodeQuery(req.query);
      const result = await TW.api[route.ns][route.fn](...route.args(req));
      if (result === undefined) return res.status(204).end();
      res.json(result);
    } catch (err) {
      const status = err && err.status ? err.status : 500;
      if (status === 500) console.error(`[${route.method} ${route.path}]`, err);
      res.status(status).json({ error: status === 500 ? 'خطأ غير متوقع في الخادم.' : err.message });
    }
  };
  api[route.method.toLowerCase()](route.path, handler);
}

api.use((_req, res) => res.status(404).json({ error: 'المسار غير موجود.' }));
app.use('/api', api);

/* Built React client (npm run build → client/dist) */
const dist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  app.get('/', (_req, res) => res.type('text').send('TapWay API is running. Build the client with "npm run build" or use "npm run dev".'));
}

/* Demo vehicle movement. Clearly labelled as simulation in the UI. In production this
 * is replaced by telemetry posted by the ESP32 devices (POST /device/telemetry). */
setInterval(() => TW.api.simulation.tick(SIM_INTERVAL_SEC), SIM_INTERVAL_SEC * 1000);

app.listen(PORT, () => {
  console.log(`TapWay API  →  http://localhost:${PORT}/api/health`);
  if (fs.existsSync(dist)) console.log(`TapWay app  →  http://localhost:${PORT}`);
});
