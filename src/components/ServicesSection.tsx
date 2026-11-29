import { useMemo, useState } from 'react';
import {
  Briefcase,
  Camera,
  Car,
  FileBadge,
  FileText,
  Globe,
  IdCard,
  Keyboard,
  Landmark,
  Palette,
  Printer,
  Scan,
  Search,
  Shield,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  SERVICE_CATEGORIES,
  SHOP_SERVICES,
  formatServiceRate,
  type ServiceCategory,
  type ServiceIconKey,
  type ShopService,
} from '../data/services';

interface ServicesSectionProps {
  selectedServiceId: string;
  onSelectService: (service: ShopService) => void;
}

function ServiceIcon({ iconKey }: { iconKey: ServiceIconKey }) {
  const iconClass = 'h-5 w-5 text-[#1256a5]';
  switch (iconKey) {
    case 'printer':
      return <Printer className={iconClass} aria-hidden="true" />;
    case 'palette':
      return <Palette className={iconClass} aria-hidden="true" />;
    case 'file-text':
      return <FileText className={iconClass} aria-hidden="true" />;
    case 'camera':
      return <Camera className={iconClass} aria-hidden="true" />;
    case 'zap':
      return <Zap className={iconClass} aria-hidden="true" />;
    case 'scan':
      return <Scan className={iconClass} aria-hidden="true" />;
    case 'shield':
      return <Shield className={iconClass} aria-hidden="true" />;
    case 'keyboard':
      return <Keyboard className={iconClass} aria-hidden="true" />;
    case 'file-badge':
      return <FileBadge className={iconClass} aria-hidden="true" />;
    case 'globe':
      return <Globe className={iconClass} aria-hidden="true" />;
    case 'briefcase':
      return <Briefcase className={iconClass} aria-hidden="true" />;
    case 'landmark':
      return <Landmark className={iconClass} aria-hidden="true" />;
    case 'car':
      return <Car className={iconClass} aria-hidden="true" />;
    case 'id-card':
      return <IdCard className={iconClass} aria-hidden="true" />;
    case 'wallet':
      return <Wallet className={iconClass} aria-hidden="true" />;
  }
}

export function ServicesSection({
  selectedServiceId,
  onSelectService,
}: ServicesSectionProps) {
  const [activeCategory, setActiveCategory] = useState<ServiceCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SHOP_SERVICES.filter((service) => {
      const matchesCat = activeCategory === 'all' || service.category === activeCategory;
      const matchesQuery =
        !q ||
        service.title.toLowerCase().includes(q) ||
        service.description.toLowerCase().includes(q) ||
        service.categoryLabel.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [activeCategory, searchQuery]);

  const handleChoose = (service: ShopService) => {
    onSelectService(service);
    const orderEl = document.getElementById('order');
    if (orderEl) {
      orderEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section id="services" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 border-b border-slate-200 pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="urdu-ui text-xs font-semibold text-[#1256a5]">
              مکمل فہرستِ خدمات · <span className="latin">17</span> سروسز
            </p>
            <h2 className="mt-2 text-2xl font-bold text-[#092c55] sm:text-3xl">
              ہماری سہولیات
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-[2] text-slate-600 sm:text-base">
              آپ کی روزمرہ تعلیمی، دفتری اور آن لائن ضروریات کے لیے تمام خدمات۔
              کسی بھی سروس پر کلک کر کے براہِ راست آرڈر فارم میں منتخب کریں۔
            </p>
          </div>

          <div className="w-full lg:w-72">
            <label htmlFor="service-search" className="sr-only">
              سروس تلاش کریں
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="service-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="سروس تلاش کریں (مثلاً نادرا، سی وی)..."
                className="urdu-ui min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-10 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1256a5] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="سہولیات کی درجہ بندی"
          className="mt-6 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1.5"
        >
          {SERVICE_CATEGORIES.map((category) => {
            const isActive = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(category.id)}
                className={`urdu-ui min-h-[40px] whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#1256a5] sm:text-sm ${
                  isActive
                    ? 'bg-white text-[#092c55] shadow-sm'
                    : 'text-slate-600 hover:text-[#092c55]'
                }`}
              >
                {category.label}
              </button>
            );
          })}
        </div>

        {/* Services Grid */}
        {filteredServices.length === 0 ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-10 text-center">
            <p className="text-base font-semibold text-[#092c55]">
              اس تلاش کے مطابق کوئی سروس نہیں ملی۔
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('all');
                setSearchQuery('');
              }}
              className="urdu-ui mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-[#092c55] hover:border-[#1256a5]"
            >
              تمام سہولیات دکھائیں
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredServices.map((service) => {
              const isSelected = service.id === selectedServiceId;
              return (
                <article
                  key={service.id}
                  className={`flex flex-col justify-between rounded-xl border p-5 transition-all duration-150 ${
                    isSelected
                      ? 'border-[#1256a5] bg-blue-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100">
                        <ServiceIcon iconKey={service.icon} />
                      </div>
                      <span className="latin text-xs font-semibold text-slate-400">
                        {service.index}
                      </span>
                    </div>

                    <h3 className="mt-4 text-base font-bold leading-[1.7] text-[#092c55]">
                      {service.title}
                    </h3>
                    <p className="mt-1 text-sm leading-[1.9] text-slate-600">
                      {service.description}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-3.5">
                    <div className="urdu-ui text-xs font-bold text-[#1256a5]">
                      {typeof service.rate === 'number' ? (
                        <>
                          <span className="latin">{service.rate}</span> روپے ·{' '}
                          {service.unitLabel}
                        </>
                      ) : (
                        formatServiceRate(service.rate, service.unitLabel)
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="urdu-ui text-xs text-slate-500">
                        {service.categoryLabel}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleChoose(service)}
                        className={`urdu-ui min-h-[38px] whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#1256a5] ${
                          isSelected
                            ? 'bg-[#092c55] text-white'
                            : 'bg-slate-100 text-[#092c55] hover:bg-[#1256a5] hover:text-white'
                        }`}
                      >
                        {isSelected ? 'منتخب شدہ' : 'آرڈر کریں'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
