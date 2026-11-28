export type OrderStatus = 'pending' | 'printing' | 'ready' | 'completed' | 'cancelled';

export interface ClientOrder {
  id: string;
  customer: string;
  phone: string;
  serviceId: string;
  serviceTitle: string;
  printSide: string;
  copies: number;
  details: string;
  adminNote: string;
  status: OrderStatus;
  originalFileName: string | null;
  hasAttachment: boolean;
  fileSizeBytes: number | null;
  createdAt: string;
  updatedAt: string;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'زیرِ التواء',
    badgeClass: 'text-amber-800 bg-amber-50 border-amber-200',
  },
  printing: {
    label: 'پرنٹنگ جاری',
    badgeClass: 'text-blue-800 bg-blue-50 border-blue-200',
  },
  ready: {
    label: 'تیار ہے',
    badgeClass: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  completed: {
    label: 'مکمل',
    badgeClass: 'text-slate-700 bg-slate-100 border-slate-200',
  },
  cancelled: {
    label: 'منسوخ',
    badgeClass: 'text-red-800 bg-red-50 border-red-200',
  },
};

export function formatUrduDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-PK', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
