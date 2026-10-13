'use client';

import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGift,
  faCopy,
  faCheck,
  faPercent,
  faShareNodes,
  faCoins,
  faUserPlus,
  faHandshake,
  faTicket,
  faTag,
  faArrowRight,
} from '@fortawesome/free-solid-svg-icons';
import { faWhatsapp, faLinkedin, faXTwitter } from '@fortawesome/free-brands-svg-icons';

import { ClientActiveProfile } from '@/types/portal';

interface ReferDiscountsPageClientProps {
  companyName: string;
  clientCode?: string;
  clientProfile?: ClientActiveProfile;
}

export default function ReferDiscountsPageClient({
  companyName,
  clientCode,
  clientProfile,
}: ReferDiscountsPageClientProps) {
  const derivedCode = clientCode || (companyName ? `AMPLIO-${companyName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)}-20` : 'AMPLIO-VIP-20');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const referralLink = typeof window !== 'undefined'
    ? `${window.location.origin}?ref=${encodeURIComponent(derivedCode)}`
    : `https://amplio.agency?ref=${encodeURIComponent(derivedCode)}`;

  const handleCopyCode = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(derivedCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleCopyLink = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(referralLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const shareText = encodeURIComponent(
    `Hey! We partner with Amplio Social for high-impact content production & video editing. Use our VIP referral code "${derivedCode}" to get 20% off your first month: ${referralLink}`
  );

  return (
    <div className="w-full space-y-6">
      {/* 1. Header Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-gradient-to-br from-[var(--bg-surface)] via-[var(--bg-surface)] to-[var(--color-primary)]/10 p-6 sm:p-8 shadow-xs">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-[var(--color-primary)]/15 text-[var(--color-primary)] border border-[var(--color-primary)]/25">
            <FontAwesomeIcon icon={faGift} className="w-3.5 h-3.5" />
            <span>Client Partner Referral Program</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight">
            Refer Fellow Creators & Brands, Earn 20% Monthly Credits
          </h1>

          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            Invite fellow founders, podcasters, or creator teams to Amplio Social. When they start an active retainer, they receive <strong className="text-[var(--text-primary)]">20% off their first invoice</strong>, and you receive <strong className="text-[var(--color-primary)]">a 20% credit toward your next month retainer</strong> or cash payout.
          </p>
        </div>
      </div>

      {/* 2. Referral Code & Link Box */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Code Card */}
        <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Your VIP Referral Code
            </span>
            <FontAwesomeIcon icon={faTag} className="w-3.5 h-3.5 text-[var(--color-primary)]" />
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-app)] border border-[var(--border-subtle)]">
            <span className="font-mono text-base font-black tracking-wider text-[var(--text-primary)]">
              {derivedCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <FontAwesomeIcon icon={copiedCode ? faCheck : faCopy} className="w-3 h-3" />
              <span>{copiedCode ? 'Copied!' : 'Copy'}</span>
            </button>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Give this code to friends or team contacts during their discovery onboarding call.
          </p>
        </div>

        {/* Link Card */}
        <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Direct Referral Link
            </span>
            <FontAwesomeIcon icon={faShareNodes} className="w-3.5 h-3.5 text-[var(--color-primary)]" />
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-app)] border border-[var(--border-subtle)]">
            <span className="font-mono text-xs text-[var(--text-secondary)] truncate mr-2">
              {referralLink}
            </span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--bg-subtle)] hover:bg-[var(--color-primary)] hover:text-white text-[var(--text-primary)] transition-all flex items-center gap-1.5 shrink-0 cursor-pointer border border-[var(--border-subtle)]"
            >
              <FontAwesomeIcon icon={copiedLink ? faCheck : faCopy} className="w-3 h-3" />
              <span>{copiedLink ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Automatically applies your partner code when they register or schedule an onboarding review.
          </p>
        </div>

        {/* Quick Social Sharing */}
        <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs space-y-3 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] block mb-1">
              One-Click Share
            </span>
            <p className="text-xs text-[var(--text-secondary)]">
              Share directly with your network across social and messaging platforms.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2">
            <a
              href={`https://wa.me/?text=${shareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <FontAwesomeIcon icon={faWhatsapp} className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>

            <a
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(referralLink)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2.5 rounded-xl border border-blue-500/25 bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <FontAwesomeIcon icon={faLinkedin} className="w-3.5 h-3.5" />
              <span>LinkedIn</span>
            </a>

            <a
              href={`https://twitter.com/intent/tweet?text=${shareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2.5 rounded-xl border border-zinc-500/25 bg-zinc-500/10 hover:bg-zinc-500/20 text-[var(--text-primary)] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <FontAwesomeIcon icon={faXTwitter} className="w-3.5 h-3.5" />
              <span>X / Twitter</span>
            </a>
          </div>
        </div>
      </div>

      {/* 3. How It Works Steps */}
      <div className="p-6 sm:p-7 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs space-y-6">
        <div>
          <h2 className="text-base font-extrabold text-[var(--text-primary)] tracking-tight">
            How The Partner Program Works
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Three simple steps to unlock recurring discounts and production credits.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] space-y-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)] font-black text-xs flex items-center justify-center">
              1
            </div>
            <h3 className="font-bold text-sm text-[var(--text-primary)]">Share Your Partner Code</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Send your VIP code or link to creator friends, brand managers, or marketing leads looking for video editing and content scale.
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] space-y-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 font-black text-xs flex items-center justify-center">
              2
            </div>
            <h3 className="font-bold text-sm text-[var(--text-primary)]">They Get 20% Off</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              When they onboard with any video production, podcast, or shorts retainer, they receive an immediate 20% discount on their first invoice.
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] space-y-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-500/15 text-purple-600 font-black text-xs flex items-center justify-center">
              3
            </div>
            <h3 className="font-bold text-sm text-[var(--text-primary)]">You Earn Production Credits</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Your account receives an automated 20% credit applied directly to your following month retainer invoice, stacking for every client you introduce.
            </p>
          </div>
        </div>
      </div>

      {/* 4. Active Discounts & Benefits Tier */}
      <div className="p-6 sm:p-7 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[var(--text-primary)] tracking-tight">
              Exclusive VIP Perks for {companyName}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Available loyalty perks attached to your active studio partnership.
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
            Active VIP Partner
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
              <FontAwesomeIcon icon={faPercent} className="w-3.5 h-3.5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[var(--text-primary)]">Quarterly Commitment Discount</h4>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Lock in 3 months of content production upfront to receive a flat 10% lifetime discount across all packages.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center shrink-0">
              <FontAwesomeIcon icon={faTicket} className="w-3.5 h-3.5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[var(--text-primary)]">Free Emergency Turnaround Pass</h4>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                One free 24-hour rush turnaround voucher per billing cycle for breaking announcements or urgent brand drops.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
              <FontAwesomeIcon icon={faCoins} className="w-3.5 h-3.5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[var(--text-primary)]">Multi-Channel Packaging Credits</h4>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Bonus high-CTR thumbnail variants and vertical repurposing cuts bundled into monthly retainer renewals.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
