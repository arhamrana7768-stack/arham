export type OrderStatus = 'pending' | 'printing' | 'ready' | 'completed' | 'cancelled';

export interface OrderAttachment {
  id: string;
  originalFileName: string;
  fileSizeBytes: number;
}

export interface ClientOrder {
  id: string;
  customer: string;
  phone: string;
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
  files: OrderAttachment[];
  originalFileName: string | null;
  hasAttachment: boolean;
  fileSizeBytes: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerProfile {
  cnic: string;
  phone: string;
  dob: string;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'موصول ہوگیا',
    badgeClass: 'text-amber-800 bg-amber-50 border-amber-200',
  },
  printing: {
    label: 'کام جاری ہے',
    badgeClass: 'text-blue-800 bg-blue-50 border-blue-200',
  },
  ready: {
    label: 'تیار ہے',
    badgeClass: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  completed: {
    label: 'مکمل ہوگیا',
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

export function formatPkr(amount: number | null | undefined): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return 'فیس کے مطابق';
  }
  return `${amount.toLocaleString('en-PK')} روپے`;
}
