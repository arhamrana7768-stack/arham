import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  Copy,
  FileText,
  Loader2,
  MessageCircle,
  Paperclip,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  SHOP_SERVICES,
  SHOP_WHATSAPP_NUMBER,
  formatServiceRate,
  type ShopService,
} from '../data/services';
import { formatPkr, type ClientOrder } from '../types/orders';

interface OrderSectionProps {
  selectedService: ShopService;
  customerToken: string | null;
  onSelectServiceById: (serviceId: string) => void;
  onOrderCreated: (order: ClientOrder) => void;
}

const PRINT_STYLE_OPTIONS = [
  { id: 'یک طرفہ (Single Side)', label: 'یک طرفہ (Single Side)' },
  { id: 'دو طرفہ (Double Side)', label: 'دو طرفہ (Double Side)' },
  { id: 'ارجنٹ (Urgent)', label: 'ارجنٹ (Urgent)' },
];

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 10;

interface SelectedFileEntry {
  key: string;
  file: File;
  previewUrl: string | null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isValidPakistaniPhone(input: string): boolean {
  const cleaned = input.replace(/[\s-]/g, '');
  return /^(\+92|0)?3\d{9}$/.test(cleaned);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('فائل پڑھنے میں ناکامی ہوئی۔'));
      }
    };
    reader.onerror = () => reject(new Error('فائل پڑھنے میں ناکامی ہوئی۔'));
    reader.readAsDataURL(file);
  });
}

