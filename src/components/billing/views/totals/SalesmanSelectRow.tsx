import React, { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { staffApi, type StaffListItem } from '../../../../data/staff';
import { isDesktopRuntime } from '../../../../data/client';
import { useAuthStore } from '../../../../store/authStore';
import { useCartStore } from '../../../../store/cartStore';

/**
 * Compact salesman selector displayed in the billing totals panel.
 * Separate from the logged-in billing staff (`Staff:`): populates `sales_staff_id`
 * on saved invoices and `Salesman: Name; Phone` on printed dot-matrix bills.
 */
export const SalesmanSelectRow: React.FC = () => {
  const tenantId = useAuthStore((s) => s.tenantId);
  const salesStaffId = useCartStore((s) => s.salesStaffId);
  const setSalesStaff = useCartStore((s) => s.setSalesStaff);
  const [staffList, setStaffList] = useState<StaffListItem[]>([]);

  useEffect(() => {
    if (!isDesktopRuntime()) return;
    let active = true;
    staffApi
      .getStaff({ tenant_id: tenantId || 'global' })
      .then((rows) => {
        if (!active || !Array.isArray(rows)) return;
        setStaffList(rows.filter((s) => s.status !== 'INACTIVE'));
      })
      .catch(() => {
        /* non-fatal: keep dropdown empty if staff list unavailable */
      });
    return () => {
      active = false;
    };
  }, [tenantId]);

  if (staffList.length === 0) return null;

  return (
    <div className="flex items-center justify-between gap-2 px-1 pt-1.5">
      <label
        htmlFor="billing-salesman-select"
        className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground uppercase tracking-wider shrink-0"
      >
        <UserCheck className="w-3.5 h-3.5" />
        <span>Salesman</span>
      </label>
      <select
        id="billing-salesman-select"
        value={salesStaffId || ''}
        onChange={(e) => {
          const id = e.target.value;
          if (!id) {
            setSalesStaff(null, null, null);
            return;
          }
          const found = staffList.find((s) => s.staff_id === id);
          if (found) {
            setSalesStaff(found.staff_id, found.name, found.phone || null);
          }
        }}
        className="max-w-[65%] w-full bg-background/80 border border-border/70 rounded-lg px-2 py-1 text-xs font-semibold text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 cursor-pointer"
      >
        <option value="">-- None --</option>
        {staffList.map((s) => (
          <option key={s.staff_id} value={s.staff_id}>
            {s.name}{s.phone ? ` (${s.phone})` : ''}
          </option>
        ))}
      </select>
    </div>
  );
};
