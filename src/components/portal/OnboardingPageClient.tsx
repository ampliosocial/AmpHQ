'use client';

import React, { useState } from 'react';
import { ClientOnboardingStep, ClientActiveProfile } from '@/types/portal';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faRocket,
  faClock,
  faHandshake,
  faCheck,
} from '@fortawesome/free-solid-svg-icons';

interface OnboardingPageClientProps {
  initialSteps: ClientOnboardingStep[];
  companyName: string;
  clientProfile?: ClientActiveProfile;
}

export default function OnboardingPageClient({ initialSteps, companyName, clientProfile }: OnboardingPageClientProps) {
  const [steps, setSteps] = useState<ClientOnboardingStep[]>(initialSteps);

  const completedCount = steps.filter((s) => s.status === 'completed').length;
  const progressPercent = Math.round((completedCount / steps.length) * 100);

  const services = clientProfile?.services || { podcast: 0, long_form: 0, short_form: 0, thumbnails: 0 };
  const scopeSummary = `${services.podcast} Podcasts • ${services.long_form} Long-Form • ${services.short_form} Viral Shorts • ${services.thumbnails} Thumbnails`;

  const toggleStep = (id: string) => {
    setSteps((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          const nextStatus = s.status === 'completed' ? 'in_progress' : 'completed';
          return { ...s, status: nextStatus };
        }
        return s;
      })
    );
  };

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[var(--border-subtle)]">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">
            Client Onboarding & Project Scope
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Onboarding checklist, brand style guidelines, service deliverables agreement, and kickoff readiness for {companyName}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--color-primary)]/10 text-[var(--color-primary)] border border-[var(--color-primary)]/20">
            <FontAwesomeIcon icon={faRocket} className="w-3 h-3" />
            {progressPercent}% Complete
          </span>
        </div>
      </div>

      {/* Progress Milestone Banner */}
      <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs space-y-3">
        <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
          <span>Production Kickoff Readiness Checklist</span>
          <span>{completedCount} of {steps.length} milestones completed</span>
        </div>

        <div className="w-full bg-[var(--border-subtle)] h-2.5 rounded-full overflow-hidden">
          <div
            className="h-full bg-[var(--color-primary)] rounded-full transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <p className="text-[11px] text-[var(--text-muted)]">
          Once all milestones are checked, your dedicated editing squad is fully configured for automated weekly production.
        </p>
      </div>

      {/* Checklist Steps Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {steps.map((step) => {
          const isDone = step.status === 'completed';
          return (
            <div
              key={step.id}
              className={`p-5 rounded-2xl border transition-all ${
                isDone
                  ? 'border-emerald-500/20 bg-emerald-500/5'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                  {step.category}
                </span>

                <button
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isDone
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)]'
                  }`}
                >
                  <FontAwesomeIcon icon={isDone ? faCheck : faClock} className="w-3 h-3" />
                  {isDone ? 'Completed' : 'Mark Done'}
                </button>
              </div>

              <h3 className="font-bold text-sm text-[var(--text-primary)] mb-1">
                {step.title}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {step.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Brand & Kickoff Agreement Details */}
      <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs space-y-4">
        <h3 className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
          <FontAwesomeIcon icon={faHandshake} className="w-4 h-4 text-[var(--color-primary)]" />
          Retainer Scope & Service Terms ({clientProfile?.package_amount || 'Retainer Scope'})
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
            <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block mb-1">
              Monthly Deliverables Scope
            </span>
            <p className="font-bold text-[var(--text-primary)]">
              {scopeSummary}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
            <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block mb-1">
              Guaranteed Turnaround SLA
            </span>
            <p className="font-bold text-[var(--text-primary)]">
              48 Hours from Raw Footage Ingest to First Cut Review
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
            <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block mb-1">
              Dedicated Creative Squad
            </span>
            <p className="font-bold text-[var(--text-primary)]">
              1 Lead Editor, 1 Motion Animator, 1 Sound Engineer, 1 Designer
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
