import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

dotenv.config();

type OrderStatus = 'pending' | 'printing' | 'ready' | 'completed' | 'cancelled';

interface StoredOrder {
  id: string;
  customer: string;
  phone: string;
  phoneNormalized: string;
  serviceId: string;
  serviceTitle: string;
  printSide: string;
  copies: number;
  details: string;
  adminNote: string;
  status: OrderStatus;
  originalFileName: string | null;
  storedFileName: string | null;
  fileMimeType: string | null;
  fileSizeBytes: number | null;
  createdAt: string;
  updatedAt: string;
}

interface ScryptHashRecord {
  salt: string;
  hash: string;
}

interface AuthConfigStore {
  adminHash?: ScryptHashRecord;
}

interface AuthSessionPayload {
  role: 'admin' | 'customer';
  phoneNormalized?: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  session?: AuthSessionPayload;
}

const VALID_SERVICES: Record<string, string> = {
  'bw-photocopy': 'بلیک اینڈ وائٹ فوٹو کاپی',
  'color-photocopy': 'کلر فوٹو کاپی',
  'color-printing': 'کلر پرنٹنگ',
  'bw-printing': 'بلیک اینڈ وائٹ پرنٹنگ',
  'passport-photos': 'پاسپورٹ سائز تصاویر',
  'urgent-photo-print': 'ارجنٹ فوٹو پرنٹنگ',
  'document-scanning': 'دستاویزات اسکیننگ',
  'document-lamination': 'دستاویزات لیمینیشن',
  'urdu-english-composing': 'اردو اور انگلش کمپوزنگ',
  'cv-resume': 'سی وی اور ریزیومے',
  'online-form-filling': 'آن لائن فارم فلنگ',
  'online-job-apply': 'آن لائن جاب اپلائی',
  'govt-fee-payment': 'گورنمنٹ فیس ادائیگی',
  'driving-license': 'ڈرائیونگ لائسنس سروسز',
  'vehicle-token-tax': 'گاڑیوں کا ٹوکن ٹیکس',
  'nadra-esahulat': 'نادرا ای سہولت',
  'jazzcash-easypaisa': 'جاز کیش اور ایزی پیسہ',
};

const VALID_PRINT_SIDES = new Set([
  'یک طرفہ (Single Side)',
  'دو طرفہ (Double Side)',
  'ارجنٹ (Urgent)',
]);

const VALID_STATUSES = new Set<OrderStatus>([
  'pending',
  'printing',
  'ready',
  'completed',
  'cancelled',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.doc',
  '.docx',
]);

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const ORDERS_FILE = path.resolve(DATA_DIR, 'orders.json');
const AUTH_FILE = path.resolve(DATA_DIR, 'auth-config.json');

const SESSION_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? Buffer.from(process.env.SESSION_SECRET.trim(), 'utf8')
    : crypto.randomBytes(32);

let writeChain: Promise<void> = Promise.resolve();
function enqueueWrite(task: () => Promise<void>): Promise<void> {
  const next = writeChain.then(task, task);
  writeChain = next.catch(() => {});
  return next;
}

