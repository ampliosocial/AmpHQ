'use client';

import React, { useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faUserTie,
  faUsers,
  faEnvelope,
  faComments,
  faCalendarCheck,
  faCircleCheck,
  faCircleXmark,
} from '@fortawesome/free-solid-svg-icons';
import { faLinkedin } from '@fortawesome/free-brands-svg-icons';
import { BRAND_COLORS } from '@/lib/constants';

interface PipelineMetricCardsProps {
  metrics: {
    total: number;
    mailSent: number;
    linkedinSent: number;
    mailSentNotLinkedin: number;
    mailFollowUpPending: number;
    linkedinFollowUpPending: number;
    inTalk: number;
    meetings: number;
    converted: number;
    rejected: number;
  };
  activeSetName: string;
  activeSetOwner: string;
  activeSetDates: { created: string; updated: string };
}

export default function PipelineMetricCards({
  metrics,
  activeSetName,
  activeSetOwner,
  activeSetDates,
}: PipelineMetricCardsProps) {
  const pipelineCards = useMemo(() => [
    {
      title: 'Sheet Owner',
      value: activeSetOwner,
      subtitle: (
        <span className="flex flex-col gap-0.5 text-[10px] leading-tight mt-0.5">
          <span className="text-[var(--text-secondary)] font-medium truncate">{activeSetName}</span>
          <span className="text-[var(--text-muted)] flex items-center gap-1">
            <span>Created: <strong className="text-[var(--text-secondary)]">{activeSetDates.created}</strong></span>
            <span>·</span>
            <span>Updated: <strong className="text-[var(--color-primary)]">{activeSetDates.updated}</strong></span>
          </span>
        </span>
      ),
      icon: faUserTie,
      color: 'var(--color-primary)',
      bg: 'var(--color-primary-subtle)',
    },
    {
      title: activeSetName,
      value: metrics.total,
      subtitle: null,
      icon: faUsers,
      color: 'var(--color-primary)',
      bg: 'var(--color-primary-subtle)',
      isCompact: true,
    },
    {
      isStackedOutreachGroup: true,
      cards: [
        {
          title: 'Mail Sent',
          value: metrics.mailSent,
          icon: faEnvelope,
          iconColor: BRAND_COLORS.googleMail,
          iconBg: BRAND_COLORS.googleMailBg,
        },
        {
          title: 'LinkedIn DMs',
          value: metrics.linkedinSent,
          icon: faLinkedin,
          iconColor: BRAND_COLORS.linkedin,
          iconBg: BRAND_COLORS.linkedinBg,
        },
      ],
    },
    {
      title: 'LinkedIn DMs Pending',
      value: metrics.mailSentNotLinkedin,
      subtitle: metrics.mailSentNotLinkedin > 0 ? 'Mail sent · DM needed' : 'All mailed DM-synced',
      icon: faLinkedin,
      color: BRAND_COLORS.linkedin,
      bg: BRAND_COLORS.linkedinBg,
    },
    {
      isStackedOutreachGroup: true,
      cards: [
        {
          title: 'Follow-up dues Mail',
          value: metrics.mailFollowUpPending,
          icon: faEnvelope,
          iconColor: '#f59e0b',
          iconBg: 'rgba(245, 158, 11, 0.1)',
        },
        {
          title: 'Follow-up dues LinkedIn',
          value: metrics.linkedinFollowUpPending,
          icon: faLinkedin,
          iconColor: '#3b82f6',
          iconBg: 'rgba(59, 130, 246, 0.1)',
        },
      ],
    },
    {
      isStackedOutreachGroup: true,
      cards: [
        {
          title: 'In Talk',
          value: metrics.inTalk,
          icon: faComments,
          iconColor: '#eab308',
          iconBg: 'rgba(234, 179, 8, 0.12)',
        },
        {
          title: 'Meeting Set',
          value: metrics.meetings,
          icon: faCalendarCheck,
          iconColor: '#f97316',
          iconBg: 'rgba(249, 115, 22, 0.12)',
        },
      ],
    },
    {
      isStackedOutreachGroup: true,
      cards: [
        {
          title: 'Converted',
          value: metrics.converted,
          icon: faCircleCheck,
          iconColor: '#10b981',
          iconBg: 'rgba(16, 185, 129, 0.12)',
        },
        {
          title: 'Rejected',
          value: metrics.rejected,
          icon: faCircleXmark,
          iconColor: '#ef4444',
          iconBg: 'rgba(239, 68, 68, 0.12)',
        },
      ],
    },
  ], [metrics, activeSetName, activeSetOwner, activeSetDates]);

  return (
    <div className="flex flex-wrap items-stretch gap-2.5 sm:gap-3">
      {pipelineCards.map((cardItem, idx) => {
        if ('isStackedOutreachGroup' in cardItem && cardItem.isStackedOutreachGroup && cardItem.cards) {
          return (
            <div key={idx} className="flex-1 min-w-[140px] flex flex-col gap-1.5 justify-between">
              {cardItem.cards.map((subCard, subIdx) => (
                <div
                  key={subIdx}
                  className="border px-3 py-1.5 flex-1 flex items-center justify-between transition-all hover:shadow-xs"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-lg)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-6 h-6 rounded-[var(--radius-md)] flex items-center justify-center flex-none"
                      style={{
                        backgroundColor: subCard.iconBg,
                        color: subCard.iconColor,
                      }}
                    >
                      <FontAwesomeIcon icon={subCard.icon} className="w-2.5 h-2.5" />
                    </div>
                    <span
                      className="truncate text-[11px] font-semibold text-[var(--text-secondary)]"
                      title={subCard.title}
                    >
                      {subCard.title}
                    </span>
                  </div>
                  <span
                    className="text-base font-extrabold text-[var(--text-primary)] ml-2 leading-none"
                    style={{ letterSpacing: '-0.02em' }}
                  >
                    {subCard.value}
                  </span>
                </div>
              ))}
            </div>
          );
        }

        const card = cardItem as {
          title: string;
          value: string | number;
          subtitle?: React.ReactNode;
          icon: IconDefinition;
          color: string;
          bg: string;
          isCompact?: boolean;
        };

        const isCompact = card.isCompact || card.title === activeSetName;
        return (
          <div
            key={idx}
            className={`border p-3 flex flex-col justify-between transition-all hover:shadow-xs ${isCompact
                ? 'flex-1 min-w-[110px] max-w-[140px]'
                : 'flex-1 min-w-[150px]'
              }`}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div className="flex items-center justify-between gap-1">
              <span
                className="truncate"
                style={{
                  fontSize: 'var(--text-xs)',
                  fontWeight: 'var(--font-semibold)',
                  color: 'var(--text-secondary)',
                }}
                title={typeof card.title === 'string' ? card.title : ''}
              >
                {card.title}
              </span>
              <div
                className="w-6 h-6 rounded-[var(--radius-md)] flex items-center justify-center flex-none"
                style={{
                  backgroundColor: card.bg,
                  color: card.color,
                }}
              >
                <FontAwesomeIcon icon={card.icon} className="w-2.5 h-2.5" />
              </div>
            </div>

            <div className="mt-1.5">
              <div
                style={{
                  fontSize: 'var(--text-xl)',
                  fontWeight: 'var(--font-extrabold)',
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.02em',
                  lineHeight: '1.1',
                }}
              >
                {card.value}
              </div>
              {card.subtitle && (
                <div
                  className="mt-1 truncate"
                  style={{
                    fontSize: '11px',
                    fontWeight: 'var(--font-medium)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {card.subtitle}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
