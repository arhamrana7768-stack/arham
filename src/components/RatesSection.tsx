import { SHOP_SERVICES, formatServiceRate, type ShopService } from '../data/services';

interface RatesSectionProps {
  selectedServiceId: string;
  onSelectService: (service: ShopService) => void;
}

export function RatesSection({
  selectedServiceId,
  onSelectService,
}: RatesSectionProps) {
  const handleSelect = (service: ShopService) => {
    onSelectService(service);
    const orderEl = document.getElementById('order');
    if (orderEl) {
      orderEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      id="rates"
      className="border-t border-slate-200 bg-slate-50 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="urdu-ui text-xs font-semibold text-[#1256a5]">
            شفاف نرخ · تمام <span className="latin">17</span> خدمات
          </p>
          <h2 className="mt-2 text-2xl font-bold text-[#092c55] sm:text-3xl">
            سروسز کی ریٹ لسٹ
          </h2>
          <p className="mt-2 text-sm leading-[2] text-slate-600 sm:text-base">
            فوٹو کاپی، پرنٹنگ، تصاویر، کمپوزنگ اور آن لائن خدمات کے معیاری نرخ۔
          </p>
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100/80 text-xs font-bold text-[#092c55] sm:text-sm">
                  <th className="latin w-14 px-4 py-3.5 text-center">#</th>
                  <th className="urdu-ui px-4 py-3.5">سروس</th>
                  <th className="urdu-ui px-4 py-3.5">قسم</th>
                  <th className="urdu-ui px-4 py-3.5">قیمت / نرخ</th>
                  <th className="urdu-ui px-4 py-3.5 text-left">انتخاب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {SHOP_SERVICES.map((service) => {
                  const isSelected = service.id === selectedServiceId;
                  return (
                    <tr
                      key={service.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="latin px-4 py-3 text-center text-xs font-semibold text-slate-400">
                        {service.index}
                      </td>
                      <td className="px-4 py-3 font-bold text-[#092c55]">
                        {service.title}
                      </td>
                      <td className="urdu-ui px-4 py-3 text-xs text-slate-500">
                        {service.categoryLabel}
                      </td>
                      <td className="urdu-ui px-4 py-3 font-semibold text-[#1256a5]">
                        {typeof service.rate === 'number' ? (
                          <span className="latin">{service.rate}</span>
                        ) : null}
                        {typeof service.rate === 'number'
                          ? ` روپے · ${service.unitLabel}`
                          : formatServiceRate(service.rate, service.unitLabel)}
                      </td>
                      <td className="px-4 py-3 text-left">
                        <button
                          type="button"
                          onClick={() => handleSelect(service)}
                          className={`urdu-ui min-h-[34px] whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                            isSelected
                              ? 'bg-[#092c55] text-white'
                              : 'bg-slate-100 text-[#092c55] hover:bg-[#1256a5] hover:text-white'
                          }`}
                        >
                          {isSelected ? 'منتخب شدہ' : 'آرڈر کریں'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <p className="urdu-ui text-xs text-slate-600">
              جن خدمات کے نرخ فی کام یا کیٹیگری کے مطابق ہیں، ان کی حتمی قیمت دکان سے
              معلوم کریں۔
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