async function ensureStorage(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

async function readOrders(): Promise<StoredOrder[]> {
  await ensureStorage();
  try {
    const raw = await fs.readFile(ORDERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredOrder[]) : [];
  } catch {
    return [];
  }
}

async function writeOrders(orders: StoredOrder[]): Promise<void> {
  await ensureStorage();
  await fs.writeFile(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf8');
}

async function readAuthConfig(): Promise<AuthConfigStore> {
  await ensureStorage();
  try {
    const raw = await fs.readFile(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AuthConfigStore) : {};
  } catch {
    return {};
  }
}

async function writeAuthConfig(config: AuthConfigStore): Promise<void> {
  await ensureStorage();
  await fs.writeFile(AUTH_FILE, JSON.stringify(config, null, 2), 'utf8');
}

function hashSecret(code: string): ScryptHashRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(code, salt, 64).toString('hex');
  return { salt, hash };
}

function verifySecretHash(code: string, record: ScryptHashRecord): boolean {
  const derived = crypto.scryptSync(code, record.salt, 64);
  const stored = Buffer.from(record.hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function verifyConstantText(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function normalizePakistaniPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s-]/g, '');
  const match = cleaned.match(/^(?:\+92|0)?(3\d{9})$/);
  return match ? `0${match[1]}` : null;
}

function signSessionToken(payload: AuthSessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_KEY).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifySessionToken(token: string): AuthSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_KEY)
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as AuthSessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    if (parsed.role !== 'admin' && parsed.role !== 'customer') return null;
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeOrderForClient(order: StoredOrder) {
  return {
    id: order.id,
    customer: order.customer,
    phone: order.phone,
    serviceId: order.serviceId,
    serviceTitle: order.serviceTitle,
    printSide: order.printSide,
    copies: order.copies,
    details: order.details,
    adminNote: order.adminNote,
    status: order.status,
    originalFileName: order.originalFileName,
    hasAttachment: Boolean(order.storedFileName),
    fileSizeBytes: order.fileSizeBytes,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function requireAuth(allowedRoles: Array<'admin' | 'customer'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'لاگ ان درکار ہے۔' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    const session = verifySessionToken(token);
    if (!session || !allowedRoles.includes(session.role)) {
      res.status(403).json({ error: 'اس سیکشن تک رسائی کی اجازت نہیں۔' });
      return;
    }
    req.session = session;
    next();
  };
}

// Simple in-memory login attempt limiter per IP
const loginFailures = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry || now > entry.resetAt) {
    return true;
  }
  return entry.count < 15;
}
function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry || now > entry.resetAt) {
    loginFailures.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}
function clearLoginFailures(ip: string): void {
  loginFailures.delete(ip);
}

