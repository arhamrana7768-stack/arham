import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

dotenv.config();

type OrderStatus = 'pending' | 'printing' | 'ready' | 'completed' | 'cancelled';

interface StoredOrderFile {
  id: string;
  originalFileName: string;
  storedFileName: string;
  fileMimeType: string;
  fileSizeBytes: number;
}

interface StoredOrder {
  id: string;
  customer: string;
  phone: string;
  phoneNormalized: string;
  customerCnic?: string | null;
  serviceId: string;
  serviceTitle: string;
  printSide: string;
  copies: number;
  rate: number | null;
  estimatedTotal: number | null;
  finalPrice: number | null;
  details: string;
  adminNote: string;
  status: OrderStatus;
  files?: StoredOrderFile[];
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

interface StoredCustomerUser {
  cnicNormalized: string;
  cnicFormatted: string;
  dob: string;
  phone: string;
  phoneNormalized: string;
  passwordHash: ScryptHashRecord;
  createdAt: string;
}

interface AuthConfigStore {
  adminHash?: ScryptHashRecord;
}

interface AuthSessionPayload {
  role: 'admin' | 'customer';
  phoneNormalized?: string;
  cnicNormalized?: string;
  cnicFormatted?: string;
  dob?: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  session?: AuthSessionPayload;
}

const VALID_SERVICES: Record<string, { title: string; rate: number | null }> = {
  'bw-photocopy': { title: 'بلیک اینڈ وائٹ فوٹو کاپی', rate: 20 },
  'color-photocopy': { title: 'کلر فوٹو کاپی', rate: 50 },
  'color-printing': { title: 'کلر پرنٹنگ', rate: 30 },
  'bw-printing': { title: 'بلیک اینڈ وائٹ پرنٹنگ', rate: 20 },
  'passport-photos': { title: 'پاسپورٹ سائز تصاویر', rate: 100 },
  'urgent-photo-print': { title: 'فوری فوٹو پرنٹنگ', rate: 150 },
  'document-scanning': { title: 'دستاویزات اسکیننگ', rate: 20 },
  'document-lamination': { title: 'دستاویزات لیمینیشن', rate: 60 },
  'urdu-english-composing': { title: 'اردو اور انگلش کمپوزنگ', rate: 200 },
  'cv-resume': { title: 'سی وی اور ریزیومے بنانا', rate: 300 },
  'atomic-c5-docs': { title: 'اٹامک چائنا C-5 پروجیکٹ دستاویزات', rate: 350 },
  'online-form-filling': { title: 'آن لائن فارم فلنگ', rate: null },
  'online-job-apply': { title: 'آن لائن جاب درخواستیں (آرمی، پی اے ایف وغیرہ)', rate: 200 },
  'govt-fee-payment': { title: 'سرکاری فیس جمع کروانا', rate: null },
  'driving-license': { title: 'ڈرائیونگ لائسنس خدمات', rate: null },
  'vehicle-token-tax': { title: 'گاڑی ٹوکن ٹیکس', rate: null },
  'nadra-esahulat': { title: 'نادرا ای سہولت', rate: null },
  'jazzcash-easypaisa': { title: 'جاز کیش اور ایزی پیسہ', rate: null },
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

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES_PER_ORDER = 10;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const ORDERS_FILE = path.resolve(DATA_DIR, 'orders.json');
const USERS_FILE = path.resolve(DATA_DIR, 'users.json');
const AUTH_FILE = path.resolve(DATA_DIR, 'auth-config.json');

const SESSION_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? Buffer.from(process.env.SESSION_SECRET.trim(), 'utf8')
    : crypto.randomBytes(32);

let writeChain: Promise<unknown> = Promise.resolve();
function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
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

async function readUsers(): Promise<StoredCustomerUser[]> {
  await ensureStorage();
  try {
    const raw = await fs.readFile(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredCustomerUser[]) : [];
  } catch {
    return [];
  }
}

async function writeUsers(users: StoredCustomerUser[]): Promise<void> {
  await ensureStorage();
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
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

function normalizeCnic(raw: string): { digits: string; formatted: string } | null {
  const digits = raw.replace(/\D/g, '');
  if (!/^\d{13}$/.test(digits)) return null;
  const formatted = `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
  return { digits, formatted };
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

function getOptionalSession(req: Request): AuthSessionPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return verifySessionToken(header.slice('Bearer '.length).trim());
}

function sanitizeOrderForClient(order: StoredOrder) {
  const normalizedFiles: Array<{
    id: string;
    originalFileName: string;
    fileSizeBytes: number;
  }> = Array.isArray(order.files)
    ? order.files.map((f) => ({
        id: f.id,
        originalFileName: f.originalFileName,
        fileSizeBytes: f.fileSizeBytes,
      }))
    : order.storedFileName && order.originalFileName
      ? [
          {
            id: 'legacy-0',
            originalFileName: order.originalFileName,
            fileSizeBytes: order.fileSizeBytes ?? 0,
          },
        ]
      : [];

  const effectiveRate = typeof order.rate === 'number' ? order.rate : null;
  const computedEstimated =
    typeof order.estimatedTotal === 'number'
      ? order.estimatedTotal
      : effectiveRate !== null
        ? effectiveRate * order.copies
        : null;

  return {
    id: order.id,
    customer: order.customer,
    phone: order.phone,
    serviceId: order.serviceId,
    serviceTitle: order.serviceTitle,
    printSide: order.printSide,
    copies: order.copies,
    rate: effectiveRate,
    estimatedTotal: computedEstimated,
    finalPrice: typeof order.finalPrice === 'number' ? order.finalPrice : null,
    details: order.details,
    adminNote: order.adminNote,
    status: order.status,
    files: normalizedFiles,
    originalFileName:
      normalizedFiles[0]?.originalFileName ?? order.originalFileName ?? null,
    hasAttachment: normalizedFiles.length > 0 || Boolean(order.storedFileName),
    fileSizeBytes: normalizedFiles[0]?.fileSizeBytes ?? order.fileSizeBytes ?? null,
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
  app.use(express.json({ limit: '75mb' }));

  app.get('/api/auth/status', async (_req: Request, res: Response) => {
    const envAdmin = process.env.ADMIN_CODE?.trim() ?? '';
    const config = await readAuthConfig();
    res.json({
      adminConfigured: Boolean(envAdmin || config.adminHash),
      adminManagedByEnv: Boolean(envAdmin),
    });
  });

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

  // Customer registration via CNIC + DOB + Phone + Password
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    const body = req.body as {
      cnic?: unknown;
      dob?: unknown;
      phone?: unknown;
      password?: unknown;
    };

    const rawCnic = typeof body?.cnic === 'string' ? body.cnic.trim() : '';
    const cnicInfo = normalizeCnic(rawCnic);
    const dob = typeof body?.dob === 'string' ? body.dob.trim() : '';
    const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const phoneNormalized = normalizePakistaniPhone(rawPhone);
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!cnicInfo) {
      res.status(400).json({ error: 'درست 13 ہندسوں کا شناختی کارڈ نمبر درج کریں۔' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(Date.parse(dob))) {
      res.status(400).json({ error: 'درست تاریخِ پیدائش درج کریں۔' });
      return;
    }
    if (!phoneNormalized) {
      res
        .status(400)
        .json({ error: 'درست پاکستانی موبائل نمبر درج کریں (مثلاً 03001234567)۔' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'پاس ورڈ کم از کم 6 حروف کا ہونا چاہیے۔' });
      return;
    }

    const createdUser = await enqueueWrite<StoredCustomerUser | null>(async () => {
      const users = await readUsers();
      if (users.some((u) => u.cnicNormalized === cnicInfo.digits)) {
        return null;
      }

      const user: StoredCustomerUser = {
        cnicNormalized: cnicInfo.digits,
        cnicFormatted: cnicInfo.formatted,
        dob,
        phone: phoneNormalized,
        phoneNormalized,
        passwordHash: hashSecret(password),
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      await writeUsers(users);
      return user;
    });

    if (!createdUser) {
      res.status(409).json({
        error: 'اس شناختی کارڈ نمبر پر اکاؤنٹ پہلے سے موجود ہے۔',
      });
      return;
    }

    const token = signSessionToken({
      role: 'customer',
      phoneNormalized: createdUser.phoneNormalized,
      cnicNormalized: createdUser.cnicNormalized,
      cnicFormatted: createdUser.cnicFormatted,
      dob: createdUser.dob,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      token,
      role: 'customer',
      profile: {
        cnic: createdUser.cnicFormatted,
        phone: createdUser.phoneNormalized,
        dob: createdUser.dob,
      },
    });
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
      cnic?: unknown;
      password?: unknown;
    };
    const role = body?.role === 'admin' || body?.role === 'customer' ? body.role : null;

    if (!role) {
      res.status(400).json({ error: 'مطلوبہ تفصیلات درج کریں۔' });
      return;
    }

    const config = await readAuthConfig();

    if (role === 'admin') {
      const code = typeof body?.code === 'string' ? body.code.trim() : '';
      if (!code) {
        res.status(400).json({ error: 'ایڈمن کوڈ درج کریں۔' });
        return;
      }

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

    // Customer Mode 1: CNIC + Password
    const rawCnic = typeof body?.cnic === 'string' ? body.cnic.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (rawCnic || password) {
      const cnicInfo = normalizeCnic(rawCnic);
      if (!cnicInfo || !password) {
        res.status(400).json({ error: 'شناختی کارڈ نمبر اور پاس ورڈ دونوں درج کریں۔' });
        return;
      }

      const users = await readUsers();
      const matchedUser = users.find((u) => u.cnicNormalized === cnicInfo.digits);
      if (!matchedUser || !verifySecretHash(password, matchedUser.passwordHash)) {
        recordLoginFailure(ip);
        res.status(401).json({ error: 'شناختی کارڈ نمبر یا پاس ورڈ غلط ہے۔' });
        return;
      }

      clearLoginFailures(ip);
      const token = signSessionToken({
        role: 'customer',
        phoneNormalized: matchedUser.phoneNormalized,
        cnicNormalized: matchedUser.cnicNormalized,
        cnicFormatted: matchedUser.cnicFormatted,
        dob: matchedUser.dob,
        exp: Date.now() + 24 * 60 * 60 * 1000,
      });
      res.json({
        token,
        role: 'customer',
        profile: {
          cnic: matchedUser.cnicFormatted,
          phone: matchedUser.phoneNormalized,
          dob: matchedUser.dob,
        },
      });
      return;
    }

    // Customer Mode 2: Phone + Tracking Number
    const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    const phoneNormalized = normalizePakistaniPhone(rawPhone);
    if (!phoneNormalized || !code) {
      res
        .status(400)
        .json({ error: 'موبائل نمبر اور ٹریکنگ نمبر یا شناختی کارڈ اور پاس ورڈ درج کریں۔' });
      return;
    }

    const trackingCode = code.toUpperCase();
    const orders = await readOrders();
    const matchedOrder = orders.find(
      (o) => o.id.toUpperCase() === trackingCode && o.phoneNormalized === phoneNormalized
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
    res.json({
      token,
      role: 'customer',
      profile: {
        cnic: '',
        phone: phoneNormalized,
        dob: '',
      },
    });
  });

  app.get(
    '/api/auth/me',
    requireAuth(['admin', 'customer']),
    (req: AuthenticatedRequest, res: Response) => {
      res.json({
        role: req.session?.role,
        phone: req.session?.phoneNormalized ?? null,
        cnic: req.session?.cnicFormatted ?? null,
        dob: req.session?.dob ?? null,
      });
    }
  );

  // Create new order + up to 10 attachments (max 5 MB each)
  app.post('/api/orders', async (req: Request, res: Response) => {
    const body = req.body as {
      customer?: unknown;
      phone?: unknown;
      serviceId?: unknown;
      printSide?: unknown;
      copies?: unknown;
      rate?: unknown;
      details?: unknown;
      files?: Array<{
        name?: unknown;
        type?: unknown;
        dataBase64?: unknown;
      }> | null;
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
    const serviceMeta = VALID_SERVICES[serviceId];
    const printSide =
      typeof body?.printSide === 'string' && VALID_PRINT_SIDES.has(body.printSide)
        ? body.printSide
        : 'یک طرفہ (Single Side)';
    const copies = Number(body?.copies);
    const details =
      typeof body?.details === 'string' ? body.details.trim().slice(0, 1000) : '';

    let customRate: number | null = null;
    if (body?.rate !== undefined && body?.rate !== null && body?.rate !== '') {
      const parsedRate = Number(body.rate);
      if (!Number.isInteger(parsedRate) || parsedRate < 0 || parsedRate > 500000) {
        res
          .status(400)
          .json({ error: 'درج کردہ ریٹ 0 سے 500,000 روپے کے درمیان صحیح عدد ہونا چاہیے۔' });
        return;
      }
      customRate = parsedRate;
    }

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
    if (!serviceMeta) {
      res.status(400).json({ error: 'منتخب سروس درست نہیں ہے۔' });
      return;
    }
    if (!Number.isInteger(copies) || copies < 1 || copies > 10000) {
      res.status(400).json({ error: 'کاپیوں کی تعداد 1 سے 10,000 کے درمیان ہونی چاہیے۔' });
      return;
    }

    const incomingFiles: Array<{ name?: unknown; type?: unknown; dataBase64?: unknown }> =
      Array.isArray(body?.files)
        ? body.files
        : body?.file && typeof body.file === 'object'
          ? [body.file]
          : [];

    if (incomingFiles.length > MAX_FILES_PER_ORDER) {
      res
        .status(400)
        .json({ error: 'زیادہ سے زیادہ 10 فائلیں اپلوڈ کی جا سکتی ہیں۔' });
      return;
    }

    const storedFiles: StoredOrderFile[] = [];
    const writtenPaths: string[] = [];

    try {
      for (const fileItem of incomingFiles) {
        if (!fileItem || typeof fileItem !== 'object') continue;
        const rawName =
          typeof fileItem.name === 'string' ? path.basename(fileItem.name) : '';
        const ext = path.extname(rawName).toLowerCase();
        const rawBase64 =
          typeof fileItem.dataBase64 === 'string' ? fileItem.dataBase64 : '';
        const rawType =
          typeof fileItem.type === 'string' ? fileItem.type.slice(0, 100) : '';

        if (!rawName || !ALLOWED_EXTENSIONS.has(ext)) {
          throw new Error('صرف JPG, PNG, PDF, DOC یا DOCX فائل اپلوڈ کرنے کی اجازت ہے۔');
        }

        const cleanedBase64 = rawBase64.includes(',')
          ? rawBase64.split(',').pop() || ''
          : rawBase64;
        const buffer = Buffer.from(cleanedBase64, 'base64');

        if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
          throw new Error('ہر فائل کا سائز زیادہ سے زیادہ 5 MB ہو سکتا ہے۔');
        }

        const safeFileName = `${crypto.randomUUID()}${ext}`;
        const targetPath = path.resolve(UPLOADS_DIR, safeFileName);
        if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
          throw new Error('فائل محفوظ کرنے میں مسئلہ پیش آیا۔');
        }

        await fs.writeFile(targetPath, buffer);
        writtenPaths.push(targetPath);

        storedFiles.push({
          id: crypto.randomUUID(),
          originalFileName: rawName.slice(0, 140),
          storedFileName: safeFileName,
          fileMimeType: rawType || 'application/octet-stream',
          fileSizeBytes: buffer.length,
        });
      }
    } catch (err) {
      for (const p of writtenPaths) {
        await fs.unlink(p).catch(() => {});
      }
      const message =
        err instanceof Error ? err.message : 'فائل محفوظ کرنے میں مسئلہ پیش آیا۔';
      res.status(400).json({ error: message });
      return;
    }

    const effectiveRate = customRate !== null ? customRate : serviceMeta.rate;
    const estimatedTotal =
      typeof effectiveRate === 'number' ? effectiveRate * copies : null;

    const optionalSession = getOptionalSession(req);
    const customerCnic =
      optionalSession?.role === 'customer' && optionalSession.cnicNormalized
        ? optionalSession.cnicNormalized
        : null;

    const now = new Date().toISOString();
    let createdOrder: StoredOrder | null = null;

    await enqueueWrite(async () => {
      const orders = await readOrders();
      const maxExisting = orders.reduce((max, o) => {
        const m = o.id.match(/^RR-(\d+)$/i);
        return m ? Math.max(max, Number(m[1])) : max;
      }, 1000);
      const id = `RR-${Math.max(maxExisting + 1, 1001 + orders.length)}`;

      const firstFile = storedFiles[0] ?? null;
      const order: StoredOrder = {
        id,
        customer,
        phone: phoneNormalized,
        phoneNormalized,
        customerCnic,
        serviceId,
        serviceTitle: serviceMeta.title,
        printSide,
        copies,
        rate: effectiveRate,
        estimatedTotal,
        finalPrice: null,
        details,
        adminNote: '',
        status: 'pending',
        files: storedFiles,
        originalFileName: firstFile?.originalFileName ?? null,
        storedFileName: firstFile?.storedFileName ?? null,
        fileMimeType: firstFile?.fileMimeType ?? null,
        fileSizeBytes: firstFile?.fileSizeBytes ?? null,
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

  // Public 2-factor order tracking (requires Order ID + Phone)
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

  // Customer Portal orders (returns orders for authenticated customer's phone or CNIC)
  app.get(
    '/api/customer/orders',
    requireAuth(['customer']),
    async (req: AuthenticatedRequest, res: Response) => {
      const phone = req.session?.phoneNormalized;
      const cnic = req.session?.cnicNormalized;
      if (!phone && !cnic) {
        res.status(403).json({ error: 'کسٹمر کی تصدیق درکار ہے۔' });
        return;
      }
      const orders = await readOrders();
      const mine = orders
        .filter(
          (o) =>
            (phone && o.phoneNormalized === phone) ||
            (cnic && o.customerCnic === cnic)
        )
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

  // Admin Portal: update status, finalPrice, and adminNote
  app.patch(
    '/api/admin/orders/:id',
    requireAuth(['admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const orderId = req.params.id?.trim().toUpperCase();
      const body = req.body as {
        status?: unknown;
        adminNote?: unknown;
        finalPrice?: unknown;
      };

      const nextStatus =
        typeof body?.status === 'string' && VALID_STATUSES.has(body.status as OrderStatus)
          ? (body.status as OrderStatus)
          : null;

      const nextAdminNote =
        typeof body?.adminNote === 'string'
          ? body.adminNote.trim().slice(0, 500)
          : undefined;

      let nextFinalPrice: number | null | undefined = undefined;
      if (body?.finalPrice === null || body?.finalPrice === '') {
        nextFinalPrice = null;
      } else if (body?.finalPrice !== undefined) {
        const parsed = Number(body.finalPrice);
        if (!Number.isInteger(parsed) || parsed < 0 || parsed > 500000) {
          res
            .status(400)
            .json({ error: 'حتمی بل 0 سے 500,000 روپے کے درمیان صحیح عدد ہونا چاہیے۔' });
          return;
        }
        nextFinalPrice = parsed;
      }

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
          finalPrice:
            nextFinalPrice !== undefined
              ? nextFinalPrice
              : typeof current.finalPrice === 'number'
                ? current.finalPrice
                : null,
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

  // Admin Portal: download specific attachment (or legacy single attachment)
  app.get(
    '/api/admin/uploads/:id/:fileId?',
    requireAuth(['admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const orderId = req.params.id?.trim().toUpperCase();
      const fileId = req.params.fileId?.trim();
      const orders = await readOrders();
      const order = orders.find((o) => o.id.toUpperCase() === orderId);

      if (!order) {
        res.status(404).json({ error: 'آرڈر موجود نہیں ہے۔' });
        return;
      }

      let targetStoredName: string | null = null;
      let targetDownloadName: string | null = null;

      if (Array.isArray(order.files) && order.files.length > 0) {
        const matched = fileId
          ? order.files.find((f) => f.id === fileId)
          : order.files[0];
        if (matched) {
          targetStoredName = matched.storedFileName;
          targetDownloadName = matched.originalFileName;
        }
      } else if (!fileId || fileId === 'legacy-0') {
        targetStoredName = order.storedFileName;
        targetDownloadName = order.originalFileName;
      }

      if (!targetStoredName) {
        res.status(404).json({ error: 'فائل موجود نہیں ہے۔' });
        return;
      }

      const safeBasename = path.basename(targetStoredName);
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

      res.download(resolvedPath, targetDownloadName || safeBasename);
    }
  );

  // Admin Portal: delete order + all attachments
  app.delete(
    '/api/admin/orders/:id',
    requireAuth(['admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const orderId = req.params.id?.trim().toUpperCase();
      let deleted = false;
      const filesToRemove: string[] = [];

      await enqueueWrite(async () => {
        const orders = await readOrders();
        const idx = orders.findIndex((o) => o.id.toUpperCase() === orderId);
        if (idx === -1) return;
        const target = orders[idx];
        if (Array.isArray(target.files)) {
          for (const f of target.files) {
            filesToRemove.push(f.storedFileName);
          }
        }
        if (target.storedFileName) {
          filesToRemove.push(target.storedFileName);
        }
        orders.splice(idx, 1);
        await writeOrders(orders);
        deleted = true;
      });

      if (!deleted) {
        res.status(404).json({ error: 'آرڈر موجود نہیں ہے۔' });
        return;
      }

      const uniqueFiles = new Set(filesToRemove);
      for (const fileName of uniqueFiles) {
        const resolvedPath = path.resolve(UPLOADS_DIR, path.basename(fileName));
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
