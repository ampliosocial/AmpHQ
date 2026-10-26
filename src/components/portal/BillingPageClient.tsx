'use client';

import React, { useState } from 'react';
import { ClientInvoice, ClientActiveProfile } from '@/types/portal';
import { useDraggableTable } from '@/hooks/useDraggableTable';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCreditCard,
  faDownload,
  faLock,
  faReceipt,
} from '@fortawesome/free-solid-svg-icons';

interface BillingPageClientProps {
  initialInvoices: ClientInvoice[];
  companyName: string;
  clientProfile?: ClientActiveProfile;
}

export default function BillingPageClient({ initialInvoices, companyName, clientProfile }: BillingPageClientProps) {
  const [invoices] = useState<ClientInvoice[]>(initialInvoices);
  const { containerProps } = useDraggableTable();

  const pendingInvoices = invoices.filter((i) => i.status === 'pending');
  const totalOutstanding = pendingInvoices.reduce((acc, curr) => acc + curr.amount, 0);

  const retainerAmount = clientProfile?.package_amount || 'Retainer Package';
  const services = clientProfile?.services || { podcast: 0, long_form: 0, short_form: 0, thumbnails: 0 };
  const servicesText = `${services.podcast} Pod • ${services.long_form} Long-Form • ${services.short_form} Shorts • ${services.thumbnails} Thumbnails`;

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[var(--border-subtle)]">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">
            Billing & Invoices
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Transparent retainer tracking, invoice receipts, payment schedules, and approved quotation agreements for {companyName}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
            <FontAwesomeIcon icon={faLock} className="w-2.5 h-2.5" />
            Stripe Secure Billing
          </span>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
          <span className="text-xs font-semibold text-[var(--text-muted)] block mb-1">
            Current Outstanding Balance
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-[var(--text-primary)]">
              ${totalOutstanding.toLocaleString()}
            </span>
            <span className="text-xs font-semibold text-amber-600">
              {pendingInvoices.length > 0
                ? `Due ${pendingInvoices[0]?.dueDate || 'soon'}`
                : 'No balance due'}
            </span>
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
          <span className="text-xs font-semibold text-[var(--text-muted)] block mb-1">
            Monthly Retainer Terms
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-[var(--text-primary)]">{retainerAmount}</span>
            <span className="text-xs font-semibold text-emerald-600">Active</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-1">{servicesText}</p>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
          <span className="text-xs font-semibold text-[var(--text-muted)] block mb-1">
            Payment Method
          </span>
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <FontAwesomeIcon icon={faCreditCard} className="w-4 h-4 text-[var(--color-primary)]" />
            <span>Automated Invoicing</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-1">Processed monthly via primary client account</p>
        </div>
      </div>

      {/* Invoices List Table */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between">
          <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-2">
            <FontAwesomeIcon icon={faReceipt} className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            Invoice History & Receipts
          </h3>
          <span className="text-xs text-[var(--text-muted)]">{invoices.length} total records</span>
        </div>

        {invoices.length === 0 ? (
          <div className="py-12 text-center text-xs text-[var(--text-muted)]">
            No invoices on file yet. Once invoices are generated, they will be listed here.
          </div>
        ) : (
          <div
            {...containerProps}
            className={`w-full overflow-x-auto ${containerProps.className}`}
          >
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-bold">
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Issue Date</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[var(--bg-subtle)] transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-[var(--text-primary)]">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3.5 px-4">{inv.issueDate}</td>
                    <td className="py-3.5 px-4">{inv.dueDate}</td>
                    <td className="py-3.5 px-4 font-bold text-[var(--text-primary)]">
                      ${inv.amount.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          inv.status === 'paid'
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : 'bg-amber-500/10 text-amber-600'
                        }`}
                      >
                        {inv.status === 'paid' ? 'Paid in Full' : 'Pending Payment'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => alert(`Downloading PDF invoice: ${inv.invoiceNumber}`)}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--color-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                        title="Download Receipt PDF"
                      >
                        <FontAwesomeIcon icon={faDownload} className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
