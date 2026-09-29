import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { ShieldCheck, Database, KeyRound, Sparkles } from 'lucide-react';

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Fetch tenant profile & agency details
  const { data: profile } = await supabase
    .from('profiles')
    .select('*, agencies(name)')
    .eq('id', user.id)
    .single();

  const agencyName = (profile?.agencies as { name?: string })?.name || 'Production Workspace';
  const userRole = profile?.role || 'agency_owner';

  return (
    <div className="space-y-6">
      <div className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-[var(--radius-xl)] p-6 sm:p-8">
        <div className="flex items-center gap-2 text-[var(--text-secondary)] font-mono text-xs mb-2">
          <ShieldCheck className="w-4 h-4 text-[var(--text-primary)]" />
          <span className="font-semibold uppercase tracking-wider">
            Workspace: {agencyName} &bull; {userRole}
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
          Agency Command Hub
        </h1>
        <p className="text-[var(--text-secondary)] text-xs sm:text-sm mt-1 max-w-xl">
          Logged in as <span className="font-mono text-[var(--text-primary)] font-semibold">{user.email}</span>. Data access is scoped to your agency tenant via Row Level Security (RLS).
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
          <div className="p-4 rounded-[var(--radius-lg)] bg-[var(--bg-app)] border border-[var(--border-subtle)] flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-[var(--text-primary)] mt-0.5 flex-none" />
            <div>
              <div className="text-xs font-bold text-[var(--text-primary)]">RBAC &amp; Claims</div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-mono">
                Role: {userRole}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-[var(--radius-lg)] bg-[var(--bg-app)] border border-[var(--border-subtle)] flex items-start gap-3">
            <Database className="w-5 h-5 text-[var(--text-primary)] mt-0.5 flex-none" />
            <div>
              <div className="text-xs font-bold text-[var(--text-primary)]">Tenant Isolation</div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-mono">
                {agencyName}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-[var(--radius-lg)] bg-[var(--bg-app)] border border-[var(--border-subtle)] flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-[var(--text-primary)] mt-0.5 flex-none" />
            <div>
              <div className="text-xs font-bold text-[var(--text-primary)]">Staging Engine</div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-mono">
                Change Request Queue
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
