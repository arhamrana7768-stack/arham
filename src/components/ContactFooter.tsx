import { MapPin, MessageCircle, Phone } from 'lucide-react';
import {
  SHOP_ADDRESS,
  SHOP_PHONES,
  SHOP_WHATSAPP_NUMBER,
} from '../data/services';

export function ContactFooter() {
  const adminWhatsappUrl = `https://wa.me/${SHOP_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    'السلام علیکم، مجھے رانا راحیل فوٹو سٹیٹ کے ایڈمن سے رابطہ کرنا ہے۔'
  )}`;

  return (
    <>
      <section id="contact" className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="urdu-ui text-xs font-semibold text-[#1256a5]">
              براہِ راست رابطہ اور لوکیشن
            </p>
            <h2 className="mt-2 text-2xl font-bold text-[#092c55] sm:text-3xl">
              ہم سے رابطہ کریں
            </h2>
            <p className="mt-2 text-sm leading-[2] text-slate-600 sm:text-base">
              کسی بھی سروس کی معلومات، سرکاری فیس چالان یا ارجنٹ پرنٹنگ کے لیے
              فون یا واٹس ایپ پر رابطہ کریں۔
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-[#1256a5] shadow-xs">
                <Phone className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#092c55]">
                فون نمبر اور ایڈمن
              </h3>
              <div className="mt-2 flex flex-col gap-1.5 text-sm text-slate-600">
                <a
                  href={`tel:${SHOP_PHONES[0]}`}
                  className="latin w-fit font-bold text-[#092c55] hover:text-[#1256a5] hover:underline"
                >
                  {SHOP_PHONES[0]}
                </a>
                <a
                  href={`tel:${SHOP_PHONES[1]}`}
                  className="latin w-fit font-bold text-[#092c55] hover:text-[#1256a5] hover:underline"
                >
                  {SHOP_PHONES[1]}
                </a>
                <span className="urdu-ui text-xs text-slate-500">
                  ایڈمن اور آرڈر ڈیسک
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-emerald-700 shadow-xs">
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#092c55]">
                واٹس ایپ آرڈر ڈیسک
              </h3>
              <p className="mt-2 text-sm leading-[1.9] text-slate-600">
                دستاویزات، تصاویر یا پی ڈی ایف فائلیں براہِ راست واٹس ایپ پر بھیجیں۔
              </p>
              <a
                href={`https://wa.me/${SHOP_WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="urdu-ui mt-4 inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-800"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>پیغام بھیجیں</span>
              </a>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-[#1256a5] shadow-xs">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#092c55]">
                دکان کا پتہ اور اوقات
              </h3>
              <p className="mt-2 text-sm leading-[1.9] text-slate-700">
                {SHOP_ADDRESS}
              </p>
              <p className="urdu-ui mt-1 text-xs text-slate-500">
                روزانہ کھلا: صبح 8:00 تا رات 9:00 بجے
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-[#092c55] py-10 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 text-center sm:flex-row sm:px-6 sm:text-right lg:px-8">
          <div>
            <div className="text-lg font-bold text-white">
              رانا راحیل فوٹو سٹیٹ اینڈ فوٹو سٹوڈیو
            </div>
            <p className="urdu-ui mt-1 text-xs text-blue-200">
              {SHOP_ADDRESS} · آپ کی خدمت، ہماری ترجیح
            </p>
          </div>

          <div className="flex flex-col items-center gap-2 sm:items-end">
            <a
              href={adminWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="urdu-ui text-xs font-medium text-blue-200 underline underline-offset-4 transition-colors hover:text-white"
            >
              ایڈمن سے رابطہ
            </a>
            <p className="urdu-ui text-xs text-blue-300">
              <span className="latin">© 2026</span> — جملہ حقوق محفوظ ہیں
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
