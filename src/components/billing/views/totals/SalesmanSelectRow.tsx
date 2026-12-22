import React, { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { staffApi, type StaffListItem } from '../../../../data/staff';
import { isDesktopRuntime } from '../../../../data/client';
import { useAuthStore } from '../../../../store/authStore';
import { useCartStore } from '../../../../store/cartStore';

/**
 * Compact salesman selector displayed inline with the customer details fields.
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
    <div className="relative shrink-0 w-44 sm:w-52">
      <label htmlFor="billing-salesman-select" className="sr-only">Salesman</label>
      <UserCheck aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600 dark:text-slate-400 pointer-events-none" />
      <select
        id="billing-salesman-select"
        name="salesman"
        title="Select Salesman (separate from billing Staff)"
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
        className="w-full min-h-[38px] h-[38px] pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary transition-all duration-300 cursor-pointer"
      >
        <option value="">Salesman: None</option>
        {staffList.map((s) => (
          <option key={s.staff_id} value={s.staff_id}>
            {s.name}{s.phone ? ` (${s.phone})` : ''}
          </option>
        ))}
      </select>
    </div>
  );
};
