'use client';

import React, { useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faUserTie,
  faFolder,
  faBuilding,
  faUsers,
  faEnvelope,
  faUserPen,
} from '@fortawesome/free-solid-svg-icons';
import { faLinkedin } from '@fortawesome/free-brands-svg-icons';
import { BRAND_COLORS } from '@/lib/constants';

interface PipelineMetricCardsProps {
  metrics: {
    total: number;
    totalCompanies?: number;
    totalPeople?: number;
    mailSent: number;
    linkedinSent?: number;
    mailSubjectCount?: number;
    mailOutreachCount?: number;
    followUp1Count?: number;
    followUp2Count?: number;
    inTalk?: number;
    meetings?: number;
    converted?: number;
    rejected?: number;
    contactRate?: number;
    conversionRate?: number;
  };
  activeSetName: string;
  activeSetOwner: string;
  activeSetDates: { created: string; updated: string };
  activeSetEditors?: string[];
}

export default function PipelineMetricCards({
  metrics,
  activeSetName,
  activeSetOwner,
  activeSetDates,
  activeSetEditors = [],
}: PipelineMetricCardsProps) {
  const companiesCount = metrics.totalCompanies ?? metrics.total;
  const peopleCount = metrics.totalPeople ?? metrics.total;
  const mailOutreachCount = metrics.mailOutreachCount ?? metrics.mailSent;
  const linkedinSentCount = metrics.linkedinSent ?? 0;

  const editorsDisplay = useMemo(() => {
    if (activeSetEditors.length === 0) {
      return {
        value: 'Owner Only',
        subtitle: 'No additional editors assigned',
        color: '#64748b',
        bg: 'rgba(100, 116, 139, 0.12)',
      };
    }
    if (activeSetEditors.length === 1) {
      return {
        value: activeSetEditors[0],
        subtitle: '1 team member has editing access',
        color: '#8b5cf6',
        bg: 'rgba(139, 92, 246, 0.12)',
      };
    }
    if (activeSetEditors.length === 2) {
      return {
        value: `${activeSetEditors[0]}, ${activeSetEditors[1]}`,
        subtitle: '2 team members have editing access',
        color: '#8b5cf6',
        bg: 'rgba(139, 92, 246, 0.12)',
      };
    }
    return {
      value: `${activeSetEditors[0]} +${activeSetEditors.length - 1} more`,
      subtitle: `${activeSetEditors.length} team members have editing access`,
      color: '#8b5cf6',
      bg: 'rgba(139, 92, 246, 0.12)',
    };
  }, [activeSetEditors]);

  const pipelineCards = useMemo(() => [
    {
      title: 'Set Owner',
      value: activeSetOwner || 'Agency Admin',
      subtitle: 'Set Creator & Manager',
      icon: faUserTie,
      color: 'var(--color-primary)',
      bg: 'var(--color-primary-subtle)',
    },
    {
      title: 'Set Name',
      value: activeSetName || 'All Leads',
      subtitle: (
        <span className="flex items-center gap-1 text-[10px] leading-tight truncate">
          <span>Created: <strong className="text-[var(--text-secondary)]">{activeSetDates.created}</strong></span>
          <span>·</span>
          <span>Updated: <strong className="text-[var(--color-primary)]">{activeSetDates.updated}</strong></span>
        </span>
      ),
      icon: faFolder,
      color: '#0284c7',
      bg: 'rgba(2, 132, 199, 0.12)',
    },
    {
      title: 'Editor Access',
      value: editorsDisplay.value,
      subtitle: editorsDisplay.subtitle,
      icon: faUserPen,
      color: editorsDisplay.color,
      bg: editorsDisplay.bg,
    },
    {
      isStackedOutreachGroup: true,
      cards: [
        {
          title: 'Companies',
          value: companiesCount,
          icon: faBuilding,
          iconColor: 'var(--color-primary)',
          iconBg: 'var(--color-primary-subtle)',
        },
        {
          title: 'People (POCs)',
          value: peopleCount,
          icon: faUsers,
          iconColor: '#3b82f6',
          iconBg: 'rgba(59, 130, 246, 0.12)',
        },
      ],
    },
    {
      title: 'Mail Outreach',
      value: mailOutreachCount,
      subtitle: `${peopleCount > 0 ? Math.round((mailOutreachCount / peopleCount) * 100) : 0}% of leads prepped`,
      icon: faEnvelope,
      color: BRAND_COLORS.googleMail,
      bg: BRAND_COLORS.googleMailBg,
    },
    {
      title: 'LinkedIn Outreach',
      value: linkedinSentCount,
      subtitle: `${peopleCount > 0 ? Math.round((linkedinSentCount / peopleCount) * 100) : 0}% of leads contacted`,
      icon: faLinkedin,
      color: BRAND_COLORS.linkedin,
      bg: BRAND_COLORS.linkedinBg,
    },
  ], [
    activeSetOwner,
    activeSetName,
    activeSetDates,
    editorsDisplay,
    companiesCount,
    peopleCount,
    mailOutreachCount,
    linkedinSentCount,
  ]);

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
