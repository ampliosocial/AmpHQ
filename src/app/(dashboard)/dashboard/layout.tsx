import { createClient } from '@/lib/supabase/server';
import { logoutAction } from '@/actions/auth';
import { LogOut, User } from 'lucide-react';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Extract username from internal email or raw username
  const rawEmail = user?.email || 'admin@feelzfilms.internal';
  const displayUsername = rawEmail.includes('@') ? rawEmail.split('@')[0] : rawEmail;

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)] flex flex-col selection:bg-white selection:text-black">
      {/* Top Monochrome Navigation Bar */}
      <nav className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] sticky top-0 z-40 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--border-strong)] text-[var(--bg-app)] flex items-center justify-center font-extrabold text-sm">
            G
          </div>
          <div>
            <div className="text-xs font-bold tracking-tight text-[var(--text-primary)]">
              Feelz Films CRM
            </div>
            <div className="text-[10.5px] font-mono text-[var(--text-secondary)]">
              Greenroom Multi-Tenant Hub
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-[var(--radius-md)] bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
            <User className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span className="font-semibold text-[var(--text-primary)]">@{displayUsername}</span>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-md)] bg-[var(--btn-secondary-bg)] hover:bg-[var(--btn-secondary-hover)] text-[var(--text-primary)] border border-[var(--btn-secondary-border)] text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </nav>

      {/* Main Workspace Body */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
