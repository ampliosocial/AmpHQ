import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateProfile } from '@/lib/profiles';
import { EXTERNAL_LINKS } from '@/lib/constants';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faUsers,
  faPaperPlane,
  faCalendarCheck,
  faCircleCheck,
  faArrowRight,
  faWandMagicSparkles,
  faTableColumns,
  faRobot,
  faArrowUpRightFromSquare,
} from '@fortawesome/free-solid-svg-icons';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dashboard',
};

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const profile = await getOrCreateProfile(supabase, user);
  if (!profile?.agency_id) {
    return null;
  }

  const isEditor = profile?.role === 'editor' || profile?.role === 'manager' || profile?.role === 'client';

  let guestsQuery = supabase
    .from('guests')
    .select('id, name, company, email, icp_tier, status, touches, outreach_channel, created_at')
    .eq('agency_id', profile.agency_id);

  if (isEditor) {
    guestsQuery = guestsQuery.eq('outreach_channel', 'sample');
  }

  const { data: rawGuests } = await guestsQuery;
  const guests = rawGuests || [];

  // Metrics
  const totalLeads = guests.length;
  const contactedLeads = guests.filter((g) => g.status === 'contacted' || (g.touches && g.touches.length > 0)).length;
  const meetingsSet = guests.filter((g) => g.status === 'meeting').length;
  const closedLeads = guests.filter((g) => g.status === 'closed').length;

  const conversionRate =
    totalLeads > 0 ? Math.round(((meetingsSet + closedLeads) / totalLeads) * 100) : 0;

  const statCards = [
    {
      title: 'Total Pipeline',
      value: totalLeads,
      icon: faUsers,
      trend: `${guests.filter((g) => g.status === 'new').length} new prospects`,
      color: 'var(--color-primary)',
    },
    {
      title: 'Outreach Active',
      value: contactedLeads,
      icon: faPaperPlane,
      trend: `${Math.round((contactedLeads / (totalLeads || 1)) * 100)}% contact rate`,
      color: '#6366f1',
    },
    {
      title: 'Meetings Booked',
      value: meetingsSet,
      icon: faCalendarCheck,
      trend: 'Ready for production calls',
      color: '#3b82f6',
    },
    {
      title: 'Closed Deals',
      value: closedLeads,
      icon: faCircleCheck,
      trend: `${conversionRate}% pipeline close rate`,
      color: '#10b981',
    },
  ];

  const recentLeads = guests.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* 1. Stat Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, idx) => (
          <div
            key={idx}
            className="border p-4 transition-all"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div className="flex items-center justify-between">
              <span
                style={{
                  fontSize: 'var(--text-xs)',
                  fontWeight: 'var(--font-semibold)',
                  color: 'var(--text-secondary)',
                }}
              >
                {stat.title}
              </span>
              <div
                className="w-8 h-8 rounded-[var(--radius-md)] flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--color-primary-subtle)',
                  color: stat.color,
                }}
              >
                <FontAwesomeIcon icon={stat.icon} className="w-3.5 h-3.5" />
              </div>
            </div>
            <div
              className="mt-3"
              style={{
                fontSize: 'var(--text-2xl)',
                fontWeight: 'var(--font-extrabold)',
                color: 'var(--text-primary)',
                letterSpacing: '-0.02em',
              }}
            >
              {stat.value}
            </div>
            <p
              className="mt-1"
              style={{
                fontSize: '11px',
                color: 'var(--text-muted)',
              }}
            >
              {stat.trend}
            </p>
          </div>
        ))}
      </div>

      {/* 2. Main Dashboard Split: Recent Pipeline + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Recent Leads Overview Card */}
        <div
          className="lg:col-span-2 border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2
                style={{
                  fontSize: 'var(--text-sm)',
                  fontWeight: 'var(--font-bold)',
                  color: 'var(--text-primary)',
                }}
              >
                Recent Prospects
              </h2>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Latest leads added to your outreach queue.
              </p>
            </div>
            <Link
              href="/pipeline"
              className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors"
              style={{ color: 'var(--color-primary)' }}
            >
              <span>View full pipeline</span>
              <FontAwesomeIcon icon={faArrowRight} className="w-3 h-3" />
            </Link>
          </div>

          {recentLeads.length === 0 ? (
            <div className="py-12 text-center" style={{ color: 'var(--text-muted)', fontSize: 'var(--text-xs)' }}>
              No leads yet. Head to the pipeline to add or import your guest list.
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {recentLeads.map((lead) => (
                <div key={lead.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div
                      style={{
                        fontSize: 'var(--text-xs)',
                        fontWeight: 'var(--font-bold)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {lead.name}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {lead.company || lead.email || 'No company listed'}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className="px-2 py-0.5 rounded-[var(--radius-sm)] text-[10px] font-bold capitalize"
                      style={{
                        backgroundColor: 'var(--color-primary-subtle)',
                        color: 'var(--color-primary)',
                      }}
                    >
                      {lead.status || 'new'}
                    </span>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {lead.icp_tier || 'editing-gap'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right 1 Col: Agency Quick Action Panel */}
        <div
          className="border p-5 flex flex-col justify-between"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div>
            <div className="flex items-center gap-2 mb-3">
              <FontAwesomeIcon icon={faWandMagicSparkles} className="w-3.5 h-3.5" style={{ color: 'var(--color-primary)' }} />
              <h2
                style={{
                  fontSize: 'var(--text-sm)',
                  fontWeight: 'var(--font-bold)',
                  color: 'var(--text-primary)',
                }}
              >
                {isEditor ? 'Manager Quick Actions' : 'Admin Quick Actions'}
              </h2>
            </div>
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: 'var(--space-4)' }}>
              Manage your guest pipeline, log touchpoints, and export analytics.
            </p>

            <div className="space-y-2">
              <Link
                href="/pipeline"
                className="w-full flex items-center justify-between p-3 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <div className="flex items-center gap-2">
                  <FontAwesomeIcon icon={faTableColumns} className="w-3.5 h-3.5" style={{ color: 'var(--color-primary)' }} />
                  <span>Open Lead Pipeline</span>
                </div>
                <FontAwesomeIcon icon={faArrowRight} className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
              </Link>

              <a
                href={EXTERNAL_LINKS.scraperBot}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between p-3 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <div className="flex items-center gap-2">
                  <FontAwesomeIcon icon={faRobot} className="w-3.5 h-3.5" style={{ color: 'var(--text-secondary)' }} />
                  <span>Open Scraper Bot</span>
                </div>
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
              </a>
            </div>
          </div>

          <div
            className="p-3 mt-6 border rounded-[var(--radius-md)] text-xs"
            style={{
              backgroundColor: 'var(--color-primary-subtle)',
              borderColor: 'transparent',
              color: 'var(--color-primary)',
            }}
          >
            <p className="font-bold">{isEditor ? '⚡ Manager Mode Active' : '⚡ Admin Control Active'}</p>
            <p className="text-[11px] mt-0.5 opacity-80">
              {isEditor ? 'Viewing assigned sample edit leads and pipelines.' : 'Direct live publish enabled for all database mutations.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
