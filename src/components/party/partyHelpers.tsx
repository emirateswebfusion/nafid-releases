import React from 'react';
import { Wallet, Building2, Smartphone, CreditCard, Receipt, MoreHorizontal, ArrowLeftRight } from 'lucide-react';

export const PaymentMethodIcon = ({ method }: { method: string }) => {
  const map: Record<string, React.JSX.Element> = {
    CASH: <Wallet className="w-3.5 h-3.5" />,
    BANK_TRANSFER: <Building2 className="w-3.5 h-3.5" />,
    UPI: <Smartphone className="w-3.5 h-3.5" />,
    CARD: <CreditCard className="w-3.5 h-3.5" />,
    CHEQUE: <Receipt className="w-3.5 h-3.5" />,
    PURCHASE: <Receipt className="w-3.5 h-3.5" />,
    JOURNAL: <ArrowLeftRight className="w-3.5 h-3.5" />,
    OTHER: <MoreHorizontal className="w-3.5 h-3.5" />,
  };
  return map[method] ?? <MoreHorizontal className="w-3.5 h-3.5" />;
};