async function startServer() {
  await ensureStorage();
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '12mb' }));

  // Auth status endpoint
  app.get('/api/auth/status', async (_req: Request, res: Response) => {
    const envAdmin = process.env.ADMIN_CODE?.trim() ?? '';
    const config = await readAuthConfig();
    res.json({
      adminConfigured: Boolean(envAdmin || config.adminHash),
      adminManagedByEnv: Boolean(envAdmin),
    });
  });

  // One-time first-run bootstrap for preview when env ADMIN_CODE is not yet set
  app.post('/api/auth/bootstrap', async (req: Request, res: Response) => {
    const body = req.body as { adminCode?: unknown };
    const rawAdmin = typeof body?.adminCode === 'string' ? body.adminCode.trim() : '';

    if (rawAdmin.length < 4) {
      res.status(400).json({ error: 'ایڈمن کوڈ کم از کم 4 حروف کا ہونا چاہیے۔' });
      return;
    }

    let conflictError: string | null = null;

    await enqueueWrite(async () => {
      const envAdmin = process.env.ADMIN_CODE?.trim() ?? '';
      const config = await readAuthConfig();

      if (envAdmin || config.adminHash) {
        conflictError = 'ایڈمن کوڈ پہلے سے سیٹ ہے۔';
        return;
      }
      config.adminHash = hashSecret(rawAdmin);
      await writeAuthConfig(config);
    });

    if (conflictError) {
      res.status(409).json({ error: conflictError });
      return;
    }

    res.json({ ok: true });
  });

  // Role login (admin or customer)
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res
        .status(429)
        .json({ error: 'بہت زیادہ ناکام کوششیں۔ براہِ کرم 10 منٹ بعد کوشش کریں۔' });
      return;
    }

    const body = req.body as {
      role?: unknown;
      code?: unknown;
      phone?: unknown;
    };
    const role = body?.role === 'admin' || body?.role === 'customer' ? body.role : null;
    const code = typeof body?.code === 'string' ? body.code.trim() : '';

    if (!role || !code) {
      res.status(400).json({ error: 'مطلوبہ کوڈ درج کریں۔' });
      return;
    }

    const config = await readAuthConfig();

    if (role === 'admin') {
      const envAdmin = process.env.ADMIN_CODE?.trim() ?? '';
      let valid = false;
      if (envAdmin) {
        valid = verifyConstantText(code, envAdmin);
      } else if (config.adminHash) {
        valid = verifySecretHash(code, config.adminHash);
      } else {
        res.status(400).json({
          error: 'ایڈمن کوڈ ابھی سیٹ نہیں ہے۔ پہلے کوڈ سیٹ اپ مکمل کریں۔',
        });
        return;
      }

      if (!valid) {
        recordLoginFailure(ip);
        res.status(401).json({ error: 'ایڈمن کوڈ درست نہیں ہے۔' });
        return;
      }

      clearLoginFailures(ip);
      const token = signSessionToken({
        role: 'admin',
        exp: Date.now() + 24 * 60 * 60 * 1000,
      });
      res.json({ token, role: 'admin' });
      return;
    }

    // Customer login verifies mobile number + any valid tracking number belonging to that number
    const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const phoneNormalized = normalizePakistaniPhone(rawPhone);
    if (!phoneNormalized) {
      res
        .status(400)
        .json({ error: 'درست پاکستانی موبائل نمبر درج کریں (مثلاً 03001234567)۔' });
      return;
    }

    const trackingCode = code.toUpperCase();
    const orders = await readOrders();
    const matchedOrder = orders.find(
      (o) =>
        o.id.toUpperCase() === trackingCode && o.phoneNormalized === phoneNormalized
    );

    if (!matchedOrder) {
      recordLoginFailure(ip);
      res.status(401).json({
        error: 'اس موبائل نمبر اور ٹریکنگ نمبر سے کوئی آرڈر نہیں ملا۔',
      });
      return;
    }

    clearLoginFailures(ip);
    const token = signSessionToken({
      role: 'customer',
      phoneNormalized,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    res.json({ token, role: 'customer', phone: phoneNormalized });
  });

  app.get(
    '/api/auth/me',
    requireAuth(['admin', 'customer']),
    (req: AuthenticatedRequest, res: Response) => {
      res.json({
        role: req.session?.role,
        phone: req.session?.phoneNormalized ?? null,
      });
    }
  );

  // Create new order + optional attachment
  app.post('/api/orders', async (req: Request, res: Response) => {
    const body = req.body as {
      customer?: unknown;
      phone?: unknown;
      serviceId?: unknown;
      printSide?: unknown;
      copies?: unknown;
      details?: unknown;
      file?: {
        name?: unknown;
        type?: unknown;
        dataBase64?: unknown;
      } | null;
    };

    const customer = typeof body?.customer === 'string' ? body.customer.trim() : '';
    const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const phoneNormalized = normalizePakistaniPhone(rawPhone);
    const serviceId = typeof body?.serviceId === 'string' ? body.serviceId.trim() : '';
    const serviceTitle = VALID_SERVICES[serviceId];
    const printSide =
      typeof body?.printSide === 'string' && VALID_PRINT_SIDES.has(body.printSide)
        ? body.printSide
        : 'یک طرفہ (Single Side)';
    const copies = Number(body?.copies);
    const details =
      typeof body?.details === 'string' ? body.details.trim().slice(0, 1000) : '';

    if (customer.length < 2 || customer.length > 80) {
      res.status(400).json({ error: 'براہِ کرم اپنا درست نام درج کریں۔' });
      return;
    }
    if (!phoneNormalized) {
      res
        .status(400)
        .json({ error: 'درست پاکستانی موبائل نمبر درج کریں (مثلاً 03001234567)۔' });
      return;
    }
    if (!serviceTitle) {
      res.status(400).json({ error: 'منتخب سروس درست نہیں ہے۔' });
      return;
    }
    if (!Number.isInteger(copies) || copies < 1 || copies > 10000) {
      res.status(400).json({ error: 'کاپیوں کی تعداد 1 سے 10,000 کے درمیان ہونی چاہیے۔' });
      return;
    }

    let originalFileName: string | null = null;
    let storedFileName: string | null = null;
    let fileMimeType: string | null = null;
    let fileSizeBytes: number | null = null;

    if (body?.file && typeof body.file === 'object') {
      const rawName = typeof body.file.name === 'string' ? path.basename(body.file.name) : '';
      const ext = path.extname(rawName).toLowerCase();
      const rawBase64 =
        typeof body.file.dataBase64 === 'string' ? body.file.dataBase64 : '';
      const rawType = typeof body.file.type === 'string' ? body.file.type.slice(0, 100) : '';

      if (!rawName || !ALLOWED_EXTENSIONS.has(ext)) {
        res.status(400).json({
          error: 'صرف PDF, JPG, PNG, DOC یا DOCX فائل اپلوڈ کرنے کی اجازت ہے۔',
        });
        return;
      }

      const cleanedBase64 = rawBase64.includes(',')
        ? rawBase64.split(',').pop() || ''
        : rawBase64;
      const buffer = Buffer.from(cleanedBase64, 'base64');

      if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
        res.status(400).json({ error: 'فائل کا سائز زیادہ سے زیادہ 8 MB ہو سکتا ہے۔' });
        return;
      }

      const safeFileName = `${crypto.randomUUID()}${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, safeFileName);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'فائل محفوظ کرنے میں مسئلہ پیش آیا۔' });
        return;
      }

      await fs.writeFile(targetPath, buffer);
      originalFileName = rawName.slice(0, 140);
      storedFileName = safeFileName;
      fileMimeType = rawType || 'application/octet-stream';
      fileSizeBytes = buffer.length;
    }

    const now = new Date().toISOString();
    let createdOrder: StoredOrder | null = null;

    await enqueueWrite(async () => {
      const orders = await readOrders();
      const nextNum = 1001 + orders.length;
      const id = `RR-${nextNum}`;
      const order: StoredOrder = {
        id,
        customer,
        phone: phoneNormalized,
        phoneNormalized,
        serviceId,
        serviceTitle,
        printSide,
        copies,
        details,
        adminNote: '',
        status: 'pending',
        originalFileName,
        storedFileName,
        fileMimeType,
        fileSizeBytes,
        createdAt: now,
        updatedAt: now,
      };
      orders.unshift(order);
      await writeOrders(orders);
      createdOrder = order;
    });

    if (!createdOrder) {
      res.status(500).json({ error: 'آرڈر محفوظ کرنے میں ناکامی ہوئی۔' });
      return;
    }

    res.status(201).json({ order: sanitizeOrderForClient(createdOrder) });
  });

  // Public 2-factor order tracking (requires both Order ID + Phone)
  app.post('/api/orders/track', async (req: Request, res: Response) => {
    const body = req.body as { orderId?: unknown; phone?: unknown };
    const orderId =
      typeof body?.orderId === 'string' ? body.orderId.trim().toUpperCase() : '';
    const phoneNormalized =
      typeof body?.phone === 'string' ? normalizePakistaniPhone(body.phone.trim()) : null;

    if (!orderId || !phoneNormalized) {
      res.status(400).json({ error: 'آرڈر نمبر اور موبائل نمبر دونوں درج کریں۔' });
      return;
    }

    const orders = await readOrders();
    const match = orders.find(
      (o) => o.id.toUpperCase() === orderId && o.phoneNormalized === phoneNormalized
    );

    if (!match) {
      res
        .status(404)
        .json({ error: 'اس آرڈر نمبر اور موبائل نمبر سے کوئی آرڈر نہیں ملا۔' });
      return;
    }

    res.json({ order: sanitizeOrderForClient(match) });
  });

  // Customer Portal orders (only returns orders for authenticated customer's phone)
  app.get(
    '/api/customer/orders',
    requireAuth(['customer']),
    async (req: AuthenticatedRequest, res: Response) => {
      const phone = req.session?.phoneNormalized;
      if (!phone) {
        res.status(403).json({ error: 'کسٹمر نمبر کی تصدیق درکار ہے۔' });
        return;
      }
      const orders = await readOrders();
      const mine = orders
        .filter((o) => o.phoneNormalized === phone)
        .map(sanitizeOrderForClient);
      res.json({ orders: mine });
    }
  );

  // Admin Portal: list all orders
  app.get(
    '/api/admin/orders',
    requireAuth(['admin']),
    async (_req: AuthenticatedRequest, res: Response) => {
      const orders = await readOrders();
      res.json({ orders: orders.map(sanitizeOrderForClient) });
    }
  );

  // Admin Portal: update status and adminNote
  app.patch(
    '/api/admin/orders/:id',
    requireAuth(['admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const orderId = req.params.id?.trim().toUpperCase();
      const body = req.body as {
        status?: unknown;
        adminNote?: unknown;
      };

      const nextStatus =
        typeof body?.status === 'string' && VALID_STATUSES.has(body.status as OrderStatus)
          ? (body.status as OrderStatus)
          : null;

      const nextAdminNote =
        typeof body?.adminNote === 'string'
          ? body.adminNote.trim().slice(0, 500)
          : undefined;

      let updatedOrder: StoredOrder | null = null;

      await enqueueWrite(async () => {
        const orders = await readOrders();
        const idx = orders.findIndex((o) => o.id.toUpperCase() === orderId);
        if (idx === -1) return;

        const current = orders[idx];
        orders[idx] = {
          ...current,
          status: nextStatus ?? current.status,
          adminNote: nextAdminNote !== undefined ? nextAdminNote : current.adminNote,
          updatedAt: new Date().toISOString(),
        };
        await writeOrders(orders);
        updatedOrder = orders[idx];
      });

      if (!updatedOrder) {
        res.status(404).json({ error: 'آرڈر موجود نہیں ہے۔' });
        return;
      }

      res.json({ order: sanitizeOrderForClient(updatedOrder) });
    }
  );

  // Admin Portal: download uploaded file safely
  app.get(
    '/api/admin/uploads/:id',
    requireAuth(['admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const orderId = req.params.id?.trim().toUpperCase();
      const orders = await readOrders();
      const order = orders.find((o) => o.id.toUpperCase() === orderId);

      if (!order || !order.storedFileName) {
        res.status(404).json({ error: 'فائل موجود نہیں ہے۔' });
        return;
      }

      const safeBasename = path.basename(order.storedFileName);
      const resolvedPath = path.resolve(UPLOADS_DIR, safeBasename);
      if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(403).json({ error: 'فائل تک رسائی ممنوع ہے۔' });
        return;
      }

      try {
        await fs.access(resolvedPath);
      } catch {
        res.status(404).json({ error: 'فائل سرور پر دستیاب نہیں ہے۔' });
        return;
      }

      const downloadName = order.originalFileName || safeBasename;
      res.download(resolvedPath, downloadName);
    }
  );

  // Admin Portal: delete order
  app.delete(
    '/api/admin/orders/:id',
    requireAuth(['admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const orderId = req.params.id?.trim().toUpperCase();
      let deleted = false;
      let fileToRemove: string | null = null;

      await enqueueWrite(async () => {
        const orders = await readOrders();
        const idx = orders.findIndex((o) => o.id.toUpperCase() === orderId);
        if (idx === -1) return;
        fileToRemove = orders[idx].storedFileName;
        orders.splice(idx, 1);
        await writeOrders(orders);
        deleted = true;
      });

      if (!deleted) {
        res.status(404).json({ error: 'آرڈر موجود نہیں ہے۔' });
        return;
      }

      if (fileToRemove) {
        const resolvedPath = path.resolve(UPLOADS_DIR, path.basename(fileToRemove));
        if (resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
          await fs.unlink(resolvedPath).catch(() => {});
        }
      }

      res.json({ ok: true });
    }
  );

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
