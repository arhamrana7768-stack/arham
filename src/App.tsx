import { useState } from 'react';
import { ContactFooter } from './components/ContactFooter';
import { Hero } from './components/Hero';
import { Navbar } from './components/Navbar';
import { OrderSection } from './components/OrderSection';
import { PortalSection } from './components/PortalSection';
import { ServicesSection } from './components/ServicesSection';
import { SHOP_SERVICES, type ShopService } from './data/services';
import type { ClientOrder } from './types/orders';

export default function App() {
  const [selectedService, setSelectedService] = useState<ShopService>(SHOP_SERVICES[0]);
  const [lastCreatedOrder, setLastCreatedOrder] = useState<ClientOrder | null>(null);

  const handleSelectServiceById = (serviceId: string) => {
    const match = SHOP_SERVICES.find((s) => s.id === serviceId);
    if (match) {
      setSelectedService(match);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main>
        <Hero />
        <ServicesSection
          selectedServiceId={selectedService.id}
          onSelectService={setSelectedService}
        />
        <OrderSection
          selectedService={selectedService}
          onSelectServiceById={handleSelectServiceById}
          onOrderCreated={setLastCreatedOrder}
        />
        <PortalSection lastCreatedOrder={lastCreatedOrder} />
      </main>
      <ContactFooter />
    </div>
  );
}
