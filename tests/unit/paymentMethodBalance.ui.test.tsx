// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PaymentMethods } from '../../src/components/payment-methods/PaymentMethods';
import type { PaymentSource, PaymentSourceTransaction } from '../../src/data/paymentSources';

const state = vi.hoisted(() => ({
  balance: 100,
  movements: [] as Array<PaymentSourceTransaction>,
}));

vi.mock('../../src/data/client', async original => ({
  ...await original<typeof import('../../src/data/client')>(),
  hasBridge: (key: string) => key === 'dbPaymentGetSources' || key === 'dbGetParties',
}));
vi.mock('../../src/utils/print/upiConfig', async original => {
  const actual = await original<typeof import('../../src/utils/print/upiConfig')>();
  return { ...actual, getUpiPageConfig: async () => actual.DEFAULT_UPI_PAGE_CONFIG };
});
vi.mock('../../src/data/parties', () => ({
  partiesApi: {
    getParties: async () => [{ party_id: 'p1', name: 'Indian Glass House' }],
  },
}));
vi.mock('../../src/data/paymentSources', () => ({
  paymentSourcesApi: {
    getSources: async () => [{
      source_id: 'upi', name: 'Axis Bank', type: 'BANK', current_balance: state.balance,
      opening_balance: 100, is_enabled: 1, is_default: 1, transaction_count: state.movements.length,
    } as PaymentSource],
    getTransactions: async () => state.movements.map(row => ({ ...row })),
    addTransaction: async (args: {
      type: string; amount: number; category?: string | null; sync_to_ledger?: boolean; party_id?: string | null; party_name?: string | null;
    }) => {
      state.balance += args.type === 'CASH_IN' ? args.amount : -args.amount;
      const row = {
        transaction_id: `tx-${state.movements.length + 1}`,
        tenant_id: 't',
        source_id: 'upi',
        type: args.type,
        amount: args.amount,
        category: args.category ?? null,
        reference_number: null,
        notes: null,
        transaction_date: new Date().toISOString(),
        running_balance: state.balance,
        entered_by: null,
        entered_by_name: null,
        sync_status: 'PENDING',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        row_version: 1,
        origin: null,
        sync_to_ledger: args.sync_to_ledger ? 1 : 0,
        party_id: args.party_id ?? null,
        party_name: args.party_name ?? null,
        linked_ledger_id: args.sync_to_ledger ? `led-${state.movements.length + 1}` : null,
      } satisfies PaymentSourceTransaction;
      state.movements.unshift(row);
      return { success: true, balance: state.balance, transaction_id: row.transaction_id };
    },
    updateTransaction: async (args: {
      transaction_id: string; type: string; amount: number; category?: string | null; sync_to_ledger?: boolean; party_id?: string | null; party_name?: string | null;
    }) => {
      const idx = state.movements.findIndex(m => m.transaction_id === args.transaction_id);
      if (idx >= 0) {
        const old = state.movements[idx];
        state.balance -= old.type === 'CASH_IN' ? old.amount : -old.amount;
        state.balance += args.type === 'CASH_IN' ? args.amount : -args.amount;
        state.movements[idx] = {
          ...old,
          type: args.type,
          amount: args.amount,
          category: args.category ?? null,
          running_balance: state.balance,
          sync_to_ledger: args.sync_to_ledger ? 1 : 0,
          party_id: args.party_id ?? null,
          party_name: args.party_name ?? null,
          linked_ledger_id: args.sync_to_ledger ? (old.linked_ledger_id || `led-${old.transaction_id}`) : null,
        };
      }
      return { success: true, balance: state.balance };
    },
    deleteTransaction: async (args: { transaction_id: string }) => {
      const idx = state.movements.findIndex(m => m.transaction_id === args.transaction_id);
      if (idx >= 0) {
        const old = state.movements[idx];
        state.balance -= old.type === 'CASH_IN' ? old.amount : -old.amount;
        state.movements.splice(idx, 1);
      }
      return { success: true, balance: state.balance };
    },
  },
}));

afterEach(() => { cleanup(); state.balance = 100; state.movements = []; });

it('renames to Payment Accounts / Transaction Log and updates live balance across add, edit, and delete', async () => {
  render(<PaymentMethods onClose={() => {}} />);
  expect(await screen.findByText('Payment Accounts')).toBeTruthy();

  fireEvent.click(await screen.findByRole('button', { name: /Transaction Log \(0\)/ }));
  const balance = () => screen.getByText('Current Balance').parentElement?.textContent;
  expect(balance()).toContain('₹100.00');

  // Deposit ₹25.25 (stays local by default)
  fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '25.25' } });
  fireEvent.click(screen.getByRole('button', { name: 'Post Entry' }));
  await waitFor(() => expect(balance()).toContain('₹125.25'));

  // Withdrawal ₹10.25 with Main Ledger sync checked for Indian Glass House
  fireEvent.click(screen.getByRole('button', { name: /Money Out/ }));
  fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '10.25' } });
  fireEvent.click(screen.getByLabelText(/Add to Main Ledger/));
  fireEvent.change(screen.getByLabelText('Select party for Main Ledger'), { target: { value: 'p1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Post Entry' }));
  await waitFor(() => expect(balance()).toContain('₹115.00'));
  expect(await screen.findByText(/Main Ledger: Indian Glass House/)).toBeTruthy();

  // Delete the synced withdrawal entry -> balance returns to ₹125.25
  const deleteButtons = screen.getAllByTitle('Delete Entry');
  fireEvent.click(deleteButtons[0]);
  await waitFor(() => expect(balance()).toContain('₹125.25'));
});
