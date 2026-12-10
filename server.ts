import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data', 'strips');
const MANIFEST_PATH = path.join(DATA_DIR, 'manifest.json');
const MAX_STORED_STRIPS = 150;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{6,24}$/;

interface StoredStripMeta {
  id: string;
  createdAt: string;
  eventTitle: string;
  eventSubtitle: string;
  filterName: string;
  frameName: string;
  hasPrintSheet: boolean;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readManifest(): StoredStripMeta[] {
  ensureDataDir();
  if (!fs.existsSync(MANIFEST_PATH)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(MANIFEST_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredStripMeta[]) : [];
  } catch {
    return [];
  }
}

function writeManifest(items: StoredStripMeta[]): void {
  ensureDataDir();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(items, null, 2), 'utf8');
}

function parseDataUrlImage(dataUrl: unknown): Buffer | null {
  if (typeof dataUrl !== 'string') return null;
  const match = /^data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match) return null;
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    return null;
  }
  return buffer;
}

function sanitizeText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function stripFilePath(id: string, kind: 'strip' | 'print'): string {
  return path.join(DATA_DIR, `${id}-${kind}.jpg`);
}

function toClientPayload(item: StoredStripMeta) {
  return {
    ...item,
    stripUrl: `/api/media/${item.id}/strip`,
    printUrl: item.hasPrintSheet ? `/api/media/${item.id}/print` : `/api/media/${item.id}/strip`,
    sharePath: `/share/${item.id}`,
  };
}

async function startServer() {
  ensureDataDir();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/strips', (_req, res) => {
    const manifest = readManifest().filter((item) =>
      fs.existsSync(stripFilePath(item.id, 'strip'))
    );
    res.json({
      strips: manifest.slice(0, 80).map(toClientPayload),
    });
  });

  app.get('/api/strips/:id', (req, res) => {
    const id = req.params.id;
    if (!VALID_ID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid strip ID.' });
      return;
    }
    const manifest = readManifest();
    const item = manifest.find((entry) => entry.id === id);
    if (!item || !fs.existsSync(stripFilePath(id, 'strip'))) {
      res.status(404).json({ error: 'Photo strip not found or expired.' });
      return;
    }
    res.json({ strip: toClientPayload(item) });
  });

  app.post('/api/strips', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Missing request payload.' });
      return;
    }

    const stripBuffer = parseDataUrlImage(body.stripDataUrl);
    if (!stripBuffer) {
      res.status(400).json({ error: 'Invalid or oversized photo strip image.' });
      return;
    }

    const printBuffer = body.printSheetDataUrl
      ? parseDataUrlImage(body.printSheetDataUrl)
      : null;

    const id = crypto.randomBytes(6).toString('base64url');
    ensureDataDir();
    fs.writeFileSync(stripFilePath(id, 'strip'), stripBuffer);

    let hasPrintSheet = false;
    if (printBuffer) {
      fs.writeFileSync(stripFilePath(id, 'print'), printBuffer);
      hasPrintSheet = true;
    }

    const newItem: StoredStripMeta = {
      id,
      createdAt: new Date().toISOString(),
      eventTitle: sanitizeText(body.eventTitle, 'ĐÔNG KHÔNG EM?', 80),
      eventSubtitle: sanitizeText(body.eventSubtitle, 'COFFEE & SINGING', 80),
      filterName: sanitizeText(body.filterName, 'Mulled Wine', 40),
      frameName: sanitizeText(body.frameName, 'Bordeaux Crimson', 40),
      hasPrintSheet,
    };

    const manifest = readManifest();
    manifest.unshift(newItem);

    // Prune oldest strips beyond MAX_STORED_STRIPS
    if (manifest.length > MAX_STORED_STRIPS) {
      const removed = manifest.splice(MAX_STORED_STRIPS);
      for (const old of removed) {
        const sPath = stripFilePath(old.id, 'strip');
        const pPath = stripFilePath(old.id, 'print');
        if (fs.existsSync(sPath)) fs.unlinkSync(sPath);
        if (fs.existsSync(pPath)) fs.unlinkSync(pPath);
      }
    }

    writeManifest(manifest);

    res.status(201).json({
      strip: toClientPayload(newItem),
    });
  });

  app.get('/api/media/:id/:kind', (req, res) => {
    const id = req.params.id;
    const kind = req.params.kind;
    if (!VALID_ID_REGEX.test(id) || (kind !== 'strip' && kind !== 'print')) {
      res.status(400).json({ error: 'Invalid media request.' });
      return;
    }
    const filePath = stripFilePath(id, kind);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    if (req.query.download === '1') {
      const suffix = kind === 'print' ? '4x6-print' : 'strip';
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="noir-noel-${id}-${suffix}.jpg"`
      );
    }
    res.sendFile(filePath);
  });

  app.delete('/api/strips/:id', (req, res) => {
    const id = req.params.id;
    if (!VALID_ID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid strip ID.' });
      return;
    }
    const manifest = readManifest();
    const next = manifest.filter((entry) => entry.id !== id);
    writeManifest(next);

    const sPath = stripFilePath(id, 'strip');
    const pPath = stripFilePath(id, 'print');
    if (fs.existsSync(sPath)) fs.unlinkSync(sPath);
    if (fs.existsSync(pPath)) fs.unlinkSync(pPath);

    res.json({ deleted: true });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Noir & Noël Photobooth server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
