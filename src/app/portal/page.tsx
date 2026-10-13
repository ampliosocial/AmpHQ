import React from 'react';
import Link from 'next/link';
import { getClientPortalDataAction } from '@/actions/portal';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCalendarCheck,
  faCreditCard,
  faCheckCircle,
  faExclamationCircle,
  faArrowRight,
  faVideo,
  faImage,
  faMicrophone,
  faBolt,
} from '@fortawesome/free-solid-svg-icons';

export const dynamic = 'force-dynamic';

export default async function ClientPortalOverviewPage() {
  const data = await getClientPortalDataAction();

  const packageAmount = data.clientProfile.package_amount;
  const status = data.clientProfile.deliverablesStatus || {
    podcast: { total: 0, completed: 0, inReview: 0, remaining: 0 },
    long_form: { total: 0, completed: 0, inReview: 0, remaining: 0 },
    short_form: { total: 0, completed: 0, inReview: 0, remaining: 0 },
    thumbnails: { total: 0, completed: 0, inReview: 0, remaining: 0 },
    totalContracted: 0,
    totalCompleted: 0,
    totalInReview: 0,
    totalRemaining: 0,
    completionRate: 0,
  };

  const pod = status.podcast;
  const lf = status.long_form;
  const sf = status.short_form;
  const th = status.thumbnails;

  // 2. Billing Status for the current month
  const currentInvoice = data.invoices[0];
  const isPaid = currentInvoice ? currentInvoice.status === 'paid' : false;
  const now = new Date();
  const billingMonth = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const todayStr = now.toISOString().slice(0, 10);
  
  // Dynamic pending approvals derived directly from pending reviews and actionable events
  const pendingApprovals = data.reviews
    .filter((r) => r.status === 'pending_review')
    .map((r) => {
      const isOverdue = r.submittedDate < todayStr;
      return {
        id: `pending-${r.id}`,
        title: `Review & Sign-Off: ${r.title}`,
        category: r.project,
        due: isOverdue ? `${r.submittedDate} (Overdue)` : 'Due for Review',
        isOverdue,
        time: r.duration || 'Video Cut',
        icon: r.title.toLowerCase().includes('thumbnail') ? faImage : faVideo,
        actionUrl: '/portal/reviews',
        buttonLabel: 'Review Cut',
        badge: isOverdue ? 'Action Needed' : 'Pending',
      };
    });

  // Remaining upcoming content upload items for current month
  const upcomingContentItems = (data.contentCalendar || [])
    .filter((e) => e.publishDate >= todayStr)
    .slice(0, 4);

  return (
    <div className="w-full space-y-6">
      {/* 1. Top Bar: Company, Month & Retainer Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2.5">
          <span className="font-extrabold text-base tracking-tight text-[var(--text-primary)]">
            {data.companyName}
          </span>
          <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
            {billingMonth}
          </span>
        </div>

        {/* Retainer Status: Pending or Paid */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs">
            <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
              isPaid ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'
            }`}>
              <FontAwesomeIcon icon={isPaid ? faCheckCircle : faCreditCard} className="w-3 h-3" />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[var(--text-muted)]">Retainer:</span>
              <span className="font-bold text-[var(--text-primary)]">{packageAmount}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide ${
                isPaid
                  ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/20'
                  : 'bg-amber-500/15 text-amber-600 border border-amber-500/20'
              }`}>
                {isPaid ? 'Paid' : 'Pending Payment'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Total Contracted Projects & Deliverables Progress (Specified in Numbers by Form) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[var(--text-primary)] tracking-tight">
              Contracted Services & Delivery Status
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Total projects specified in exact numbers and how many have been delivered this month.
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
            Total Delivered: <strong className="text-[var(--text-primary)]">{status.totalCompleted}</strong> of <strong className="text-[var(--text-primary)]">{status.totalContracted}</strong> ({status.completionRate}%)
          </span>
        </div>

        {status.totalContracted === 0 ? (
          <div className="p-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center">
            <p className="font-semibold text-sm text-[var(--text-primary)]">No Active Services Contracted</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Your retainer scope has not been configured with specific deliverable quantities yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Podcasts */}
            {pod.total > 0 && (
              <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
                      <FontAwesomeIcon icon={faMicrophone} className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-xs text-[var(--text-primary)]">Podcasts</h3>
                      <span className="text-[10px] text-[var(--text-muted)]">Audio & Multi-Cam</span>
                    </div>
                  </div>
                  <span className="text-lg font-black text-[var(--text-primary)] font-mono">
                    {pod.total}
                  </span>
                </div>

                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Given / Completed</span>
                    <span className="font-bold text-emerald-600 font-mono">{pod.completed}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">In Review</span>
                    <span className="font-bold text-amber-600 font-mono">{pod.inReview}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Remaining</span>
                    <span className="font-bold text-[var(--text-muted)] font-mono">{pod.remaining}</span>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full bg-[var(--bg-subtle)] h-1.5 rounded-full overflow-hidden mt-1">
                    <div
                      className="bg-blue-500 h-full rounded-full"
                      style={{ width: `${pod.total > 0 ? (pod.completed / pod.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Long Form Videos */}
            {lf.total > 0 && (
              <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                      <FontAwesomeIcon icon={faVideo} className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-xs text-[var(--text-primary)]">Long-Form</h3>
                      <span className="text-[10px] text-[var(--text-muted)]">YouTube Master Cuts</span>
                    </div>
                  </div>
                  <span className="text-lg font-black text-[var(--text-primary)] font-mono">
                    {lf.total}
                  </span>
                </div>

                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Given / Completed</span>
                    <span className="font-bold text-emerald-600 font-mono">{lf.completed}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">In Review</span>
                    <span className="font-bold text-amber-600 font-mono">{lf.inReview}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Remaining</span>
                    <span className="font-bold text-[var(--text-muted)] font-mono">{lf.remaining}</span>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full bg-[var(--bg-subtle)] h-1.5 rounded-full overflow-hidden mt-1">
                    <div
                      className="bg-indigo-500 h-full rounded-full"
                      style={{ width: `${lf.total > 0 ? (lf.completed / lf.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Short Form Videos */}
            {sf.total > 0 && (
              <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-pink-500/10 text-pink-500 flex items-center justify-center">
                      <FontAwesomeIcon icon={faBolt} className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-xs text-[var(--text-primary)]">Short-Form</h3>
                      <span className="text-[10px] text-[var(--text-muted)]">Reels & TikTok</span>
                    </div>
                  </div>
                  <span className="text-lg font-black text-[var(--text-primary)] font-mono">
                    {sf.total}
                  </span>
                </div>

                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Given / Completed</span>
                    <span className="font-bold text-emerald-600 font-mono">{sf.completed}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">In Review</span>
                    <span className="font-bold text-amber-600 font-mono">{sf.inReview}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Remaining</span>
                    <span className="font-bold text-[var(--text-muted)] font-mono">{sf.remaining}</span>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full bg-[var(--bg-subtle)] h-1.5 rounded-full overflow-hidden mt-1">
                    <div
                      className="bg-pink-500 h-full rounded-full"
                      style={{ width: `${sf.total > 0 ? (sf.completed / sf.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Thumbnails */}
            {th.total > 0 && (
              <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                      <FontAwesomeIcon icon={faImage} className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-xs text-[var(--text-primary)]">Thumbnails</h3>
                      <span className="text-[10px] text-[var(--text-muted)]">High-CTR Packaging</span>
                    </div>
                  </div>
                  <span className="text-lg font-black text-[var(--text-primary)] font-mono">
                    {th.total}
                  </span>
                </div>

                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Given / Completed</span>
                    <span className="font-bold text-emerald-600 font-mono">{th.completed}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">In Review</span>
                    <span className="font-bold text-amber-600 font-mono">{th.inReview}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Remaining</span>
                    <span className="font-bold text-[var(--text-muted)] font-mono">{th.remaining}</span>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full bg-[var(--bg-subtle)] h-1.5 rounded-full overflow-hidden mt-1">
                    <div
                      className="bg-emerald-500 h-full rounded-full"
                      style={{ width: `${th.total > 0 ? (th.completed / th.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Items to Check & Approve (As of today or previous not done) & Remaining Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: What is Remaining of Calendar As of Today / Previous Not Done */}
        <div className="p-5 rounded-2xl border border-amber-500/30 bg-amber-500/[0.03] shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-amber-500/20">
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={faExclamationCircle} className="w-4 h-4 text-amber-500" />
              <h2 className="font-extrabold text-sm text-[var(--text-primary)]">
                Action Required: Check & Approve
              </h2>
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600">
              {pendingApprovals.length} Items Pending
            </span>
          </div>

          <p className="text-xs text-[var(--text-secondary)]">
            These deliverables are past due or due today and currently waiting for your team to check and approve:
          </p>

          <div className="space-y-3">
            {pendingApprovals.length === 0 ? (
              <div className="p-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center text-xs text-[var(--text-muted)]">
                <FontAwesomeIcon icon={faCheckCircle} className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
                <p className="font-semibold text-[var(--text-primary)]">All Caught Up!</p>
                <p className="mt-1">No items currently requiring review or approval from your team.</p>
              </div>
            ) : (
              pendingApprovals.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-amber-500/25 bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                      <FontAwesomeIcon icon={item.icon} className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          {item.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {item.category} • <strong className={item.isOverdue ? 'text-red-500' : 'text-amber-600'}>{item.due}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    <Link
                      href={item.actionUrl}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <span>{item.buttonLabel}</span>
                      <FontAwesomeIcon icon={faArrowRight} className="w-2.5 h-2.5" />
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Remaining Content Upload Schedule for the Month */}
        <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={faCalendarCheck} className="w-4 h-4 text-emerald-500" />
              <h2 className="font-extrabold text-sm text-[var(--text-primary)]">
                Content Upload Schedule
              </h2>
            </div>
            <Link
              href="/portal/content-calendar"
              className="text-xs font-bold text-[var(--color-primary)] hover:underline flex items-center gap-1"
            >
              Full Calendar
              <FontAwesomeIcon icon={faArrowRight} className="w-2.5 h-2.5" />
            </Link>
          </div>

          <p className="text-xs text-[var(--text-secondary)]">
            Upcoming scheduled uploads and distribution dates for {billingMonth}:
          </p>

          <div className="space-y-2.5">
            {upcomingContentItems.length === 0 ? (
              <div className="p-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center text-xs text-[var(--text-muted)]">
                <FontAwesomeIcon icon={faCalendarCheck} className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
                <p className="font-semibold text-[var(--text-primary)]">No Upcoming Uploads Scheduled</p>
                <p className="mt-1">All content assets for this period are up to date.</p>
              </div>
            ) : (
              upcomingContentItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {item.platform.toUpperCase()} • {item.contentType}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      {item.publishDate}
                    </span>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {item.publishTime || '18:00'}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
