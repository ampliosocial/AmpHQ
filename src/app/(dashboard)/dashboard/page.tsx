import React from 'react';
import Link from 'next/link';
import { getSessionContext } from '@/lib/supabase/session';
import { extractLeadSetMetadata } from '@/lib/metadataSerializer';
import type { Metadata } from 'next';
import {
  SFIcon,
  sfPerson2,
  sfPaperplane,
  sfCalendarBadgeClock,
  sfCheckmarkCircleFill,
  sfArrowRight,
  sfFolder,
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
      color: '#6a6390',
      icon: sfPaperplane,
    },
    {
      title: 'Meetings Booked',
      value: meetingsSet,
      trend: 'Ready for production calls',
      color: '#4f7f8f',
      icon: sfCalendarBadgeClock,
    },
    {
      title: 'Closed Deals',
      value: closedLeads,
      trend: `${conversionRate}% pipeline close rate`,
      color: '#4b7a6c',
      icon: sfCheckmarkCircleFill,
    },
  ];


  const recentLeads = recentRes.data || [];

  // Recent sets (small table) with exact per-set lead counts; editors only see their editor pipeline
  type RecentSet = { id: string; number: number; name: string; creator: string; kind: string; href: string; leads: number };
  let recentSets: RecentSet[] = [];
  if (!isEditor) {
    const { data: setRows } = await supabase
      .from('lead_sets')
      .select('id, set_name, set_number, creator_name, created_at')
      .eq('agency_id', agencyId)
      .order('created_at', { ascending: false })
      .limit(5);
    const rows = (setRows || []) as Record<string, unknown>[];
    const counts = await Promise.all(
      rows.map((r) =>
        supabase
          .from('guests')
          .select('id', { count: 'exact', head: true })
          .eq('agency_id', agencyId)
          .eq('set_id', String(r.id))
          .then((res) => res.count || 0)
      )
    );
    recentSets = rows.map((r, idx) => {
      const meta = extractLeadSetMetadata(r);
      const type = meta.pipeline_type || 'lead';
      const id = String(r.id);
      return {
        id,
        number: Number(r.set_number) || 0,
        name: String(r.set_name || `Set #${r.set_number}`),
        creator: meta.cleanCreatorName || 'System',
        kind: type === 'yt_sorting' ? 'Sorting' : type === 'client_lead' ? 'Clients' : 'Lead set',
        href: type === 'yt_sorting' ? `/yt-sorting?set=${id}` : type === 'client_lead' ? '/clients/leads' : `/pipeline?set=${id}`,
        leads: counts[idx],
      };
    });
  }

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
      <div className="amp-greeting flex flex-wrap items-end justify-between gap-2 px-0.5">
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

        {/* Recent sets: jump back into the latest work */}
        <div className="ui-card p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>Recent sets</h2>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 2 }}>Pick up where the team left off.</p>
            </div>
            <Link
              href={isEditor ? '/pipeline/sets' : '/yt-sorting/sets'}
              className="ui-press flex items-center gap-1.5 rounded-full px-3 h-8 text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <span>All sets</span>
              <SFIcon icon={sfArrowRight} className="w-3 h-3" />
            </Link>
          </div>

          {recentSets.length === 0 ? (
            <div className="py-10 text-center" style={{ color: 'var(--text-muted)', fontSize: 12 }}>
              No sets yet.
            </div>
          ) : (
            <ul className="-mx-2">
              {recentSets.map((s) => (
                <li key={s.id}>
                  <Link
                    href={s.href}
                    className="ui-press flex items-center gap-3 px-2 py-2.5 rounded-[10px]"
                  >
                    <span
                      className="w-8 h-8 flex-none rounded-[9px] flex items-center justify-center tabular"
                      style={{ background: 'var(--bg-subtle)', color: 'var(--text-secondary)', fontSize: 11, fontWeight: 650 }}
                    >
                      #{s.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {s.name}
                      </span>
                      <span className="block truncate" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {s.kind} · {s.creator}
                      </span>
                    </span>
                    <span className="tabular flex-none" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      <b style={{ color: 'var(--text-primary)', fontWeight: 650 }}>{fmt(s.leads)}</b> leads
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
