import { useState } from 'react';
import { ContactFooter } from './components/ContactFooter';
import { Hero } from './components/Hero';
import { Navbar } from './components/Navbar';
import { OrderSection } from './components/OrderSection';
import { PortalSection } from './components/PortalSection';
import { RatesSection } from './components/RatesSection';
import { ServicesSection } from './components/ServicesSection';
import { SHOP_SERVICES, type ShopService } from './data/services';
import type { ClientOrder, CustomerProfile } from './types/orders';

export default function App() {
  const [selectedService, setSelectedService] = useState<ShopService>(SHOP_SERVICES[0]);
  const [lastCreatedOrder, setLastCreatedOrder] = useState<ClientOrder | null>(null);
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);

  const handleSelectServiceById = (serviceId: string) => {
    const match = SHOP_SERVICES.find((s) => s.id === serviceId);
    if (match) {
      setSelectedService(match);
    }
  };

  const handleCustomerAuthChange = (
    token: string | null,
    profile: CustomerProfile | null
  ) => {
    setCustomerToken(token);
    setCustomerProfile(profile);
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
        <RatesSection
          selectedServiceId={selectedService.id}
          onSelectService={setSelectedService}
        />
        <OrderSection
          selectedService={selectedService}
          customerToken={customerToken}
          onSelectServiceById={handleSelectServiceById}
          onOrderCreated={setLastCreatedOrder}
        />
        <PortalSection
          lastCreatedOrder={lastCreatedOrder}
          customerToken={customerToken}
          customerProfile={customerProfile}
          onCustomerAuthChange={handleCustomerAuthChange}
        />
      </main>
      <ContactFooter />
    </div>
  );
}
