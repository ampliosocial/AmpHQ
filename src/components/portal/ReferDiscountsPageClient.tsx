'use client';

import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGift,
  faEnvelope,
  faHandshake,
  faCircleCheck,
  faCopy,
  faCheck,
  faArrowRight,
  faInfoCircle,
  faCoins,
} from '@fortawesome/free-solid-svg-icons';
import { ClientActiveProfile } from '@/types/portal';

interface ReferDiscountsPageClientProps {
  companyName: string;
  clientCode?: string;
  clientProfile?: ClientActiveProfile;
}

export default function ReferDiscountsPageClient({
  companyName,
}: ReferDiscountsPageClientProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const partnerEmail = 'partnerships@ampliosocial.com';

  const emailSubject = encodeURIComponent(
    `Referral Deal Submission - ${companyName || 'Client Referral'}`
  );
  const emailBody = encodeURIComponent(
    `Hi Amplio Team,\n\nI would like to refer the following client:\n\n- Referred Client/Company Name: \n- Contact Person: \n- Email / Phone: \n- Scope/Needs: \n\nPlease let me know once they confirm so the 25% discount can be applied to my next month invoice bill.\n\nBest regards,\n${companyName || ''}`
  );
  const mailtoLink = `mailto:${partnerEmail}?subject=${emailSubject}&body=${emailBody}`;

  const handleCopyEmail = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(partnerEmail);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* 1. Main Hero Offer Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[var(--bg-surface)] via-[var(--bg-surface)] to-[var(--color-primary)]/10 p-6 sm:p-10">
        <div className="w-full space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
            <FontAwesomeIcon icon={faGift} className="w-3.5 h-3.5" />
            <span>Client Referral Reward</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black text-[var(--text-primary)] tracking-tight leading-tight">
            Get up to <span className="text-[var(--color-primary)]">25% off</span> on your next month invoice bill
          </h1>

          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
            Refer fellow creators, founders, or brands to Amplio. Simply mail us their details. Once the referred deal is officially confirmed and signed, we apply up to <strong className="text-[var(--text-primary)] font-bold">25% off directly to your upcoming invoice</strong>.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <a
              href={mailtoLink}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--color-primary)] text-white text-sm font-bold hover:bg-[var(--color-primary)]/90 transition-all cursor-pointer"
            >
              <FontAwesomeIcon icon={faEnvelope} className="w-4 h-4" />
              <span>Mail Referral Details</span>
              <FontAwesomeIcon icon={faArrowRight} className="w-3 h-3" />
            </a>

            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[var(--bg-app)] text-[var(--text-primary)] text-sm font-semibold hover:bg-[var(--bg-surface-hover)] transition-all cursor-pointer"
            >
              <FontAwesomeIcon icon={copiedEmail ? faCheck : faCopy} className={`w-3.5 h-3.5 ${copiedEmail ? 'text-emerald-500' : ''}`} />
              <span>{copiedEmail ? 'Copied Email!' : partnerEmail}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Step-by-Step Referral Process */}
      <div className="rounded-2xl bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">How It Works</h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">Simple 3-step process to claim your 25% discount</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {/* Step 1 */}
          <div className="p-5 rounded-2xl bg-[var(--bg-app)] space-y-3 relative">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)] font-black flex items-center justify-center text-sm">
              1
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
                <FontAwesomeIcon icon={faEnvelope} className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                Mail Client Details
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                When you refer someone to us, send an email to <span className="font-semibold text-[var(--text-primary)]">{partnerEmail}</span> with the client or company name and contact details.
              </p>
            </div>
          </div>

          {/* Step 2 */}
          <div className="p-5 rounded-2xl bg-[var(--bg-app)] space-y-3 relative">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 font-black flex items-center justify-center text-sm">
              2
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
                <FontAwesomeIcon icon={faHandshake} className="w-3.5 h-3.5 text-amber-500" />
                Deal Confirmation
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Our team meets with them and completes onboarding. The discount applies <strong className="text-[var(--text-primary)] font-semibold">only once the client confirms and closes the deal</strong> with Amplio.
              </p>
            </div>
          </div>

          {/* Step 3 */}
          <div className="p-5 rounded-2xl bg-[var(--bg-app)] space-y-3 relative">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 font-black flex items-center justify-center text-sm">
              3
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
                <FontAwesomeIcon icon={faCoins} className="w-3.5 h-3.5 text-emerald-500" />
                Up to 25% Off Applied
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                As soon as their agreement is confirmed, up to <strong className="text-emerald-500 font-bold">25% discount is deducted directly</strong> from your upcoming monthly invoice bill.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Important Conditions Box */}
      <div className="p-5 rounded-2xl bg-[var(--bg-surface)] flex items-start gap-3.5 text-xs text-[var(--text-secondary)]">
        <FontAwesomeIcon icon={faInfoCircle} className="w-4 h-4 text-[var(--color-primary)] mt-0.5 shrink-0" />
        <div className="space-y-1 leading-relaxed">
          <span className="font-bold text-[var(--text-primary)] block">Referral Policy & Terms</span>
          <p>
            The referral discount applies exclusively to confirmed new client engagements. Make sure to notify us before or during their initial discovery call so your referral is recorded and credited to your account.
          </p>
        </div>
      </div>
    </div>
  );
}