export function OrderSection({
  selectedService,
  customerToken,
  onSelectServiceById,
  onOrderCreated,
}: OrderSectionProps) {
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [copies, setCopies] = useState<number>(1);
  const [printSide, setPrintSide] = useState(PRINT_STYLE_OPTIONS[0].id);
  const [rateInput, setRateInput] = useState('');
  const [details, setDetails] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<SelectedFileEntry[]>([]);
  const [errors, setErrors] = useState<{
    customer?: string;
    phone?: string;
    rate?: string;
    file?: string;
    submit?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState<{
    order: ClientOrder;
    messageText: string;
    whatsappUrl: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      for (const entry of selectedFiles) {
        if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
      }
    };
  }, [selectedFiles]);

  const parsedCustomRate = useMemo(() => {
    const trimmed = rateInput.trim();
    if (trimmed === '') return null;
    const n = Number(trimmed);
    return Number.isInteger(n) && n >= 0 && n <= 500000 ? n : null;
  }, [rateInput]);

  const effectiveRate =
    parsedCustomRate !== null ? parsedCustomRate : selectedService.rate;
  const estimatedTotal =
    typeof effectiveRate === 'number'
      ? effectiveRate * Math.max(1, copies || 1)
      : null;

  const handleFilesChange = (e: ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (incoming.length === 0) return;

    const oversized = incoming.find((f) => f.size > MAX_FILE_BYTES);
    if (oversized) {
      setErrors((prev) => ({
        ...prev,
        file: `فائل "${oversized.name}" 5 MB سے زیادہ ہے۔ ہر فائل زیادہ سے زیادہ 5 MB ہو سکتی ہے۔`,
      }));
      return;
    }

    if (selectedFiles.length + incoming.length > MAX_FILES) {
      setErrors((prev) => ({
        ...prev,
        file: `زیادہ سے زیادہ ${MAX_FILES} فائلیں اپلوڈ کی جا سکتی ہیں۔`,
      }));
      return;
    }

    const newEntries: SelectedFileEntry[] = incoming.map((file) => ({
      key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
      file,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
    }));

    setErrors((prev) => ({ ...prev, file: undefined }));
    setSelectedFiles((prev) => [...prev, ...newEntries]);
  };

  const handleRemoveFile = (key: string) => {
    setSelectedFiles((prev) => {
      const target = prev.find((f) => f.key === key);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.key !== key);
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: {
      customer?: string;
      phone?: string;
      rate?: string;
      file?: string;
      submit?: string;
    } = {};

    if (!customer.trim() || customer.trim().length < 2) {
      nextErrors.customer = 'براہِ کرم اپنا مکمل نام درج کریں۔';
    }
    if (!phone.trim()) {
      nextErrors.phone = 'براہِ کرم اپنا موبائل نمبر درج کریں۔';
    } else if (!isValidPakistaniPhone(phone)) {
      nextErrors.phone = 'درست پاکستانی موبائل نمبر درج کریں (مثلاً 03001234567)۔';
    }

    const trimmedRate = rateInput.trim();
    let customRate: number | null = null;
    if (trimmedRate !== '') {
      const n = Number(trimmedRate);
      if (!Number.isInteger(n) || n < 0 || n > 500000) {
        nextErrors.rate = 'ریٹ 0 سے 500,000 روپے کے درمیان صحیح عدد درج کریں۔';
      } else {
        customRate = n;
      }
    }

    if (selectedFiles.length > MAX_FILES) {
      nextErrors.file = `زیادہ سے زیادہ ${MAX_FILES} فائلیں اپلوڈ کی جا سکتی ہیں۔`;
    } else if (selectedFiles.some((f) => f.file.size > MAX_FILE_BYTES)) {
      nextErrors.file = 'ہر فائل کا سائز زیادہ سے زیادہ 5 MB ہو سکتا ہے۔';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const encodedFiles = await Promise.all(
        selectedFiles.map(async ({ file }) => ({
          name: file.name,
          type: file.type,
          dataBase64: await fileToBase64(file),
        }))
      );

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (customerToken) {
        headers.Authorization = `Bearer ${customerToken}`;
      }

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          customer: customer.trim(),
          phone: phone.trim(),
          serviceId: selectedService.id,
          printSide,
          copies: Math.max(1, copies || 1),
          rate: customRate,
          details: details.trim(),
          files: encodedFiles,
        }),
      });

      const data = (await response.json()) as { order?: ClientOrder; error?: string };
      if (!response.ok || !data.order) {
        setErrors({
          submit: data.error || 'آرڈر محفوظ کرنے میں مسئلہ پیش آیا۔ دوبارہ کوشش کریں۔',
        });
        return;
      }

      const saved = data.order;
      const lines = [
        'السلام علیکم، میں نے ویب سائٹ پر نیا آرڈر جمع کروایا ہے۔',
        `آرڈر نمبر: ${saved.id}`,
        `نام: ${saved.customer}`,
        `موبائل: ${saved.phone}`,
        `سروس: ${saved.serviceTitle}`,
        `انداز: ${saved.printSide}`,
        `تعداد: ${saved.copies}`,
        `اندازاً کل قیمت: ${
          typeof saved.estimatedTotal === 'number'
            ? `${saved.estimatedTotal} روپے`
            : 'فیس کے مطابق'
        }`,
      ];
      if (saved.details) {
        lines.push(`اضافی ہدایات: ${saved.details}`);
      }
      if (saved.files.length > 0) {
        lines.push(
          `منسلک فائلیں (${saved.files.length}): ${saved.files
            .map((f) => f.originalFileName)
            .join(', ')}`
        );
      }

      const messageText = lines.join('\n');
      const whatsappUrl = `https://wa.me/${SHOP_WHATSAPP_NUMBER}?text=${encodeURIComponent(
        messageText
      )}`;

      setSubmittedOrder({ order: saved, messageText, whatsappUrl });
      onOrderCreated(saved);
      setCopied(false);
    } catch {
      setErrors({
        submit: 'سرور سے رابطہ نہیں ہو سکا۔ براہِ کرم انٹرنیٹ چیک کر کے دوبارہ کوشش کریں۔',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyMessage = async () => {
    if (!submittedOrder) return;
    try {
      await navigator.clipboard.writeText(submittedOrder.messageText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleNewOrder = () => {
    for (const entry of selectedFiles) {
      if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
    }
    setSubmittedOrder(null);
    setSelectedFiles([]);
    setRateInput('');
    setDetails('');
    setCopied(false);
  };

  return (
    <section
      id="order"
      className="border-y border-slate-200 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="urdu-ui text-xs font-semibold text-[#1256a5]">
            آن لائن آرڈر اندراج و فائل اپلوڈ
          </p>
          <h2 className="mt-2 text-2xl font-bold text-[#092c55] sm:text-3xl">
            آن لائن آرڈر جمع کروائیں
          </h2>
          <p className="mt-2 text-sm leading-[2] text-slate-600 sm:text-base">
            اپنی مطلوبہ سروس منتخب کریں، <span className="latin">10</span> تک
            دستاویزات یا تصاویر اپلوڈ کریں اور فوری ٹریکنگ نمبر حاصل کریں۔
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-6 sm:p-8 lg:col-span-7">
            {submittedOrder ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <p className="urdu-ui text-xs font-semibold text-emerald-700">
                      آپ کا آرڈر کامیابی سے درج ہو گیا ہے
                    </p>
                    <h3 className="mt-1 text-xl font-bold text-[#092c55]">
                      آرڈر رسید اور ٹریکنگ نمبر
                    </h3>
                  </div>
                  <div className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-center">
                    <div className="urdu-ui text-[11px] text-slate-600">آرڈر نمبر</div>
                    <div className="latin text-base font-extrabold text-[#092c55]">
                      {submittedOrder.order.id}
                    </div>
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-1 gap-3 border-b border-slate-200 pb-5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="urdu-ui text-xs text-slate-500">کسٹمر کا نام</dt>
                    <dd className="mt-0.5 font-semibold text-[#092c55]">
                      {submittedOrder.order.customer}
                    </dd>
                  </div>
                  <div>
                    <dt className="urdu-ui text-xs text-slate-500">موبائل نمبر</dt>
                    <dd className="latin mt-0.5 font-semibold text-[#092c55]">
                      {submittedOrder.order.phone}
                    </dd>
                  </div>
                  <div>
                    <dt className="urdu-ui text-xs text-slate-500">منتخب سروس</dt>
                    <dd className="mt-0.5 font-semibold text-[#092c55]">
                      {submittedOrder.order.serviceTitle}
                    </dd>
                  </div>
                  <div>
                    <dt className="urdu-ui text-xs text-slate-500">تعداد و انداز</dt>
                    <dd className="mt-0.5 font-semibold text-slate-800">
                      <span className="latin">{submittedOrder.order.copies}</span> ·{' '}
                      <span className="urdu-ui text-xs">{submittedOrder.order.printSide}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="urdu-ui text-xs text-slate-500">اندازاً کل قیمت</dt>
                    <dd className="urdu-ui mt-0.5 font-bold text-[#1256a5]">
                      {typeof submittedOrder.order.estimatedTotal === 'number' ? (
                        <>
                          <span className="latin">
                            {submittedOrder.order.estimatedTotal.toLocaleString('en-PK')}
                          </span>{' '}
                          روپے
                        </>
                      ) : (
                        'فیس کے مطابق'
                      )}
                    </dd>
                  </div>
                  {submittedOrder.order.files.length > 0 && (
                    <div className="sm:col-span-2">
                      <dt className="urdu-ui text-xs text-slate-500">
                        منسلک فائلیں ({submittedOrder.order.files.length})
                      </dt>
                      <dd className="latin mt-1 space-y-0.5 text-xs font-semibold text-emerald-800">
                        {submittedOrder.order.files.map((f) => (
                          <div key={f.id}>
                            {f.originalFileName} ({formatFileSize(f.fileSizeBytes)})
                          </div>
                        ))}
                      </dd>
                    </div>
                  )}
                </dl>

                <p className="urdu-ui mt-4 text-xs leading-[1.9] text-slate-600">
                  اپنا آرڈر نمبر (
                  <span className="latin font-bold text-[#092c55]">
                    {submittedOrder.order.id}
                  </span>
                  ) محفوظ رکھیں تاکہ آپ نیچے اکاؤنٹ و ٹریکنگ سیکشن میں اس کی صورتحال دیکھ
                  سکیں۔
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <a
                    href={submittedOrder.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="urdu-ui inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>واٹس ایپ پر اطلاع دیں</span>
                  </a>

                  <a
                    href="#account"
                    className="urdu-ui inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#092c55] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1256a5]"
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                    <span>آرڈر ٹریک کریں</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="urdu-ui inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:border-[#1256a5] hover:text-[#092c55]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                        <span>کاپی ہو گیا</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" aria-hidden="true" />
                        <span>تفصیل کاپی کریں</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleNewOrder}
                    className="urdu-ui inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#092c55]"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>نیا آرڈر</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                <h3 className="text-lg font-bold text-[#092c55]">
                  آرڈر کی تفصیلات درج کریں
                </h3>

                {errors.submit && (
                  <p
                    role="alert"
                    className="urdu-ui mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 sm:text-sm"
                  >
                    {errors.submit}
                  </p>
                )}

                <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="customer-name"
                      className="urdu-ui block text-sm font-semibold text-slate-800"
                    >
                      آپ کا نام <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="customer-name"
                      type="text"
                      required
                      value={customer}
                      onChange={(e) => {
                        setCustomer(e.target.value);
                        if (errors.customer) setErrors((p) => ({ ...p, customer: undefined }));
                      }}
                      placeholder="اپنا مکمل نام لکھیں"
                      className={`mt-1.5 min-h-[44px] w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none ${
                        errors.customer
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-slate-200 focus:border-[#1256a5]'
                      }`}
                    />
                    {errors.customer && (
                      <p role="alert" className="urdu-ui mt-1 text-xs text-red-600">
                        {errors.customer}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="customer-phone"
                      className="urdu-ui block text-sm font-semibold text-slate-800"
                    >
                      موبائل نمبر <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="customer-phone"
                      type="tel"
                      inputMode="tel"
                      required
                      dir="ltr"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
                      }}
                      placeholder="03001234567"
                      className={`latin mt-1.5 min-h-[44px] w-full rounded-lg border bg-white px-3.5 py-2 text-left text-sm text-slate-900 focus:outline-none ${
                        errors.phone
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-slate-200 focus:border-[#1256a5]'
                      }`}
                    />
                    {errors.phone && (
                      <p role="alert" className="urdu-ui mt-1 text-xs text-red-600">
                        {errors.phone}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="order-service"
                      className="urdu-ui block text-sm font-semibold text-slate-800"
                    >
                      سروس منتخب کریں
                    </label>
                    <select
                      id="order-service"
                      value={selectedService.id}
                      onChange={(e) => onSelectServiceById(e.target.value)}
                      className="urdu-ui mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1256a5] focus:outline-none"
                    >
                      {SHOP_SERVICES.map((service) => (
                        <option key={service.id} value={service.id}>
                          {service.title} —{' '}
                          {typeof service.rate === 'number'
                            ? `${service.rate} روپے (${service.unitLabel})`
                            : service.unitLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:col-span-2 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="print-style"
                        className="urdu-ui block text-sm font-semibold text-slate-800"
                      >
                        پرنٹ یا سروس کا انداز
                      </label>
                      <select
                        id="print-style"
                        value={printSide}
                        onChange={(e) => setPrintSide(e.target.value)}
                        className="urdu-ui mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1256a5] focus:outline-none"
                      >
                        {PRINT_STYLE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="order-copies"
                        className="urdu-ui block text-sm font-semibold text-slate-800"
                      >
                        تعداد / صفحات
                      </label>
                      <input
                        id="order-copies"
                        type="number"
                        min={1}
                        max={10000}
                        value={copies}
                        onChange={(e) => setCopies(Math.max(1, Number(e.target.value) || 1))}
                        className="latin mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#1256a5] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="order-rate"
                        className="urdu-ui block text-sm font-semibold text-slate-800"
                      >
                        ریٹ (اختیاری خود درج کریں)
                      </label>
                      <input
                        id="order-rate"
                        type="number"
                        min={0}
                        max={500000}
                        dir="ltr"
                        value={rateInput}
                        onChange={(e) => {
                          setRateInput(e.target.value);
                          if (errors.rate) setErrors((p) => ({ ...p, rate: undefined }));
                        }}
                        placeholder={
                          typeof selectedService.rate === 'number'
                            ? String(selectedService.rate)
                            : 'مثلاً 100'
                        }
                        className={`latin mt-1.5 min-h-[44px] w-full rounded-lg border bg-white px-3.5 py-2 text-left text-sm text-slate-900 focus:outline-none ${
                          errors.rate
                            ? 'border-red-500 focus:border-red-600'
                            : 'border-slate-200 focus:border-[#1256a5]'
                        }`}
                      />
                      {errors.rate && (
                        <p role="alert" className="urdu-ui mt-1 text-xs text-red-600">
                          {errors.rate}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="order-file"
                      className="urdu-ui block text-sm font-semibold text-slate-800"
                    >
                      فائلیں یا تصاویر اپلوڈ کریں (اختیاری — زیادہ سے زیادہ 10 فائلیں)
                    </label>
                    <div className="mt-1.5 flex flex-col gap-3 rounded-lg border border-dashed border-slate-300 bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label
                          htmlFor="order-file"
                          className="urdu-ui inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-[#092c55] transition-colors hover:border-[#1256a5]"
                        >
                          <Paperclip className="h-4 w-4 text-[#1256a5]" aria-hidden="true" />
                          <span>فائلیں منتخب کریں</span>
                        </label>
                        <span className="urdu-ui text-xs text-slate-500">
                          JPG, PNG, PDF, DOC · فی فائل زیادہ سے زیادہ <span className="latin">5 MB</span>
                        </span>
                      </div>
                      <input
                        id="order-file"
                        type="file"
                        multiple
                        accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
                        onChange={handleFilesChange}
                        className="sr-only"
                      />

                      {selectedFiles.length > 0 && (
                        <div className="space-y-2 border-t border-slate-200 pt-3">
                          <div className="urdu-ui text-xs font-semibold text-slate-600">
                            منتخب فائلیں (<span className="latin">{selectedFiles.length}/{MAX_FILES}</span>)
                          </div>
                          {selectedFiles.map((entry) => (
                            <div
                              key={entry.key}
                              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                {entry.previewUrl ? (
                                  <img
                                    src={entry.previewUrl}
                                    alt={entry.file.name}
                                    className="h-9 w-9 shrink-0 rounded-md border border-slate-200 object-cover"
                                  />
                                ) : (
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white text-[#1256a5]">
                                    <FileText className="h-4 w-4" aria-hidden="true" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="latin truncate text-xs font-semibold text-slate-800">
                                    {entry.file.name}
                                  </p>
                                  <p className="latin text-[11px] text-slate-500">
                                    {formatFileSize(entry.file.size)}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRemoveFile(entry.key)}
                                aria-label="فائل ہٹائیں"
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    {errors.file && (
                      <p role="alert" className="urdu-ui mt-1 text-xs text-red-600">
                        {errors.file}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="order-details"
                      className="urdu-ui block text-sm font-semibold text-slate-800"
                    >
                      اضافی ہدایات
                    </label>
                    <textarea
                      id="order-details"
                      rows={3}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="مثلاً پیپر سائز (A4 / Legal)، رنگین یا بلیک اینڈ وائٹ، یا تصویر کے پس منظر کا رنگ..."
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1256a5] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3">
                  <span className="urdu-ui text-sm font-semibold text-[#092c55]">
                    اندازاً کل قیمت:
                  </span>
                  <span className="urdu-ui text-lg font-extrabold text-[#1256a5]">
                    {estimatedTotal !== null ? (
                      <>
                        <span className="latin">
                          {estimatedTotal.toLocaleString('en-PK')}
                        </span>{' '}
                        روپے
                      </>
                    ) : (
                      'فیس کے مطابق'
                    )}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="urdu-ui mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#1256a5] px-6 py-3 text-sm font-bold text-white transition-colors duration-150 hover:bg-[#092c55] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1256a5]"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>آرڈر محفوظ کیا جا رہا ہے...</span>
                    </>
                  ) : (
                    <span>آرڈر جمع کروائیں</span>
                  )}
                </button>
              </form>
            )}
          </div>

          <aside className="rounded-2xl border border-slate-200 bg-slate-50/40 p-6 sm:p-8 lg:col-span-5">
            <h3 className="text-lg font-bold text-[#092c55]">آرڈر کا خلاصہ</h3>
            <p className="mt-1 text-sm leading-[1.9] text-slate-600">
              آپ کی منتخب کردہ سروس اور متوقع قیمت کا فوری جائزہ۔
            </p>

            <div className="mt-5 rounded-xl bg-[#092c55] p-6 text-white">
              <div className="urdu-ui text-xs text-blue-200">منتخب سروس</div>
              <div className="mt-2 text-xl font-bold text-white">
                {selectedService.title}
              </div>
              <p className="urdu-ui mt-2 text-xs text-blue-100">
                {selectedService.description}
              </p>
            </div>

            <dl className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="urdu-ui text-slate-500">فی یونٹ ریٹ</dt>
                <dd className="urdu-ui font-semibold text-[#092c55]">
                  {typeof effectiveRate === 'number' ? (
                    <>
                      <span className="latin">{effectiveRate}</span> روپے
                      {parsedCustomRate !== null ? ' (درج کردہ)' : ` · ${selectedService.unitLabel}`}
                    </>
                  ) : (
                    formatServiceRate(selectedService.rate, selectedService.unitLabel)
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="urdu-ui text-slate-500">تعداد / صفحات</dt>
                <dd className="latin font-semibold text-slate-900">{copies}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="urdu-ui text-slate-500">منسلک فائلیں</dt>
                <dd className="latin font-semibold text-slate-900">
                  {selectedFiles.length}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-3">
                <dt className="urdu-ui font-semibold text-[#092c55]">اندازاً کل قیمت</dt>
                <dd className="urdu-ui text-base font-extrabold text-[#1256a5]">
                  {estimatedTotal !== null ? formatPkr(estimatedTotal) : 'فیس کے مطابق'}
                </dd>
              </div>
            </dl>

            <div className="mt-6 border-t border-slate-200 pt-5">
              <p className="urdu-ui text-xs leading-[1.95] text-slate-600">
                آرڈر جمع کرانے کے بعد آپ دکان کے واٹس ایپ پر اطلاع دے سکتے ہیں یا
                ٹریکنگ نمبر کے ذریعے اپنے آرڈر کی صورتحال دیکھ سکتے ہیں۔
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
