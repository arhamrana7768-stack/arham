import { useState } from 'react';
import { ArrowLeft, Camera, MessageCircle, Printer } from 'lucide-react';
import { SHOP_ADDRESS, SHOP_PHONES, SHOP_WHATSAPP_NUMBER } from '../data/services';

export function Hero() {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [studioImgFailed, setStudioImgFailed] = useState(false);

  return (
    <section id="home" className="border-b border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Primary Value Proposition */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <div className="urdu-ui flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[#1256a5] sm:text-sm">
              <span>{SHOP_ADDRESS}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <a
                href={`tel:${SHOP_PHONES[0]}`}
                className="latin hover:underline focus-visible:outline-2 focus-visible:outline-[#1256a5]"
              >
                {SHOP_PHONES[0]}
              </a>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <a
                href={`tel:${SHOP_PHONES[1]}`}
                className="latin hover:underline focus-visible:outline-2 focus-visible:outline-[#1256a5]"
              >
                {SHOP_PHONES[1]}
              </a>
            </div>

            <h1 className="mt-5 text-[clamp(2.1rem,3.6vw,3.35rem)] font-bold leading-[1.72] text-[#092c55]">
              فوٹو کاپی، پرنٹنگ اور آن لائن سہولیات ایک ہی جگہ
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-[2.1] text-slate-600 sm:text-lg">
              رانا راحیل فوٹو سٹیٹ اینڈ فوٹو سٹوڈیو ہرنولی میں خوش آمدید — آپ کے تمام
              فوٹو سٹیٹ، پرنٹنگ، دستاویزات اور آن لائن کام کے لیے قابلِ اعتماد مرکز۔
              معیاری کام، مناسب نرخ اور بہترین سہولت۔
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="#order"
                className="urdu-ui inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#1256a5] px-6 py-2.5 text-sm font-bold text-white transition-colors duration-150 hover:bg-[#092c55] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1256a5]"
              >
                <span>آرڈر جمع کروائیں</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </a>

              <a
                href="#rates"
                className="urdu-ui inline-flex min-h-[46px] items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#092c55] transition-colors duration-150 hover:border-[#1256a5] hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1256a5]"
              >
                ریٹ لسٹ دیکھیں
              </a>

              <a
                href={`https://wa.me/${SHOP_WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="urdu-ui inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:border-emerald-700 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                <MessageCircle className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>واٹس ایپ رابطہ</span>
              </a>
            </div>
          </div>

          {/* Visual Focal Anchor */}
          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-[#092c55] lg:min-h-[420px]">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_print_studio_1795860053368.jpg"
                  alt="رانا راحیل فوٹو سٹیٹ اینڈ پرنٹنگ سٹوڈیو ہرنولی"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-gradient-to-br from-[#0e4f94] to-[#092c55] p-8 text-center text-white">
                  <Printer className="mb-4 h-16 w-16 text-amber-300" aria-hidden="true" />
                  <p className="text-xl font-bold">رانا راحیل فوٹو سٹیٹ اینڈ پرنٹنگ سینٹر</p>
                  <p className="mt-2 text-sm text-blue-100">فوٹو کاپی · کلر پرنٹنگ · اسکیننگ · کمپوزنگ</p>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061d38]/95 via-[#061d38]/65 to-transparent p-6 pt-16 text-white">
                <p className="urdu-ui text-base font-bold sm:text-lg">
                  جدید لیزر پرنٹنگ اور دفتری سہولیات مرکز
                </p>
                <div className="urdu-ui mt-1 flex flex-wrap items-center gap-x-2.5 text-xs text-slate-200 sm:text-sm">
                  <span>کلر و بلیک اینڈ وائٹ پرنٹ</span>
                  <span aria-hidden="true">·</span>
                  <span>فوری پاسپورٹ تصاویر</span>
                  <span aria-hidden="true">·</span>
                  <span>نادرا ای سہولت</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Proof & Studio Strip Below Split */}
        <div className="mt-10 grid grid-cols-1 items-stretch gap-6 border-t border-slate-200 pt-10 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="latin text-xs font-bold tracking-wide text-[#1256a5]">01</div>
              <h2 className="mt-2 text-base font-bold text-[#092c55]">معیاری پرنٹنگ</h2>
              <p className="mt-1 text-sm leading-[1.9] text-slate-600">
                صاف، واضح کاپی اور ہائی ریزولیوشن کلر پرنٹنگ جدید مشینری کے ساتھ۔
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="latin text-xs font-bold tracking-wide text-[#1256a5]">02</div>
              <h2 className="mt-2 text-base font-bold text-[#092c55]">فوری سروس</h2>
              <p className="mt-1 text-sm leading-[1.9] text-slate-600">
                انتظار کے بغیر تیز رفتار کام — ارجنٹ تصاویر اور فوری فارم سبمشن۔
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="latin text-xs font-bold tracking-wide text-[#1256a5]">03</div>
              <h2 className="mt-2 text-base font-bold text-[#092c55]">مناسب نرخ</h2>
              <p className="mt-1 text-sm leading-[1.9] text-slate-600">
                طلبہ اور شہریوں کے لیے شفاف اور مناسب قیمتیں، آرڈر سے پہلے مکمل تخمینہ۔
              </p>
            </div>
          </div>

          <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white sm:flex-row lg:col-span-5">
            <div className="relative h-44 w-full shrink-0 bg-slate-100 sm:h-auto sm:w-44">
              {!studioImgFailed ? (
                <img
                  src="/src/assets/images/photo_studio_portrait_1795860053400.jpg"
                  alt="پاسپورٹ سائز اور ارجنٹ فوٹو سٹوڈیو"
                  referrerPolicy="no-referrer"
                  onError={() => setStudioImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-slate-100 text-[#092c55]">
                  <Camera className="h-10 w-10" aria-hidden="true" />
                </div>
              )}
            </div>
            <div className="flex flex-col justify-center p-5">
              <div className="urdu-ui text-xs font-semibold text-[#1256a5]">
                فوٹو سٹوڈیو سیکشن
              </div>
              <h3 className="mt-1 text-base font-bold text-[#092c55]">
                پاسپورٹ سائز اور ارجنٹ تصاویر
              </h3>
              <p className="mt-1 text-sm leading-[1.9] text-slate-600">
                شناختی کارڈ، پاسپورٹ، ویزا اور تعلیمی فارمز کے لیے تمام معیاری سائز کی تصاویر فوری تیار کروائیں۔
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
