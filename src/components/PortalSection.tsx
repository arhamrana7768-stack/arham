import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  KeyRound,
  Loader2,
  LogOut,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { SHOP_WHATSAPP_NUMBER } from '../data/services';
import {
  ORDER_STATUS_META,
  formatPkr,
  formatUrduDate,
  type ClientOrder,
  type CustomerProfile,
  type OrderAttachment,
  type OrderStatus,
} from '../types/orders';

interface PortalSectionProps {
  lastCreatedOrder: ClientOrder | null;
  customerToken: string | null;
  customerProfile: CustomerProfile | null;
  onCustomerAuthChange: (
    token: string | null,
    profile: CustomerProfile | null
  ) => void;
}

type PortalTab = 'track' | 'customer' | 'admin';
type CustomerAuthView = 'login-cnic' | 'register' | 'login-tracking';

interface AuthStatus {
  adminConfigured: boolean;
  adminManagedByEnv: boolean;
}

function isValidCnic(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return /^\d{13}$/.test(digits);
}

function isValidPakistaniPhone(input: string): boolean {
  const cleaned = input.replace(/[\s-]/g, '');
  return /^(\+92|0)?3\d{9}$/.test(cleaned);
}

export function PortalSection({
  lastCreatedOrder,
  customerToken,
  customerProfile,
  onCustomerAuthChange,
}: PortalSectionProps) {
  const [activeTab, setActiveTab] = useState<PortalTab>('track');
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    adminConfigured: true,
    adminManagedByEnv: false,
  });

  // Public tracking state
  const [trackOrderId, setTrackOrderId] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<ClientOrder | null>(null);

  // Customer account / portal state
  const [customerAuthView, setCustomerAuthView] =
    useState<CustomerAuthView>('login-cnic');
  const [loginCnic, setLoginCnic] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regCnic, setRegCnic] = useState('');
  const [regDob, setRegDob] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerCode, setCustomerCode] = useState('');

  const [customerOrders, setCustomerOrders] = useState<ClientOrder[]>([]);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [customerError, setCustomerError] = useState<string | null>(null);

  // Admin portal state (token strictly in React memory)
  const [adminCodeInput, setAdminCodeInput] = useState('');
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminOrders, setAdminOrders] = useState<ClientOrder[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminFilterStatus, setAdminFilterStatus] = useState<'all' | OrderStatus>('all');
  const [adminSearch, setAdminSearch] = useState('');
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [draftEdits, setDraftEdits] = useState<
    Record<string, { status: OrderStatus; adminNote: string; finalPrice: string }>
  >({});

  // First-run setup form state (when env var and claimed hash are not set)
  const [setupAdminCode, setSetupAdminCode] = useState('');
  const [setupLoading, setSetupLoading] = useState(false);
  const [setupMessage, setSetupMessage] = useState<string | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);

  const loadAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status');
      if (res.ok) {
        const data = (await res.json()) as AuthStatus;
        setAuthStatus(data);
      }
    } catch {
      // Ignore transient load error
    }
  }, []);

  useEffect(() => {
    loadAuthStatus();
  }, [loadAuthStatus]);

  const fetchCustomerOrders = useCallback(
    async (token: string) => {
      setCustomerLoading(true);
      setCustomerError(null);
      try {
        const res = await fetch('/api/customer/orders', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as { orders?: ClientOrder[]; error?: string };
        if (!res.ok) {
          setCustomerError(data.error || 'آرڈرز لوڈ کرنے میں مسئلہ پیش آیا۔');
          if (res.status === 401 || res.status === 403) {
            onCustomerAuthChange(null, null);
          }
          return;
        }
        setCustomerOrders(data.orders || []);
      } catch {
        setCustomerError('سرور سے رابطہ نہیں ہو سکا۔');
      } finally {
        setCustomerLoading(false);
      }
    },
    [onCustomerAuthChange]
  );

  // Sync tracking fields & refresh customer orders when a new order is submitted
  useEffect(() => {
    if (lastCreatedOrder) {
      setTrackOrderId(lastCreatedOrder.id);
      setTrackPhone(lastCreatedOrder.phone);
      setTrackedOrder(lastCreatedOrder);
      setTrackError(null);
      setCustomerPhone(lastCreatedOrder.phone);
      setCustomerCode(lastCreatedOrder.id);
      if (customerToken) {
        fetchCustomerOrders(customerToken);
      }
    }
  }, [lastCreatedOrder, customerToken, fetchCustomerOrders]);

  const fetchAdminOrders = useCallback(async (token: string) => {
    setAdminLoading(true);
    setAdminError(null);
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as { orders?: ClientOrder[]; error?: string };
      if (!res.ok) {
        setAdminError(data.error || 'ایڈمن آرڈرز لوڈ کرنے میں مسئلہ پیش آیا۔');
        if (res.status === 401 || res.status === 403) {
          setAdminToken(null);
        }
        return;
      }
      const list = data.orders || [];
      setAdminOrders(list);
      const initialDrafts: Record<
        string,
        { status: OrderStatus; adminNote: string; finalPrice: string }
      > = {};
      for (const order of list) {
        initialDrafts[order.id] = {
          status: order.status,
          adminNote: order.adminNote || '',
          finalPrice:
            typeof order.finalPrice === 'number' ? String(order.finalPrice) : '',
        };
      }
      setDraftEdits(initialDrafts);
    } catch {
      setAdminError('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setAdminLoading(false);
    }
  }, []);

  const handleTrackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTrackLoading(true);
    setTrackError(null);
    setTrackedOrder(null);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: trackOrderId.trim(),
          phone: trackPhone.trim(),
        }),
      });
      const data = (await res.json()) as { order?: ClientOrder; error?: string };
      if (!res.ok || !data.order) {
        setTrackError(data.error || 'آرڈر نہیں ملا۔');
        return;
      }
      setTrackedOrder(data.order);
    } catch {
      setTrackError('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setTrackLoading(false);
    }
  };

  const handleCustomerCnicLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidCnic(loginCnic)) {
      setCustomerError('درست 13 ہندسوں کا شناختی کارڈ نمبر درج کریں۔');
      return;
    }
    setCustomerLoading(true);
    setCustomerError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'customer',
          cnic: loginCnic.trim(),
          password: loginPassword,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        profile?: CustomerProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.profile) {
        setCustomerError(data.error || 'شناختی کارڈ نمبر یا پاس ورڈ غلط ہے۔');
        return;
      }
      onCustomerAuthChange(data.token, data.profile);
      setLoginPassword('');
      await fetchCustomerOrders(data.token);
    } catch {
      setCustomerError('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setCustomerLoading(false);
    }
  };

  const handleCustomerRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidCnic(regCnic)) {
      setCustomerError('درست 13 ہندسوں کا شناختی کارڈ نمبر درج کریں۔');
      return;
    }
    if (!regDob) {
      setCustomerError('تاریخِ پیدائش درج کریں۔');
      return;
    }
    if (!isValidPakistaniPhone(regPhone)) {
      setCustomerError('درست پاکستانی موبائل نمبر درج کریں (مثلاً 03001234567)۔');
      return;
    }
    if (regPassword.length < 6) {
      setCustomerError('پاس ورڈ کم از کم 6 حروف کا ہونا چاہیے۔');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setCustomerError('دونوں پاس ورڈ ایک جیسے نہیں ہیں۔');
      return;
    }

    setCustomerLoading(true);
    setCustomerError(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cnic: regCnic.trim(),
          dob: regDob,
          phone: regPhone.trim(),
          password: regPassword,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        profile?: CustomerProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.profile) {
        setCustomerError(data.error || 'اکاؤنٹ بنانے میں مسئلہ پیش آیا۔');
        return;
      }
      onCustomerAuthChange(data.token, data.profile);
      setRegPassword('');
      setRegConfirmPassword('');
      await fetchCustomerOrders(data.token);
    } catch {
      setCustomerError('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setCustomerLoading(false);
    }
  };

  const handleCustomerTrackingLogin = async (e: FormEvent) => {
    e.preventDefault();
    setCustomerLoading(true);
    setCustomerError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'customer',
          phone: customerPhone.trim(),
          code: customerCode.trim(),
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        profile?: CustomerProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.profile) {
        setCustomerError(data.error || 'لاگ ان ناکام رہا۔');
        return;
      }
      onCustomerAuthChange(data.token, data.profile);
      setCustomerCode('');
      await fetchCustomerOrders(data.token);
    } catch {
      setCustomerError('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setCustomerLoading(false);
    }
  };

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAdminLoading(true);
    setAdminError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'admin',
          code: adminCodeInput.trim(),
        }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAdminError(data.error || 'ایڈمن کوڈ درست نہیں ہے۔');
        return;
      }
      setAdminToken(data.token);
      setAdminCodeInput('');
      await fetchAdminOrders(data.token);
    } catch {
      setAdminError('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setAdminLoading(false);
    }
  };

  const handleBootstrap = async (e: FormEvent) => {
    e.preventDefault();
    setSetupLoading(true);
    setSetupError(null);
    setSetupMessage(null);
    try {
      const res = await fetch('/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminCode: setupAdminCode.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setSetupError(data.error || 'کوڈ سیٹ کرنے میں مسئلہ پیش آیا۔');
        return;
      }
      setSetupAdminCode('');
      setSetupMessage('ایڈمن کوڈ محفوظ ہو گیا ہے۔ اب آپ اپنے کوڈ سے لاگ ان کر سکتے ہیں۔');
      await loadAuthStatus();
    } catch {
      setSetupError('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setSetupLoading(false);
    }
  };

  const handleSaveOrder = async (orderId: string) => {
    if (!adminToken) return;
    const draft = draftEdits[orderId];
    if (!draft) return;

    const trimmedPrice = draft.finalPrice.trim();
    const parsedPrice = trimmedPrice === '' ? null : Number(trimmedPrice);
    if (
      parsedPrice !== null &&
      (!Number.isInteger(parsedPrice) || parsedPrice < 0 || parsedPrice > 500000)
    ) {
      setAdminError('حتمی بل 0 سے 500,000 روپے کے درمیان صحیح عدد ہونا چاہیے۔');
      return;
    }

    setSavingOrderId(orderId);
    setAdminError(null);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          status: draft.status,
          adminNote: draft.adminNote,
          finalPrice: parsedPrice,
        }),
      });
      const data = (await res.json()) as { order?: ClientOrder; error?: string };
      if (!res.ok || !data.order) {
        setAdminError(data.error || 'تبدیلی محفوظ نہیں ہو سکی۔');
        return;
      }
      setAdminOrders((prev) =>
        prev.map((o) => (o.id === orderId ? data.order! : o))
      );
    } catch {
      setAdminError('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setSavingOrderId(null);
    }
  };

  const handleDownloadAttachment = async (
    order: ClientOrder,
    attachment?: OrderAttachment
  ) => {
    if (!adminToken) return;
    const endpoint = attachment
      ? `/api/admin/uploads/${encodeURIComponent(order.id)}/${encodeURIComponent(
          attachment.id
        )}`
      : `/api/admin/uploads/${encodeURIComponent(order.id)}`;
    try {
      const res = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        setAdminError('فائل ڈاؤنلوڈ کرنے میں مسئلہ پیش آیا۔');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        attachment?.originalFileName || order.originalFileName || `${order.id}-file`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setAdminError('فائل ڈاؤنلوڈ کرنے میں مسئلہ پیش آیا۔');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!adminToken) return;
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        setAdminError('آرڈر حذف نہیں ہو سکا۔');
        return;
      }
      setAdminOrders((prev) => prev.filter((o) => o.id !== orderId));
      setConfirmDeleteId(null);
    } catch {
      setAdminError('سرور سے رابطہ نہیں ہو سکا۔');
    }
  };

  const filteredAdminOrders = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return adminOrders.filter((o) => {
      const matchesStatus =
        adminFilterStatus === 'all' || o.status === adminFilterStatus;
      const matchesSearch =
        !q ||
        o.id.toLowerCase().includes(q) ||
        o.customer.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.serviceTitle.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [adminOrders, adminFilterStatus, adminSearch]);

  const adminCounts = useMemo(() => {
    return {
      total: adminOrders.length,
      pending: adminOrders.filter((o) => o.status === 'pending').length,
      printing: adminOrders.filter((o) => o.status === 'printing').length,
      readyOrDone: adminOrders.filter(
        (o) => o.status === 'ready' || o.status === 'completed'
      ).length,
    };
  }, [adminOrders]);

  return (
    <section
      id="account"
      className="border-b border-slate-200 bg-slate-50 py-16 sm:py-20"
    >
      <span id="portal" className="sr-only" aria-hidden="true" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="urdu-ui text-xs font-semibold text-[#1256a5]">
              آن لائن ٹریکنگ · کسٹمر اکاؤنٹ · ایڈمن پینل
            </p>
            <h2 className="mt-2 text-2xl font-bold text-[#092c55] sm:text-3xl">
              کسٹمر اکاؤنٹ اور آرڈر ٹریکنگ
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="پورٹل منتخب کریں"
            className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-200/70 p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'track'}
              onClick={() => setActiveTab('track')}
              className={`urdu-ui inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                activeTab === 'track'
                  ? 'bg-white text-[#092c55] shadow-sm'
                  : 'text-slate-600 hover:text-[#092c55]'
              }`}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>آرڈر ٹریک کریں</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'customer'}
              onClick={() => setActiveTab('customer')}
              className={`urdu-ui inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                activeTab === 'customer'
                  ? 'bg-white text-[#092c55] shadow-sm'
                  : 'text-slate-600 hover:text-[#092c55]'
              }`}
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>کسٹمر اکاؤنٹ</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'admin'}
              onClick={() => setActiveTab('admin')}
              className={`urdu-ui inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                activeTab === 'admin'
                  ? 'bg-white text-[#092c55] shadow-sm'
                  : 'text-slate-600 hover:text-[#092c55]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>ایڈمن پینل</span>
            </button>
          </div>
        </div>

        {/* TAB 1: PUBLIC 2-FACTOR ORDER TRACKING */}
        {activeTab === 'track' && (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <form
              onSubmit={handleTrackSubmit}
              className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5"
            >
              <h3 className="text-lg font-bold text-[#092c55]">
                اپنے آرڈر کا اسٹیٹس معلوم کریں
              </h3>
              <p className="mt-1 text-sm leading-[1.9] text-slate-600">
                رازداری کے تحفظ کے لیے آرڈر نمبر اور اپنا موبائل نمبر دونوں درج کریں۔
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="track-order-id"
                    className="urdu-ui block text-sm font-semibold text-slate-800"
                  >
                    آرڈر نمبر
                  </label>
                  <input
                    id="track-order-id"
                    type="text"
                    required
                    dir="ltr"
                    value={trackOrderId}
                    onChange={(e) => setTrackOrderId(e.target.value)}
                    placeholder="RR-1001"
                    className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="track-phone"
                    className="urdu-ui block text-sm font-semibold text-slate-800"
                  >
                    موبائل نمبر
                  </label>
                  <input
                    id="track-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    dir="ltr"
                    value={trackPhone}
                    onChange={(e) => setTrackPhone(e.target.value)}
                    placeholder="03001234567"
                    className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {trackError && (
                <p
                  role="alert"
                  className="urdu-ui mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                >
                  {trackError}
                </p>
              )}

              <button
                type="submit"
                disabled={trackLoading}
                className="urdu-ui mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#092c55] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#1256a5] disabled:opacity-60"
              >
                {trackLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                <span>اسٹیٹس چیک کریں</span>
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
              {trackedOrder ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <span className="latin text-sm font-extrabold text-[#092c55]">
                        {trackedOrder.id}
                      </span>
                      <h3 className="mt-1 text-lg font-bold text-[#092c55]">
                        {trackedOrder.serviceTitle}
                      </h3>
                    </div>
                    <span
                      className={`urdu-ui rounded-lg border px-3 py-1 text-xs font-bold ${
                        ORDER_STATUS_META[trackedOrder.status].badgeClass
                      }`}
                    >
                      {ORDER_STATUS_META[trackedOrder.status].label}
                    </span>
                  </div>

                  <dl className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="urdu-ui text-xs text-slate-500">کسٹمر</dt>
                      <dd className="mt-0.5 font-semibold text-slate-900">
                        {trackedOrder.customer}
                      </dd>
                    </div>
                    <div>
                      <dt className="urdu-ui text-xs text-slate-500">تعداد و انداز</dt>
                      <dd className="mt-0.5 text-slate-800">
                        <span className="latin font-semibold">{trackedOrder.copies}</span> ·{' '}
                        <span className="urdu-ui text-xs">{trackedOrder.printSide}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="urdu-ui text-xs text-slate-500">آرڈر کا وقت</dt>
                      <dd className="latin mt-0.5 text-xs text-slate-600">
                        {formatUrduDate(trackedOrder.createdAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="urdu-ui text-xs text-slate-500">قیمت / بل</dt>
                      <dd className="urdu-ui mt-0.5 text-xs font-bold text-[#092c55]">
                        {typeof trackedOrder.finalPrice === 'number' ? (
                          <span>
                            حتمی بل:{' '}
                            <span className="text-emerald-700">
                              {formatPkr(trackedOrder.finalPrice)}
                            </span>
                          </span>
                        ) : typeof trackedOrder.estimatedTotal === 'number' ? (
                          <span>
                            اندازاً قیمت: {formatPkr(trackedOrder.estimatedTotal)}
                          </span>
                        ) : (
                          'فیس کے مطابق'
                        )}
                      </dd>
                    </div>
                    {trackedOrder.files.length > 0 && (
                      <div className="sm:col-span-2">
                        <dt className="urdu-ui text-xs text-slate-500">
                          منسلک فائلیں ({trackedOrder.files.length})
                        </dt>
                        <dd className="latin mt-0.5 text-xs font-medium text-slate-800">
                          {trackedOrder.files.map((f) => f.originalFileName).join(', ')}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {trackedOrder.adminNote && (
                    <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                      <div className="urdu-ui text-xs font-bold text-[#092c55]">
                        دکان کا پیغام
                      </div>
                      <p className="mt-1 text-sm text-slate-800">{trackedOrder.adminNote}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center">
                  <Search className="h-9 w-9 text-slate-300" aria-hidden="true" />
                  <p className="mt-3 text-base font-semibold text-[#092c55]">
                    آرڈر نمبر درج کر کے اسٹیٹس دیکھیں
                  </p>
                  <p className="mt-1 max-w-md text-sm text-slate-500">
                    اوپر فارم میں آرڈر جمع کروانے پر آپ کو فوراً ٹریکنگ نمبر (مثلاً{' '}
                    <span className="latin font-semibold">RR-1001</span>) مل جاتا ہے۔
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CUSTOMER ACCOUNT (CNIC REGISTER / LOGIN + TRACKING LOGIN) */}
        {activeTab === 'customer' && (
          <div className="mt-8">
            {!customerToken ? (
              <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                <div
                  role="tablist"
                  aria-label="کسٹمر اکاؤنٹ کا طریقہ منتخب کریں"
                  className="grid grid-cols-1 gap-1.5 rounded-xl bg-slate-100 p-1.5 sm:grid-cols-3"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={customerAuthView === 'login-cnic'}
                    onClick={() => {
                      setCustomerAuthView('login-cnic');
                      setCustomerError(null);
                    }}
                    className={`urdu-ui min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      customerAuthView === 'login-cnic'
                        ? 'bg-white text-[#092c55] shadow-sm'
                        : 'text-slate-600 hover:text-[#092c55]'
                    }`}
                  >
                    اکاؤنٹ میں داخل ہوں
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={customerAuthView === 'register'}
                    onClick={() => {
                      setCustomerAuthView('register');
                      setCustomerError(null);
                    }}
                    className={`urdu-ui min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      customerAuthView === 'register'
                        ? 'bg-white text-[#092c55] shadow-sm'
                        : 'text-slate-600 hover:text-[#092c55]'
                    }`}
                  >
                    نیا اکاؤنٹ بنائیں
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={customerAuthView === 'login-tracking'}
                    onClick={() => {
                      setCustomerAuthView('login-tracking');
                      setCustomerError(null);
                    }}
                    className={`urdu-ui min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      customerAuthView === 'login-tracking'
                        ? 'bg-white text-[#092c55] shadow-sm'
                        : 'text-slate-600 hover:text-[#092c55]'
                    }`}
                  >
                    ٹریکنگ نمبر سے کھولیں
                  </button>
                </div>

                {customerAuthView === 'login-cnic' && (
                  <form onSubmit={handleCustomerCnicLogin} className="mt-6 space-y-4">
                    <div>
                      <h3 className="text-lg font-bold text-[#092c55]">
                        اکاؤنٹ میں داخل ہوں
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        اپنے شناختی کارڈ نمبر اور پاس ورڈ کے ذریعے اپنے تمام آرڈرز دیکھیں۔
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="login-cnic"
                        className="urdu-ui block text-sm font-semibold text-slate-800"
                      >
                        شناختی کارڈ نمبر (CNIC)
                      </label>
                      <input
                        id="login-cnic"
                        type="text"
                        required
                        dir="ltr"
                        value={loginCnic}
                        onChange={(e) => setLoginCnic(e.target.value)}
                        placeholder="38302-1234567-1"
                        className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="login-password"
                        className="urdu-ui block text-sm font-semibold text-slate-800"
                      >
                        پاس ورڈ
                      </label>
                      <input
                        id="login-password"
                        type="password"
                        required
                        dir="ltr"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="پاس ورڈ درج کریں"
                        className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                      />
                    </div>

                    {customerError && (
                      <p
                        role="alert"
                        className="urdu-ui rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                      >
                        {customerError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={customerLoading}
                      className="urdu-ui inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1256a5] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#092c55] disabled:opacity-60"
                    >
                      {customerLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>لاگ ان کریں</span>
                    </button>
                  </form>
                )}

                {customerAuthView === 'register' && (
                  <form onSubmit={handleCustomerRegister} className="mt-6 space-y-4">
                    <div>
                      <h3 className="text-lg font-bold text-[#092c55]">
                        نیا کسٹمر اکاؤنٹ بنائیں
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        آپ کی معلومات محفوظ طریقے سے سرور پر ہیش کر کے رکھی جاتی ہیں۔
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="reg-cnic"
                          className="urdu-ui block text-sm font-semibold text-slate-800"
                        >
                          شناختی کارڈ نمبر
                        </label>
                        <input
                          id="reg-cnic"
                          type="text"
                          required
                          dir="ltr"
                          value={regCnic}
                          onChange={(e) => setRegCnic(e.target.value)}
                          placeholder="38302-1234567-1"
                          className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-dob"
                          className="urdu-ui block text-sm font-semibold text-slate-800"
                        >
                          تاریخِ پیدائش
                        </label>
                        <input
                          id="reg-dob"
                          type="date"
                          required
                          dir="ltr"
                          value={regDob}
                          onChange={(e) => setRegDob(e.target.value)}
                          className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="reg-phone"
                          className="urdu-ui block text-sm font-semibold text-slate-800"
                        >
                          موبائل نمبر
                        </label>
                        <input
                          id="reg-phone"
                          type="tel"
                          inputMode="tel"
                          required
                          dir="ltr"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="03001234567"
                          className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-password"
                          className="urdu-ui block text-sm font-semibold text-slate-800"
                        >
                          پاس ورڈ (کم از کم 6 حروف)
                        </label>
                        <input
                          id="reg-password"
                          type="password"
                          required
                          minLength={6}
                          dir="ltr"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-confirm-password"
                          className="urdu-ui block text-sm font-semibold text-slate-800"
                        >
                          پاس ورڈ کی تصدیق
                        </label>
                        <input
                          id="reg-confirm-password"
                          type="password"
                          required
                          minLength={6}
                          dir="ltr"
                          value={regConfirmPassword}
                          onChange={(e) => setRegConfirmPassword(e.target.value)}
                          className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    {customerError && (
                      <p
                        role="alert"
                        className="urdu-ui rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                      >
                        {customerError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={customerLoading}
                      className="urdu-ui inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#092c55] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#1256a5] disabled:opacity-60"
                    >
                      {customerLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>اکاؤنٹ رجسٹر کریں</span>
                    </button>
                  </form>
                )}

                {customerAuthView === 'login-tracking' && (
                  <form onSubmit={handleCustomerTrackingLogin} className="mt-6 space-y-4">
                    <div>
                      <h3 className="text-lg font-bold text-[#092c55]">
                        ٹریکنگ نمبر کے ذریعے رسائی
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        اگر اکاؤنٹ رجسٹر نہیں تو اپنا موبائل نمبر اور کوئی بھی آرڈر نمبر
                        درج کریں۔
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="cust-portal-phone"
                        className="urdu-ui block text-sm font-semibold text-slate-800"
                      >
                        موبائل نمبر
                      </label>
                      <input
                        id="cust-portal-phone"
                        type="tel"
                        inputMode="tel"
                        required
                        dir="ltr"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="03001234567"
                        className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cust-portal-code"
                        className="urdu-ui block text-sm font-semibold text-slate-800"
                      >
                        ٹریکنگ نمبر / کسٹمر رسائی کوڈ
                      </label>
                      <input
                        id="cust-portal-code"
                        type="text"
                        required
                        dir="ltr"
                        value={customerCode}
                        onChange={(e) => setCustomerCode(e.target.value)}
                        placeholder="RR-1001"
                        className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                      />
                    </div>

                    {customerError && (
                      <p
                        role="alert"
                        className="urdu-ui rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                      >
                        {customerError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={customerLoading}
                      className="urdu-ui inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1256a5] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#092c55] disabled:opacity-60"
                    >
                      {customerLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>کسٹمر پورٹل کھولیں</span>
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <p className="urdu-ui text-xs text-slate-500">لاگ ان شدہ کسٹمر</p>
                    <h3 className="latin text-lg font-bold text-[#092c55]">
                      {customerProfile?.cnic
                        ? `${customerProfile.cnic} · ${customerProfile.phone}`
                        : customerProfile?.phone || customerPhone}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => fetchCustomerOrders(customerToken)}
                      className="urdu-ui min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#1256a5]"
                    >
                      تازہ کریں
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCustomerAuthChange(null, null);
                        setCustomerOrders([]);
                      }}
                      className="urdu-ui inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>لاگ آؤٹ</span>
                    </button>
                  </div>
                </div>

                {customerOrders.length === 0 ? (
                  <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-8 text-center">
                    <p className="text-base font-semibold text-[#092c55]">
                      آپ کے اکاؤنٹ پر ابھی کوئی آرڈر موجود نہیں ہے۔
                    </p>
                    <a
                      href="#order"
                      className="urdu-ui mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-[#1256a5] px-5 py-2 text-xs font-bold text-white"
                    >
                      پہلا آرڈر جمع کروائیں
                    </a>
                  </div>
                ) : (
                  <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                    {customerOrders.map((order) => (
                      <article
                        key={order.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/50 p-5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="latin text-sm font-extrabold text-[#092c55]">
                            {order.id}
                          </span>
                          <span
                            className={`urdu-ui rounded-lg border px-2.5 py-0.5 text-xs font-bold ${
                              ORDER_STATUS_META[order.status].badgeClass
                            }`}
                          >
                            {ORDER_STATUS_META[order.status].label}
                          </span>
                        </div>

                        <h4 className="mt-2 text-base font-bold text-[#092c55]">
                          {order.serviceTitle}
                        </h4>

                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                          <span>
                            تعداد: <strong className="latin">{order.copies}</strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="urdu-ui">{order.printSide}</span>
                          <span aria-hidden="true">·</span>
                          <span className="latin">{formatUrduDate(order.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-[#092c55]">
                            {typeof order.finalPrice === 'number' ? (
                              <span className="text-emerald-700">
                                حتمی بل: {formatPkr(order.finalPrice)}
                              </span>
                            ) : typeof order.estimatedTotal === 'number' ? (
                              <span>اندازاً: {formatPkr(order.estimatedTotal)}</span>
                            ) : (
                              'فیس کے مطابق'
                            )}
                          </span>
                        </div>

                        {order.files.length > 0 && (
                          <p className="latin mt-2 truncate text-[11px] text-slate-500">
                            فائلیں ({order.files.length}):{' '}
                            {order.files.map((f) => f.originalFileName).join(', ')}
                          </p>
                        )}

                        {order.adminNote && (
                          <p className="mt-3 rounded-lg border border-blue-200 bg-white p-3 text-xs text-slate-700">
                            <strong>دکان کا پیغام:</strong> {order.adminNote}
                          </p>
                        )}

                        <div className="mt-4 flex justify-end">
                          <a
                            href={`https://wa.me/${SHOP_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                              `السلام علیکم، میرے آرڈر نمبر ${order.id} (${order.serviceTitle}) کے بارے میں معلومات درکار ہیں۔`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="urdu-ui text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            واٹس ایپ پر رابطہ کریں
                          </a>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ADMIN PANEL */}
        {activeTab === 'admin' && (
          <div id="admin" className="mt-8">
            {!authStatus.adminConfigured ? (
              <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                <h3 className="text-lg font-bold text-[#092c55]">
                  پہلی بار ایڈمن کوڈ سیٹ اپ
                </h3>
                <p className="mt-1 text-sm leading-[1.9] text-slate-600">
                  سرور پر ابھی ایڈمن کوڈ سیٹ نہیں ہے۔ اپنا محفوظ ایڈمن کوڈ درج کر کے
                  ایڈمن پینل فعال کریں۔
                </p>

                <form onSubmit={handleBootstrap} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="setup-admin-code"
                      className="urdu-ui block text-sm font-semibold text-slate-800"
                    >
                      ایڈمن کوڈ (کم از کم 4 حروف) <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="setup-admin-code"
                      type="password"
                      required
                      minLength={4}
                      dir="ltr"
                      value={setupAdminCode}
                      onChange={(e) => setSetupAdminCode(e.target.value)}
                      placeholder="ایڈمن کوڈ درج کریں"
                      className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {setupError && (
                    <p
                      role="alert"
                      className="urdu-ui rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                    >
                      {setupError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={setupLoading}
                    className="urdu-ui inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#092c55] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#1256a5] disabled:opacity-60"
                  >
                    {setupLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>ایڈمن کوڈ محفوظ کریں</span>
                  </button>
                </form>
              </div>
            ) : !adminToken ? (
              <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                <h3 className="text-lg font-bold text-[#092c55]">ایڈمن پینل لاگ ان</h3>
                <p className="mt-1 text-sm leading-[1.9] text-slate-600">
                  تمام آرڈرز دیکھنے اور اسٹیٹس تبدیل کرنے کے لیے اپنا ایڈمن کوڈ درج کریں۔
                </p>

                {setupMessage && (
                  <p className="urdu-ui mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                    {setupMessage}
                  </p>
                )}

                <form onSubmit={handleAdminLogin} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="admin-code-input"
                      className="urdu-ui block text-sm font-semibold text-slate-800"
                    >
                      ایڈمن رسائی کوڈ
                    </label>
                    <input
                      id="admin-code-input"
                      type="password"
                      required
                      dir="ltr"
                      value={adminCodeInput}
                      onChange={(e) => setAdminCodeInput(e.target.value)}
                      placeholder="••••••••"
                      className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm text-slate-900 focus:border-[#1256a5] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {adminError && (
                    <p
                      role="alert"
                      className="urdu-ui rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                    >
                      {adminError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={adminLoading}
                    className="urdu-ui inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#092c55] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#1256a5] disabled:opacity-60"
                  >
                    {adminLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>ایڈمن پینل کھولیں</span>
                  </button>
                </form>
              </div>
            ) : (
              <div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="urdu-ui text-xs text-slate-500">کل آرڈرز</div>
                    <div className="latin mt-1 text-2xl font-extrabold text-[#092c55]">
                      {adminCounts.total}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="urdu-ui text-xs text-slate-500">موصول شدہ</div>
                    <div className="latin mt-1 text-2xl font-extrabold text-amber-700">
                      {adminCounts.pending}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="urdu-ui text-xs text-slate-500">کام جاری ہے</div>
                    <div className="latin mt-1 text-2xl font-extrabold text-[#1256a5]">
                      {adminCounts.printing}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="urdu-ui text-xs text-slate-500">تیار / مکمل</div>
                    <div className="latin mt-1 text-2xl font-extrabold text-emerald-700">
                      {adminCounts.readyOrDone}
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={adminSearch}
                      onChange={(e) => setAdminSearch(e.target.value)}
                      placeholder="نام، نمبر یا آرڈر نمبر تلاش کریں..."
                      className="urdu-ui min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-[#1256a5] focus:outline-none sm:w-64"
                    />
                    <select
                      aria-label="اسٹیٹس فلٹر"
                      value={adminFilterStatus}
                      onChange={(e) =>
                        setAdminFilterStatus(e.target.value as 'all' | OrderStatus)
                      }
                      className="urdu-ui min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1256a5] focus:outline-none"
                    >
                      <option value="all">تمام اسٹیٹس</option>
                      <option value="pending">موصول ہوگیا</option>
                      <option value="printing">کام جاری ہے</option>
                      <option value="ready">تیار ہے</option>
                      <option value="completed">مکمل ہوگیا</option>
                      <option value="cancelled">منسوخ</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fetchAdminOrders(adminToken)}
                      className="urdu-ui min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#1256a5]"
                    >
                      تازہ کریں
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminToken(null);
                        setAdminOrders([]);
                      }}
                      className="urdu-ui inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-200/70 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>لاگ آؤٹ</span>
                    </button>
                  </div>
                </div>

                {adminError && (
                  <p
                    role="alert"
                    className="urdu-ui mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
                  >
                    {adminError}
                  </p>
                )}

                {filteredAdminOrders.length === 0 ? (
                  <div className="mt-6 rounded-xl border border-slate-200 bg-white p-10 text-center">
                    <p className="text-base font-semibold text-[#092c55]">
                      کوئی آرڈر موجود نہیں ہے۔
                    </p>
                  </div>
                ) : (
                  <div className="mt-6 space-y-4">
                    {filteredAdminOrders.map((order) => {
                      const draft = draftEdits[order.id] ?? {
                        status: order.status,
                        adminNote: order.adminNote || '',
                        finalPrice:
                          typeof order.finalPrice === 'number'
                            ? String(order.finalPrice)
                            : '',
                      };
                      return (
                        <article
                          key={order.id}
                          className="rounded-xl border border-slate-200 bg-white p-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                            <div>
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="latin text-sm font-extrabold text-[#092c55]">
                                  {order.id}
                                </span>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span className="font-bold text-[#092c55]">
                                  {order.customer}
                                </span>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <a
                                  href={`tel:${order.phone}`}
                                  className="latin text-xs font-semibold text-[#1256a5] hover:underline"
                                >
                                  {order.phone}
                                </a>
                              </div>
                              <p className="mt-1 text-sm font-semibold text-slate-800">
                                {order.serviceTitle}{' '}
                                <span className="urdu-ui text-xs font-normal text-slate-500">
                                  (تعداد: <span className="latin">{order.copies}</span> ·{' '}
                                  {order.printSide})
                                </span>
                              </p>
                              <p className="mt-1 text-xs text-slate-600">
                                اندازاً قیمت:{' '}
                                <span className="font-semibold text-[#092c55]">
                                  {typeof order.estimatedTotal === 'number'
                                    ? formatPkr(order.estimatedTotal)
                                    : 'فیس کے مطابق'}
                                </span>
                                {typeof order.finalPrice === 'number' && (
                                  <>
                                    {' · '}حتمی بل:{' '}
                                    <span className="font-bold text-emerald-700">
                                      {formatPkr(order.finalPrice)}
                                    </span>
                                  </>
                                )}
                              </p>
                              {order.details && (
                                <p className="mt-1 text-xs text-slate-600">
                                  ہدایات: {order.details}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {order.files.length > 0
                                ? order.files.map((fileItem) => (
                                    <button
                                      key={fileItem.id}
                                      type="button"
                                      onClick={() =>
                                        handleDownloadAttachment(order, fileItem)
                                      }
                                      className="urdu-ui inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#092c55] hover:border-[#1256a5]"
                                    >
                                      <Download
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span className="latin max-w-[140px] truncate">
                                        {fileItem.originalFileName}
                                      </span>
                                    </button>
                                  ))
                                : order.hasAttachment && (
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadAttachment(order)}
                                      className="urdu-ui inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#092c55] hover:border-[#1256a5]"
                                    >
                                      <Download
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span className="latin max-w-[140px] truncate">
                                        {order.originalFileName || 'فائل'}
                                      </span>
                                    </button>
                                  )}

                              <span
                                className={`urdu-ui rounded-lg border px-2.5 py-1 text-xs font-bold ${
                                  ORDER_STATUS_META[order.status].badgeClass
                                }`}
                              >
                                {ORDER_STATUS_META[order.status].label}
                              </span>
                            </div>
                          </div>

                          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
                            <div className="sm:col-span-3">
                              <label className="urdu-ui block text-xs font-semibold text-slate-600">
                                اسٹیٹس تبدیل کریں
                              </label>
                              <select
                                value={draft.status}
                                onChange={(e) =>
                                  setDraftEdits((prev) => ({
                                    ...prev,
                                    [order.id]: {
                                      ...draft,
                                      status: e.target.value as OrderStatus,
                                    },
                                  }))
                                }
                                className="urdu-ui mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                              >
                                <option value="pending">موصول ہوگیا</option>
                                <option value="printing">کام جاری ہے</option>
                                <option value="ready">تیار ہے</option>
                                <option value="completed">مکمل ہوگیا</option>
                                <option value="cancelled">منسوخ</option>
                              </select>
                            </div>

                            <div className="sm:col-span-3">
                              <label className="urdu-ui block text-xs font-semibold text-slate-600">
                                حتمی بل (روپے)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={500000}
                                value={draft.finalPrice}
                                onChange={(e) =>
                                  setDraftEdits((prev) => ({
                                    ...prev,
                                    [order.id]: {
                                      ...draft,
                                      finalPrice: e.target.value,
                                    },
                                  }))
                                }
                                placeholder={
                                  typeof order.estimatedTotal === 'number'
                                    ? String(order.estimatedTotal)
                                    : 'مثلاً 250'
                                }
                                className="latin mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900"
                              />
                            </div>

                            <div className="sm:col-span-4">
                              <label className="urdu-ui block text-xs font-semibold text-slate-600">
                                کسٹمر کے لیے پیغام
                              </label>
                              <input
                                type="text"
                                value={draft.adminNote}
                                onChange={(e) =>
                                  setDraftEdits((prev) => ({
                                    ...prev,
                                    [order.id]: {
                                      ...draft,
                                      adminNote: e.target.value,
                                    },
                                  }))
                                }
                                placeholder="مثلاً آرڈر تیار ہے، آ کر وصول کر لیں"
                                className="urdu-ui mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900"
                              />
                            </div>

                            <div className="flex items-end gap-2 sm:col-span-2">
                              <button
                                type="button"
                                disabled={savingOrderId === order.id}
                                onClick={() => handleSaveOrder(order.id)}
                                className="urdu-ui min-h-[40px] flex-1 rounded-lg bg-[#1256a5] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#092c55] disabled:opacity-60"
                              >
                                {savingOrderId === order.id ? 'محفوظ...' : 'محفوظ'}
                              </button>
                              <button
                                type="button"
                                aria-label="آرڈر حذف کریں"
                                onClick={() => setConfirmDeleteId(order.id)}
                                className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          {confirmDeleteId === order.id && (
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                              <span className="urdu-ui text-xs font-semibold text-red-800">
                                کیا آپ واقعی آرڈر {order.id} کو حذف کرنا چاہتے ہیں؟
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOrder(order.id)}
                                  className="urdu-ui min-h-[34px] rounded-md bg-red-600 px-3 py-1 text-xs font-bold text-white hover:bg-red-700"
                                >
                                  ہاں، حذف کریں
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="urdu-ui min-h-[34px] rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700"
                                >
                                  منسوخ
                                </button>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
