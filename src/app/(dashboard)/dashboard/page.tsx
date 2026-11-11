import React from 'react';
import Link from 'next/link';
import { getSessionContext } from '@/lib/supabase/session';
import { EXTERNAL_LINKS } from '@/lib/constants';
import type { Metadata } from 'next';
import {
  SFIcon,
  sfPerson2,
  sfPaperplane,
  sfCalendarBadgeClock,
  sfCheckmarkCircleFill,
  sfArrowRight,
  sfFolder,
  sfArrowUpRight,
  sfBolt,
} from '@/components/icons';

export const metadata: Metadata = {
  title: 'Dashboard',
};

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  // Shared per-request sign-in check (the layout already ran it)
  const { supabase, user, profile } = await getSessionContext();

  if (!user) {
    return null;
  }

  if (!profile?.agency_id) {
    return null;
  }

  const isEditor = profile?.role === 'editor' || profile?.role === 'manager' || profile?.role === 'client';
  const agencyId = profile.agency_id;

  // Counts come from the database itself, so they are exact (the old version
  // counted the rows it received, which Supabase caps at 1,000).
  const countGuests = (filter?: (q: any) => any) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let q: any = supabase
      .from('guests')
      .select('id', { count: 'exact', head: true })
      .eq('agency_id', agencyId);
    if (isEditor) q = q.eq('outreach_channel', 'sample');
    if (filter) q = filter(q);
    return q.then((r: { count: number | null }) => r.count || 0);
  };

  let recentQuery = supabase
    .from('guests')
    .select('id, name, company, email, icp_tier, status, created_at')
    .eq('agency_id', agencyId);
  if (isEditor) recentQuery = recentQuery.eq('outreach_channel', 'sample');

  const [totalLeads, newLeads, contactedLeads, meetingsSet, closedLeads, recentRes] = await Promise.all([
    countGuests(),
    countGuests((q) => q.eq('status', 'new')),
    countGuests((q) => q.or('status.eq.contacted,touches.neq.[]')),
    countGuests((q) => q.eq('status', 'meeting')),
    countGuests((q) => q.eq('status', 'closed')),
    recentQuery.order('created_at', { ascending: false }).limit(5),
  ]);

  const conversionRate =
    totalLeads > 0 ? Math.round(((meetingsSet + closedLeads) / totalLeads) * 100) : 0;

  const statCards = [
    {
      title: 'Total Pipeline',
      value: totalLeads,
      trend: `${newLeads} new prospects`,
      color: 'var(--color-primary)',
      icon: sfPerson2,
    },
    {
      title: 'Outreach Active',
      value: contactedLeads,
      trend: `${Math.round((contactedLeads / (totalLeads || 1)) * 100)}% contact rate`,
      color: '#6366f1',
      icon: sfPaperplane,
    },
    {
      title: 'Meetings Booked',
      value: meetingsSet,
      trend: 'Ready for production calls',
      color: '#3b82f6',
      icon: sfCalendarBadgeClock,
    },
    {
      title: 'Closed Deals',
      value: closedLeads,
      trend: `${conversionRate}% pipeline close rate`,
      color: '#10b981',
      icon: sfCheckmarkCircleFill,
    },
  ];


  const recentLeads = recentRes.data || [];

  // Greeting in the team's own time zone (the server runs in Singapore/UTC)
  const now = new Date();
  const hourIST = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(now)
  );
  const greeting = hourIST < 12 ? 'Good morning' : hourIST < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (profile.full_name || '').trim().split(/\s+/)[0];
  const todayLabel = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata',
  }).format(now);

  const addedAgo = (iso?: string | null) => {
    if (!iso) return '';
    const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
    if (days <= 0) return 'Added today';
    if (days === 1) return 'Added yesterday';
    if (days < 30) return `Added ${days} days ago`;
    return `Added ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(iso))}`;
  };

  const fmt = (n: number) => new Intl.NumberFormat('en-US').format(n);

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-2 px-0.5">
        <div>
          <h1
            style={{
              fontSize: '1.375rem',
              fontWeight: 650,
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
              lineHeight: 1.2,
            }}
          >
            {greeting}{firstName ? `, ${firstName}` : ''}
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: 4 }}>
            {todayLabel} · Here&apos;s where the pipeline stands.
          </p>
        </div>
      </div>

      {/* 1. Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, idx) => (
          <div key={idx} className="ui-card p-5">
            <div className="flex items-center justify-between">
              <span style={{ fontSize: '12.5px', fontWeight: 500, color: 'var(--text-secondary)' }}>
                {stat.title}
              </span>
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center"
                style={{ backgroundColor: 'var(--bg-subtle)', color: stat.color }}
              >
                <SFIcon icon={stat.icon} className="w-3.5 h-3.5" />
              </div>
            </div>
            <div
              className="tabular mt-3"
              style={{
                fontSize: '1.875rem',
                fontWeight: 650,
                color: 'var(--text-primary)',
                letterSpacing: '-0.03em',
                lineHeight: 1.1,
              }}
            >
              {fmt(stat.value)}
            </div>
            <p className="tabular mt-1.5" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {stat.trend}
            </p>
          </div>
        ))}
      </div>

      {/* 2. Recent prospects + quick actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="ui-card lg:col-span-2 p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>Recent Prospects</h2>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 2 }}>
                Latest leads added to your outreach queue.
              </p>
            </div>
            <Link
              href="/pipeline"
              className="ui-press flex items-center gap-1.5 rounded-full px-3 h-8 text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--color-primary-hover)' }}
            >
              <span>View full pipeline</span>
              <SFIcon icon={sfArrowRight} className="w-3 h-3" />
            </Link>
          </div>

          {recentLeads.length === 0 ? (
            <div className="py-12 text-center" style={{ color: 'var(--text-muted)', fontSize: 'var(--text-xs)' }}>
              No leads yet. Head to the pipeline to add or import your guest list.
            </div>
          ) : (
            <ul className="-mx-2">
              {recentLeads.map((lead) => {
                const name = lead.name || lead.company || 'Unnamed lead';
                const sub =
                  lead.company && lead.company !== lead.name
                    ? lead.company
                    : lead.email || addedAgo(lead.created_at);
                const initial = name.trim().charAt(0).toUpperCase() || '•';
                const tier = lead.icp_tier && lead.icp_tier !== 'unmapped' ? lead.icp_tier : null;
                return (
                  <li
                    key={lead.id}
                    className="flex items-center justify-between gap-3 px-2 py-2.5 rounded-[10px]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-8 h-8 flex-none rounded-full flex items-center justify-center"
                        style={{
                          backgroundColor: 'var(--color-primary-subtle)',
                          color: 'var(--color-primary-hover)',
                          fontSize: '12px',
                          fontWeight: 600,
                        }}
                        aria-hidden
                      >
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <div
                          className="truncate"
                          style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}
                          title={name}
                        >
                          {name}
                        </div>
                        <div className="truncate" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {sub}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-none">
                      {tier && (
                        <span
                          className="hidden sm:inline px-2 py-0.5 rounded-full text-[11px] font-medium"
                          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                        >
                          {tier}
                        </span>
                      )}
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize"
                        style={{ backgroundColor: 'var(--color-primary-subtle)', color: 'var(--color-primary-hover)' }}
                      >
                        {lead.status || 'new'}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Quick actions */}
        <div className="ui-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <SFIcon icon={sfBolt} className="w-4 h-4 text-[var(--color-primary)]" />
              <h2 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {isEditor ? 'Manager Quick Actions' : 'Admin Quick Actions'}
              </h2>
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: 'var(--space-4)' }}>
              Manage your guest pipeline, log touchpoints, and export analytics.
            </p>

            <div className="space-y-2">
              <Link
                href="/pipeline"
                className="ui-card ui-press w-full flex items-center justify-between px-3.5 h-11 text-[13px] font-semibold cursor-pointer"
                style={{ color: 'var(--text-primary)', borderRadius: 10 }}
              >
                <div className="flex items-center gap-2.5">
                  <SFIcon icon={sfFolder} className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                  <span>Open Lead Pipeline</span>
                </div>
                <SFIcon icon={sfArrowRight} className="w-3 h-3 text-[var(--text-muted)]" />
              </Link>

              <a
                href={EXTERNAL_LINKS.scraperBot}
                target="_blank"
                rel="noopener noreferrer"
                className="ui-card ui-press w-full flex items-center justify-between px-3.5 h-11 text-[13px] font-semibold cursor-pointer"
                style={{ color: 'var(--text-primary)', borderRadius: 10 }}
              >
                <div className="flex items-center gap-2.5">
                  <SFIcon icon={sfArrowUpRight} className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                  <span>Open Scraper Bot</span>
                </div>
                <SFIcon icon={sfArrowRight} className="w-3 h-3 text-[var(--text-muted)]" />
              </a>
            </div>
          </div>

          <div
            className="flex items-start gap-2.5 p-3 mt-6 text-xs"
            style={{ backgroundColor: 'var(--bg-subtle)', borderRadius: 10, color: 'var(--text-secondary)' }}
          >
            <span
              className="mt-[5px] w-1.5 h-1.5 flex-none rounded-full"
              style={{ backgroundColor: 'var(--color-primary)' }}
              aria-hidden
            />
            <div>
              <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                {isEditor ? 'Manager mode' : 'Admin access'}
              </p>
              <p className="text-[11.5px] mt-0.5">
                {isEditor
                  ? 'Viewing assigned sample edit leads and pipelines.'
                  : 'Changes you make are published instantly.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
