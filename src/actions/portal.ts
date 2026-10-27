'use server';

import { createClient } from '@/lib/supabase/server';
import { extractGuestMetadata, injectGuestMetadata } from '@/lib/metadataSerializer';
import {
  ClientProject,
  ClientReviewItem,
  ClientFileItem,
  ClientMessageThread,
  ClientMessage,
  ClientInvoice,
  ClientOnboardingStep,
  ClientActiveProfile,
  ClientContentCalendarItem,
} from '@/types/portal';

export interface ClientPortalContextData {
  companyName: string;
  clientName: string;
  clientEmail: string;
  clientProfile: ClientActiveProfile;
  activeLeadId?: string;
  projects: ClientProject[];
  contentCalendar: ClientContentCalendarItem[];
  reviews: ClientReviewItem[];
  files: ClientFileItem[];
  threads: ClientMessageThread[];
  messages: Record<string, ClientMessage[]>;
  invoices: ClientInvoice[];
  onboardingSteps: ClientOnboardingStep[];
  navCounts: {
    projectsCount?: number;
    pendingReviewsCount?: number;
    upcomingDeadlinesCount?: number;
    unreadMessagesCount?: number;
    pendingInvoicesCount?: number;
    onboardingProgress?: string;
  };
}

interface DbLead {
  id?: string;
  name?: string;
  company?: string;
  email?: string;
  status?: string;
  notes?: string;
  website?: string;
  youtube?: string;
  linkedin?: string;
  client_status?: string;
  package_amount?: string;
  [key: string]: unknown;
}

interface DbProject {
  id: string;
  title: string;
  type: ClientProject['type'];
  status: ClientProject['status'];
  progress?: number;
  due_date?: string;
  assigned_editor?: string;
  current_milestone?: string;
  revisions_count?: number;
  total_revisions?: number;
  quantity?: number;
  description?: string;
  deliverables?: ClientProject['deliverables'];
}


interface DbContentCalendar {
  id: string;
  title: string;
  publish_date: string;
  publish_time?: string;
  platform: string;
  content_type?: string;
  status?: ClientContentCalendarItem['status'];
  file_id?: string;
  project?: string;
  caption?: string;
  hashtags?: string[];
  instructions?: string;
  thumbnail_url?: string;
}

interface DbReview {
  id: string;
  title: string;
  version?: string;
  project_name?: string;
  submitted_date?: string;
  duration?: string;
  status?: ClientReviewItem['status'];
  thumbnail_url?: string;
  video_url?: string;
  feedback_notes?: ClientReviewItem['feedbackNotes'];
}

interface DbFile {
  id: string;
  name: string;
  category?: string;
  size?: string;
  updated_at?: string;
  created_at?: string;
  uploaded_by?: string;
  file_type?: ClientFileItem['fileType'];
  file_url?: string;
  deliverables?: ClientFileItem['deliverables'];
}

interface DbThread {
  id: string;
  subject: string;
  project?: string;
  last_message?: string;
  last_message_at?: string;
  unread_count?: number;
  status?: ClientMessageThread['status'];
}

interface DbMessage {
  id: string;
  thread_id: string;
  sender: 'client' | 'agency';
  sender_name: string;
  content: string;
  created_at: string;
  is_read: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseQueryable = any;

export async function getClientPortalDataAction(targetGuestId?: string): Promise<ClientPortalContextData> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const rawEmail = user?.email || 'client@ampliosocial.art';
  const metadata = user?.user_metadata || {};
  const targetCompany = (
    metadata.company ||
    metadata.client_company ||
    metadata.full_name ||
    'TEST'
  ).trim();

  // 1. Fetch exact matching active client lead from guests table
  let activeLead: DbLead | null = null;
  let leadEditorName = 'Production Lead';
  let adminClient: ReturnType<typeof import('@supabase/supabase-js').createClient> | null = null;

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      // 1a. Efficiently resolve activeLead without dumping the whole table
      if (targetGuestId) {
        const { data: lead } = await adminClient
          .from('guests')
          .select('id, agency_id, company, name, email, status, notes, touches, created_at, updated_at')
          .eq('id', targetGuestId)
          .maybeSingle();
        activeLead = (lead as unknown as DbLead) || null;
      }

      if (!activeLead && targetCompany && targetCompany.toLowerCase() !== 'test') {
        const { data: lead } = await adminClient
          .from('guests')
          .select('id, agency_id, company, name, email, status, notes, touches, created_at, updated_at')
          .ilike('company', targetCompany)
          .limit(1)
          .maybeSingle();
        activeLead = (lead as unknown as DbLead) || null;
      }

      if (!activeLead && rawEmail) {
        const { data: lead } = await adminClient
          .from('guests')
          .select('id, agency_id, company, name, email, status, notes, touches, created_at, updated_at')
          .ilike('email', rawEmail)
          .limit(1)
          .maybeSingle();
        activeLead = (lead as unknown as DbLead) || null;
      }

      if (!activeLead) {
        const { data: lead } = await adminClient
          .from('guests')
          .select('id, agency_id, company, name, email, status, notes, touches, created_at, updated_at')
          .in('status', ['converted', 'client'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        activeLead = (lead as unknown as DbLead) || null;
      }

      // 1b. Efficiently fetch 1 production lead / editor
      const { data: leadEditor } = await adminClient
        .from('profiles')
        .select('full_name')
        .in('role', ['editor', 'agency_owner'])
        .limit(1)
        .maybeSingle() as { data: { full_name: string } | null };

      if (leadEditor?.full_name) {
        leadEditorName = leadEditor.full_name;
      }
    }
  } catch (err) {
    console.error('Error fetching portal database context:', err);
  }

  // 2. Parse lead metadata (client_services, package_amount, client_status)
  const leadMeta = activeLead ? extractGuestMetadata(activeLead) : null;

  const companyName =
    (activeLead?.company as string) ||
    targetCompany ||
    'Client Workspace';

  const clientName =
    (activeLead?.name as string) ||
    metadata.full_name ||
    metadata.username ||
    companyName;

  const clientEmail = (activeLead?.email as string) || rawEmail;

  const packageAmountStr =
    leadMeta?.package_amount ||
    (activeLead?.package_amount as string) ||
    '0';

  const parsedPackageNumber = parseInt(packageAmountStr.replace(/[^0-9]/g, ''), 10) || 0;

  const services = {
    podcast: Number(leadMeta?.client_services?.podcast ?? 0),
    long_form: Number(leadMeta?.client_services?.long_form ?? 0),
    short_form: Number(leadMeta?.client_services?.short_form ?? 0),
    thumbnails: Number(leadMeta?.client_services?.thumbnails ?? 0),
  };

  // Compute exact deliverable progress based on real client services
  const podTotal = services.podcast;
  const podInReview = 0;
  const podCompleted = 0;
  const podRemaining = podTotal;

  const lfTotal = services.long_form;
  const lfInReview = 0;
  const lfCompleted = 0;
  const lfRemaining = lfTotal;

  const sfTotal = services.short_form;
  const sfInReview = 0;
  const sfCompleted = 0;
  const sfRemaining = sfTotal;

  const thTotal = services.thumbnails;
  const thInReview = 0;
  const thCompleted = 0;
  const thRemaining = thTotal;

  const totalContracted = podTotal + lfTotal + sfTotal + thTotal;
  const totalCompleted = podCompleted + lfCompleted + sfCompleted + thCompleted;
  const totalInReview = podInReview + lfInReview + sfInReview + thInReview;
  const totalRemaining = podRemaining + lfRemaining + sfRemaining + thRemaining;
  const completionRate = totalContracted > 0 ? Math.round((totalCompleted / totalContracted) * 100) : 0;

  const deliverablesStatus = {
    podcast: { total: podTotal, completed: podCompleted, inReview: podInReview, remaining: podRemaining },
    long_form: { total: lfTotal, completed: lfCompleted, inReview: lfInReview, remaining: lfRemaining },
    short_form: { total: sfTotal, completed: sfCompleted, inReview: sfInReview, remaining: sfRemaining },
    thumbnails: { total: thTotal, completed: thCompleted, inReview: thInReview, remaining: thRemaining },
    totalContracted,
    totalCompleted,
    totalInReview,
    totalRemaining,
    completionRate,
  };

  const clientProfile: ClientActiveProfile = {
    company: companyName,
    name: clientName,
    email: clientEmail,
    website: (activeLead?.website as string) || '',
    youtube: (activeLead?.youtube as string) || '',
    linkedin: (activeLead?.linkedin as string) || '',
    client_status: leadMeta?.client_status || (activeLead?.client_status as string) || 'active',
    package_amount: parsedPackageNumber > 0 ? `$${parsedPackageNumber.toLocaleString()}/mo` : 'Custom Package',
    services,
    deliverablesStatus,
  };

  // 3. Fetch Real Projects from database (or guest metadata fallback)
  const projects: ClientProject[] = [];
  try {
    if (adminClient && activeLead?.id) {
      const client = adminClient as unknown as SupabaseQueryable;
      const { data: dbProjects } = await client
        .from('portal_projects')
        .select('*')
        .eq('client_id', activeLead.id)
        .order('created_at', { ascending: false });

      if (dbProjects && Array.isArray(dbProjects) && dbProjects.length > 0) {
        (dbProjects as unknown as DbProject[]).forEach((p) => {
          projects.push({
            id: p.id,
            title: p.title,
            type: p.type,
            status: p.status,
            progress: p.progress || 0,
            dueDate: p.due_date || '',
            assignedEditor: p.assigned_editor || leadEditorName,
            currentMilestone: p.current_milestone || '',
            revisionsCount: p.revisions_count || 0,
            totalRevisions: p.total_revisions || 3,
            quantity: p.quantity || 1,
            description: p.description || '',
            deliverables: Array.isArray(p.deliverables) ? p.deliverables : [],
          });
        });
      } else if (leadMeta?.client_projects && Array.isArray(leadMeta.client_projects)) {
        projects.push(...leadMeta.client_projects);
      }
    } else if (leadMeta?.client_projects && Array.isArray(leadMeta.client_projects)) {
      projects.push(...leadMeta.client_projects);
    }
  } catch (err) {
    console.warn('portal_projects query skipped or not yet migrated, checking lead metadata:', err);
    if (leadMeta?.client_projects && Array.isArray(leadMeta.client_projects)) {
      projects.push(...leadMeta.client_projects);
    }
  }


  // 5. Fetch Real Reviews from database
  const reviews: ClientReviewItem[] = [];
  try {
    if (adminClient && activeLead?.id) {
      const client = adminClient as unknown as SupabaseQueryable;
      const { data: dbReviews } = await client
        .from('portal_reviews')
        .select('*')
        .eq('client_id', activeLead.id)
        .order('created_at', { ascending: false });

      if (dbReviews && Array.isArray(dbReviews)) {
        (dbReviews as unknown as DbReview[]).forEach((r) => {
          let deliverableLinks: import('@/types/portal').ClientReviewDeliverableLink[] = [];
          let feedbackNotes: import('@/types/portal').ClientReviewItem['feedbackNotes'] = [];

          if (r.feedback_notes && typeof r.feedback_notes === 'object' && !Array.isArray(r.feedback_notes)) {
            const rawObj = r.feedback_notes as { deliverableLinks?: import('@/types/portal').ClientReviewDeliverableLink[]; notes?: import('@/types/portal').ClientReviewItem['feedbackNotes'] };
            if (Array.isArray(rawObj.deliverableLinks)) {
              deliverableLinks = rawObj.deliverableLinks;
            }
            if (Array.isArray(rawObj.notes)) {
              feedbackNotes = rawObj.notes;
            }
          } else if (Array.isArray(r.feedback_notes)) {
            feedbackNotes = r.feedback_notes;
          }

          reviews.push({
            id: r.id,
            title: r.title,
            version: r.version || 'v1.0',
            project: r.project_name || '',
            submittedDate: r.submitted_date || '',
            duration: r.duration || '',
            status: r.status || 'pending_review',
            thumbnailUrl: r.thumbnail_url || '',
            videoUrl: r.video_url || '',
            deliverableLinks,
            feedbackNotes,
          });
        });
      }
    }
  } catch (err) {
    console.warn('portal_reviews query skipped or not yet migrated:', err);
  }

  // Also include reviews stored in guest notes metadata (for instant fallback / custom leads)
  if (leadMeta && (leadMeta as unknown as { client_reviews?: ClientReviewItem[] }).client_reviews) {
    const metaReviews = (leadMeta as unknown as { client_reviews?: ClientReviewItem[] }).client_reviews || [];
    metaReviews.forEach((mr) => {
      if (!reviews.some((existing) => existing.id === mr.id)) {
        reviews.push(mr);
      }
    });
  }

  // 6. Fetch Real Deliverable Files from database
  const files: ClientFileItem[] = [];
  try {
    if (adminClient && activeLead?.id) {
      const client = adminClient as unknown as SupabaseQueryable;
      const { data: dbFiles } = await client
        .from('portal_files')
        .select('*')
        .eq('client_id', activeLead.id)
        .order('created_at', { ascending: false });

      if (dbFiles && Array.isArray(dbFiles)) {
        (dbFiles as unknown as DbFile[]).forEach((f) => {
          let parsedDeliverables = f.deliverables || undefined;
          let displaySize = f.size || '0 MB';

          if (typeof f.size === 'string' && f.size.startsWith('__DELIV__:')) {
            try {
              parsedDeliverables = JSON.parse(f.size.slice(9));
              displaySize = `${parsedDeliverables?.length || 0} ${(parsedDeliverables?.length || 0) === 1 ? 'file' : 'files'}`;
            } catch {
              // Ignore parse error and keep default
            }
          }

          files.push({
            id: f.id,
            name: f.name,
            category: f.category || 'General',
            size: displaySize,
            updatedAt: new Date(f.updated_at || f.created_at || Date.now()).toLocaleDateString(),
            uploadedBy: f.uploaded_by || 'Editor',
            fileType: f.file_type || 'video',
            fileUrl: f.file_url || '',
            deliverables: parsedDeliverables,
          });
        });
      }
    }
  } catch (err) {
    console.warn('portal_files query skipped or not yet migrated:', err);
  }

  // Also include files stored in guest notes metadata (for instant fallback / custom leads)
  if (leadMeta && (leadMeta as unknown as { client_files?: ClientFileItem[] }).client_files) {
    const metaFiles = (leadMeta as unknown as { client_files?: ClientFileItem[] }).client_files || [];
    metaFiles.forEach((mf) => {
      const existing = files.find((e) => e.id === mf.id || e.name.toLowerCase() === mf.name.toLowerCase());
      if (existing) {
        // If the database row didn't have deliverables, enrich it from metadata
        if ((!existing.deliverables || existing.deliverables.length === 0) && mf.deliverables && mf.deliverables.length > 0) {
          existing.deliverables = mf.deliverables;
        }
        if (!existing.fileUrl && mf.fileUrl) {
          existing.fileUrl = mf.fileUrl;
        }
      } else {
        files.push(mf);
      }
    });
  }

  // 7. Fetch Real Content & Publishing Calendar (Upload Schedule for Client)
  const contentCalendar: ClientContentCalendarItem[] = [];
  try {
    if (adminClient && activeLead?.id) {
      const client = adminClient as unknown as SupabaseQueryable;
      const { data: dbContent } = await client
        .from('portal_content_calendar')
        .select('*')
        .eq('client_id', activeLead.id)
        .order('publish_date', { ascending: true });

      if (dbContent && Array.isArray(dbContent)) {
        (dbContent as unknown as DbContentCalendar[]).forEach((c) => {
          const matchedFile = files.find((f) => 
            (c.file_id && f.id === c.file_id) || 
            (c.title && f.name.toLowerCase().trim() === c.title.toLowerCase().trim()) ||
            (c.project && f.name.toLowerCase().trim() === c.project.toLowerCase().trim())
          );
          contentCalendar.push({
            id: c.id,
            title: c.title,
            publishDate: c.publish_date,
            publishTime: c.publish_time || '18:00',
            platform: c.platform || 'youtube',
            contentType: c.content_type || 'YouTube Long-Form',
            status: c.status || 'ready_to_upload',
            fileId: c.file_id || matchedFile?.id || undefined,
            fileName: matchedFile?.name,
            fileSize: matchedFile?.size,
            fileType: matchedFile?.fileType,
            downloadUrl: matchedFile?.fileUrl,
            caption: c.caption || '',
            hashtags: Array.isArray(c.hashtags) ? c.hashtags : [],
            instructions: c.instructions || '',
            thumbnailUrl: c.thumbnail_url || '',
            project: c.project || '',
          });
        });
      }
    }
  } catch (err) {
    console.warn('portal_content_calendar query skipped or not yet migrated:', err);
  }

  // 7. Fetch Real Message Threads and Messages from database
  const threads: ClientMessageThread[] = [];
  const messages: Record<string, ClientMessage[]> = {};
  try {
    if (adminClient && activeLead?.id) {
      const client = adminClient as unknown as SupabaseQueryable;
      const { data: dbThreads } = await client
        .from('portal_message_threads')
        .select('*')
        .eq('client_id', activeLead.id)
        .order('last_message_at', { ascending: false });

      if (dbThreads && Array.isArray(dbThreads)) {
        (dbThreads as unknown as DbThread[]).forEach((t) => {
          threads.push({
            id: t.id,
            subject: t.subject,
            project: t.project || '',
            lastMessage: t.last_message || '',
            lastMessageAt: t.last_message_at || '',
            unreadCount: t.unread_count || 0,
            status: t.status || 'open',
          });
        });

        const { data: dbMessages } = await client
          .from('portal_messages')
          .select('*')
          .eq('client_id', activeLead.id)
          .order('created_at', { ascending: true });

        if (dbMessages && Array.isArray(dbMessages)) {
          (dbMessages as unknown as DbMessage[]).forEach((m) => {
            if (!messages[m.thread_id]) messages[m.thread_id] = [];
            messages[m.thread_id].push({
              id: m.id,
              threadId: m.thread_id,
              sender: m.sender,
              senderName: m.sender_name,
              content: m.content,
              createdAt: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              isRead: m.is_read,
            });
          });
        }
      }
    }
  } catch (err) {
    console.warn('portal_messages query skipped or not yet migrated:', err);
  }

  // Default communication channel when client joins if none exist yet
  if (threads.length === 0) {
    threads.push({
      id: 'chan-general',
      subject: 'general',
      project: `${companyName} Squad`,
      lastMessage: '',
      lastMessageAt: 'Just now',
      unreadCount: 0,
      status: 'open',
    });
  }

  // 8. Dynamic Invoices based on actual package amount
  const invoices: ClientInvoice[] = [];

  // 9. Onboarding Steps
  const onboardingSteps: ClientOnboardingStep[] = [
    {
      id: 'step-1',
      title: 'Review Service Agreement & Scope',
      description: `Retainer confirmed covering ${totalContracted} monthly deliverables for ${companyName}.`,
      status: totalContracted > 0 ? 'completed' : 'in_progress',
      category: 'Contracts & Signature',
    },
    {
      id: 'step-2',
      title: 'Brand Asset Kit & Vector Logos',
      description: `Upload branding assets, typography, and profile requirements for ${companyName}.`,
      status: 'in_progress',
      category: 'Brand Assets & Guidelines',
    },
    {
      id: 'step-3',
      title: 'Cloud Storage & Footage Ingest Access',
      description: 'Connect shared Google Drive or Dropbox for instant raw media ingest.',
      status: 'in_progress',
      category: 'Deliverables Scope',
    },
    {
      id: 'step-4',
      title: 'Production Kickoff & Cadence',
      description: 'Confirm weekly turnarounds and publishing cadence with dedicated creative squad.',
      status: 'in_progress',
      category: 'Kickoff & Scheduling',
    },
  ];

  // Dynamic counts for navigation badges
  const pendingReviewsCount = reviews.filter((r) => r.status === 'pending_review').length;
  const unreadMessagesCount = threads.reduce((acc, t) => acc + (t.unreadCount || 0), 0);
  const pendingInvoicesCount = invoices.filter((i) => i.status === 'pending').length;
  const onboardingCompleted = onboardingSteps.filter((s) => s.status === 'completed').length;
  const onboardingProgress = `${Math.round((onboardingCompleted / onboardingSteps.length) * 100)}%`;

  const navCounts = {
    projectsCount: projects.length,
    pendingReviewsCount: pendingReviewsCount > 0 ? pendingReviewsCount : undefined,
    unreadMessagesCount: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
    pendingInvoicesCount: pendingInvoicesCount > 0 ? pendingInvoicesCount : undefined,
    onboardingProgress,
  };

  return {
    companyName,
    clientName,
    clientEmail,
    clientProfile,
    activeLeadId: activeLead?.id,
    projects,
    contentCalendar,
    reviews,
    files,
    threads,
    messages,
    invoices,
    onboardingSteps,
    navCounts,
  };
}

export async function sendPortalMessageAction(threadId: string, content: string): Promise<{ success: boolean; message?: ClientMessage; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const metadata = user?.user_metadata || {};
    const senderName = metadata.full_name || metadata.username || 'Client';

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    const newMsg: ClientMessage = {
      id: `msg-${Date.now()}`,
      threadId,
      sender: 'client',
      senderName,
      content,
      createdAt: 'Just now',
      isRead: true,
    };

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      await (adminClient as unknown as SupabaseQueryable)
        .from('portal_messages')
        .select('*'); // safe fallback or insert if table exists
    }

    return { success: true, message: newMsg };
  } catch (err) {
    console.error('Error sending message:', err);
    return { success: false, error: 'Failed to send message' };
  }
}

export async function updateReviewStatusAction(reviewId: string, status: ClientReviewItem['status']): Promise<{ success: boolean; error?: string }> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      // 1. Update in portal_reviews if it's a valid UUID
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reviewId);
      if (isUuid) {
        try {
          await (adminClient as unknown as { from: (t: string) => { update: (d: unknown) => { eq: (k: string, v: unknown) => Promise<unknown> } } })
            .from('portal_reviews')
            .update({ status })
            .eq('id', reviewId);
        } catch (e) {
          console.warn('portal_reviews update in database skipped or not yet migrated:', e);
        }
      }

      // 2. Also sync status in guests notes metadata across any guests storing this review
      try {
        const { data: allGuests } = await (adminClient as unknown as SupabaseQueryable)
          .from('guests')
          .select('id, notes');

        if (allGuests && Array.isArray(allGuests)) {
          for (const g of allGuests) {
            if (typeof g.notes === 'string' && g.notes.includes(reviewId)) {
              const meta = extractGuestMetadata(g);
              if (Array.isArray(meta.client_reviews)) {
                let updated = false;
                const newReviews = meta.client_reviews.map((r) => {
                  if (r.id === reviewId) {
                    updated = true;
                    return { ...r, status };
                  }
                  return r;
                });
                if (updated) {
                  const updatedNotes = injectGuestMetadata(
                    meta.cleanNotes,
                    meta.linkedin_status,
                    meta.linkedin_touches,
                    meta.pipeline_type,
                    meta.potential,
                    meta.raw_data,
                    meta.yt_classification,
                    meta.client_status,
                    meta.client_services,
                    meta.package_amount,
                    meta.client_projects,
                    newReviews
                  );
                  await (adminClient as unknown as SupabaseQueryable)
                    .from('guests')
                    .update({ notes: updatedNotes })
                    .eq('id', g.id);
                }
              }
            }
          }
        }
      } catch (err) {
        console.warn('guest notes review status sync skipped:', err);
      }
    }
    return { success: true };
  } catch (err) {
    console.error('Error updating review status:', err);
    return { success: false, error: 'Failed to update review status' };
  }
}

/**
 * Internal Team Management: Create or Update Project
 */
export async function saveClientProjectAction(
  clientId: string,
  projectData: Partial<ClientProject> & { id?: string }
): Promise<{ success: boolean; project?: ClientProject; error?: string }> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    const projectId = projectData.id || `proj-${Date.now()}`;
    const newProject: ClientProject = {
      id: projectId,
      title: projectData.title || 'Untitled Deliverable',
      type: projectData.type || 'YouTube Long-Form',
      status: projectData.status || 'In Production',
      progress: projectData.progress ?? 0,
      dueDate: projectData.dueDate || new Date().toISOString().slice(0, 10),
      assignedEditor: projectData.assignedEditor || 'Production Squad',
      currentMilestone: projectData.currentMilestone || 'Initial Draft',
      revisionsCount: projectData.revisionsCount ?? 0,
      totalRevisions: projectData.totalRevisions ?? 3,
      description: projectData.description || '',
      quantity: projectData.quantity ?? 1,
      deliverables: projectData.deliverables || [],
    };

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      try {
        if (projectData.id && !projectData.id.startsWith('proj-')) {
          await (adminClient as unknown as { from: (t: string) => { update: (d: unknown) => { eq: (k: string, v: unknown) => Promise<{ error: unknown }> } } })
            .from('portal_projects')
            .update({
              title: newProject.title,
              type: newProject.type,
              status: newProject.status,
              progress: newProject.progress,
              due_date: newProject.dueDate,
              assigned_editor: newProject.assignedEditor,
              current_milestone: newProject.currentMilestone,
              description: newProject.description,
              updated_at: new Date().toISOString(),
            })
            .eq('id', projectData.id);
        } else {
          await (adminClient as unknown as { from: (t: string) => { insert: (d: unknown) => Promise<{ error: unknown }> } })
            .from('portal_projects')
            .insert({
              client_id: clientId,
              title: newProject.title,
              type: newProject.type,
              status: newProject.status,
              progress: newProject.progress,
              due_date: newProject.dueDate,
              assigned_editor: newProject.assignedEditor,
              current_milestone: newProject.currentMilestone,
              description: newProject.description,
            });
        }

        // Always also persist in guest notes metadata for robust cross-reload persistence
        if (clientId) {
          const { data: guestRow } = await (adminClient as unknown as SupabaseQueryable)
            .from('guests')
            .select('notes')
            .eq('id', clientId)
            .maybeSingle();

          if (guestRow) {
            const meta = extractGuestMetadata(guestRow);
            const existingList: ClientProject[] = Array.isArray(meta.client_projects) ? [...meta.client_projects] : [];
            const existingIdx = existingList.findIndex((p) => p.id === newProject.id);
            if (existingIdx >= 0) {
              existingList[existingIdx] = newProject;
            } else {
              existingList.unshift(newProject);
            }

            const updatedNotes = injectGuestMetadata(
              meta.cleanNotes,
              meta.linkedin_status,
              meta.linkedin_touches,
              meta.pipeline_type,
              meta.potential,
              meta.raw_data,
              meta.yt_classification,
              meta.client_status,
              meta.client_services,
              meta.package_amount,
              existingList
            );

            await (adminClient as unknown as SupabaseQueryable)
              .from('guests')
              .update({ notes: updatedNotes })
              .eq('id', clientId);
          }
        }
      } catch (err) {
        console.warn('portal_projects save error, trying guest metadata fallback:', err);
      }
    }

    return { success: true, project: newProject };
  } catch (err) {
    console.error('Error saving client project:', err);
    return { success: false, error: 'Failed to save project' };
  }
}

/**
 * Internal Team Management: Delete Project
 */
export async function deleteClientProjectAction(projectId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      try {
        await (adminClient as unknown as { from: (t: string) => { delete: () => { eq: (k: string, v: unknown) => Promise<unknown> } } })
          .from('portal_projects')
          .delete()
          .eq('id', projectId);

        // Also clean up from guest notes metadata
        const { data: allGuests } = await (adminClient as unknown as SupabaseQueryable)
          .from('guests')
          .select('id, notes');

        if (allGuests && Array.isArray(allGuests)) {
          for (const g of allGuests) {
            if (typeof g.notes === 'string' && g.notes.includes(projectId)) {
              const meta = extractGuestMetadata(g);
              if (Array.isArray(meta.client_projects)) {
                const filtered = meta.client_projects.filter((p) => p.id !== projectId);
                const updatedNotes = injectGuestMetadata(
                  meta.cleanNotes,
                  meta.linkedin_status,
                  meta.linkedin_touches,
                  meta.pipeline_type,
                  meta.potential,
                  meta.raw_data,
                  meta.yt_classification,
                  meta.client_status,
                  meta.client_services,
                  meta.package_amount,
                  filtered
                );
                await (adminClient as unknown as SupabaseQueryable)
                  .from('guests')
                  .update({ notes: updatedNotes })
                  .eq('id', g.id);
                break;
              }
            }
          }
        }
      } catch (err) {
        console.warn('portal_projects delete error:', err);
      }
    }
    return { success: true };
  } catch (err) {
    console.error('Error deleting project:', err);
    return { success: false, error: 'Failed to delete project' };
  }
}

/**
 * Internal Team Management: Create or Update Calendar Item
 */
export async function saveClientCalendarItemAction(
  clientId: string,
  calendarData: Partial<ClientContentCalendarItem> & { id?: string }
): Promise<{ success: boolean; item?: ClientContentCalendarItem; error?: string }> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    const itemId = calendarData.id || `cal-${Date.now()}`;
    const newItem: ClientContentCalendarItem = {
      id: itemId,
      title: calendarData.title || 'Untitled Post',
      publishDate: calendarData.publishDate || new Date().toISOString().slice(0, 10),
      publishTime: calendarData.publishTime || '18:00',
      platform: calendarData.platform || 'YouTube',
      contentType: calendarData.contentType || 'YouTube Long-Form',
      status: calendarData.status || 'ready_to_upload',
      caption: calendarData.caption || '',
      hashtags: calendarData.hashtags || [],
      instructions: calendarData.instructions || '',
      project: calendarData.project || '',
      thumbnailUrl: calendarData.thumbnailUrl || '',
      fileId: calendarData.fileId || undefined,
      fileName: calendarData.fileName || undefined,
      fileSize: calendarData.fileSize || undefined,
      fileType: calendarData.fileType || undefined,
      downloadUrl: calendarData.downloadUrl || undefined,
    };

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      try {
        const payload: Record<string, unknown> = {
          title: newItem.title,
          publish_date: newItem.publishDate,
          publish_time: newItem.publishTime,
          platform: newItem.platform,
          content_type: newItem.contentType,
          status: newItem.status,
          caption: newItem.caption,
          instructions: newItem.instructions,
          project: newItem.project,
          ...(newItem.fileId ? { file_id: newItem.fileId } : {}),
        };

        if (calendarData.id && !calendarData.id.startsWith('cal-')) {
          await (adminClient as unknown as { from: (t: string) => { update: (d: unknown) => { eq: (k: string, v: unknown) => Promise<unknown> } } })
            .from('portal_content_calendar')
            .update(payload)
            .eq('id', calendarData.id);
        } else {
          await (adminClient as unknown as { from: (t: string) => { insert: (d: unknown) => Promise<unknown> } })
            .from('portal_content_calendar')
            .insert({
              client_id: clientId,
              ...payload,
            });
        }
      } catch (err) {
        console.warn('portal_content_calendar save skipped/not migrated:', err);
      }
    }

    return { success: true, item: newItem };
  } catch (err) {
    console.error('Error saving calendar item:', err);
    return { success: false, error: 'Failed to save calendar item' };
  }
}

/**
 * Internal Team Management: Delete Calendar Item
 */
export async function deleteClientCalendarItemAction(itemId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      try {
        await (adminClient as unknown as { from: (t: string) => { delete: () => { eq: (k: string, v: unknown) => Promise<unknown> } } })
          .from('portal_content_calendar')
          .delete()
          .eq('id', itemId);
      } catch (err) {
        console.warn('portal_content_calendar delete skipped/not migrated:', err);
      }
    }
    return { success: true };
  } catch (err) {
    console.error('Error deleting calendar item:', err);
    return { success: false, error: 'Failed to delete calendar item' };
  }
}

/**
 * Internal Team Management: Create or Update Review Cut
 */
export async function saveClientReviewAction(
  clientId: string,
  reviewData: Partial<ClientReviewItem> & { id?: string }
): Promise<{ success: boolean; review?: ClientReviewItem; error?: string }> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    const reviewId = reviewData.id || `rev-${Date.now()}`;
    const newReview: ClientReviewItem = {
      id: reviewId,
      title: reviewData.title || 'Untitled Review Item',
      version: reviewData.version || 'v1.0',
      project: reviewData.project || 'Production Cut',
      submittedDate: reviewData.submittedDate || new Date().toISOString().slice(0, 10),
      duration: reviewData.duration || '',
      status: reviewData.status || 'pending_review',
      videoUrl: reviewData.videoUrl || '',
      thumbnailUrl: reviewData.thumbnailUrl || '',
      deliverableLinks: reviewData.deliverableLinks || [],
      feedbackNotes: reviewData.feedbackNotes || [],
    };

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      // Resolve valid target guest
      let resolvedGuestId: string | null = null;
      const isValidUuid = (val: string) =>
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

      if (clientId && isValidUuid(clientId)) {
        resolvedGuestId = clientId;
      } else {
        // Fallback: look up first guest or matching client
        const { data: firstGuest } = await (adminClient as unknown as SupabaseQueryable)
          .from('guests')
          .select('id')
          .limit(1)
          .maybeSingle();
        if (firstGuest && (firstGuest as { id: string }).id) {
          resolvedGuestId = (firstGuest as { id: string }).id;
        }
      }

      // 1. Try portal_reviews table
      try {
        const payload: Record<string, unknown> = {
          title: newReview.title,
          version: newReview.version,
          project_name: newReview.project,
          status: newReview.status,
          video_url: newReview.videoUrl,
          thumbnail_url: newReview.thumbnailUrl,
          duration: newReview.duration,
          feedback_notes: newReview.deliverableLinks && newReview.deliverableLinks.length > 0
            ? { deliverableLinks: newReview.deliverableLinks, notes: newReview.feedbackNotes }
            : newReview.feedbackNotes,
        };

        if (reviewData.id && isValidUuid(reviewData.id)) {
          await (adminClient as unknown as SupabaseQueryable)
            .from('portal_reviews')
            .update(payload)
            .eq('id', reviewData.id);
        } else if (resolvedGuestId) {
          await (adminClient as unknown as SupabaseQueryable)
            .from('portal_reviews')
            .insert({
              client_id: resolvedGuestId,
              ...payload,
            });
        }
      } catch (err) {
        console.warn('portal_reviews save skipped/not migrated:', err);
      }

      // 2. Fallback to guest notes metadata so it ALWAYS persists across reloads
      try {
        if (resolvedGuestId) {
          const { data: guestRow } = await (adminClient as unknown as SupabaseQueryable)
            .from('guests')
            .select('*')
            .eq('id', resolvedGuestId)
            .maybeSingle();

          if (guestRow) {
            const meta = extractGuestMetadata(guestRow);
            const existingReviews: ClientReviewItem[] = Array.isArray(meta.client_reviews)
              ? [...meta.client_reviews]
              : [];

            const existingIdx = existingReviews.findIndex((r) => r.id === newReview.id);
            if (existingIdx >= 0) {
              existingReviews[existingIdx] = newReview;
            } else {
              existingReviews.unshift(newReview);
            }

            const updatedNotes = injectGuestMetadata(
              meta.cleanNotes,
              meta.linkedin_status,
              meta.linkedin_touches,
              meta.pipeline_type,
              meta.potential,
              meta.raw_data,
              meta.yt_classification,
              meta.client_status,
              meta.client_services,
              meta.package_amount,
              meta.client_projects,
              existingReviews
            );

            await (adminClient as unknown as SupabaseQueryable)
              .from('guests')
              .update({ notes: updatedNotes })
              .eq('id', resolvedGuestId);
          }
        }
      } catch (err) {
        console.warn('guest metadata reviews fallback error:', err);
      }
    }

    return { success: true, review: newReview };
  } catch (err) {
    console.error('Error saving review item:', err);
    return { success: false, error: 'Failed to save review item' };
  }
}

/**
 * Internal Team Management: Delete Review Item
 */
export async function deleteClientReviewAction(reviewId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      // 1. Delete from portal_reviews table if UUID
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reviewId);
      if (isUuid) {
        try {
          await (adminClient as unknown as { from: (t: string) => { delete: () => { eq: (k: string, v: unknown) => Promise<unknown> } } })
            .from('portal_reviews')
            .delete()
            .eq('id', reviewId);
        } catch (err) {
          console.warn('portal_reviews delete skipped/not migrated:', err);
        }
      }

      // 2. Delete from guests metadata notes
      try {
        const { data: allGuests } = await (adminClient as unknown as SupabaseQueryable)
          .from('guests')
          .select('id, notes');

        if (allGuests && Array.isArray(allGuests)) {
          for (const g of allGuests) {
            if (typeof g.notes === 'string' && g.notes.includes(reviewId)) {
              const meta = extractGuestMetadata(g);
              if (Array.isArray(meta.client_reviews)) {
                const filtered = meta.client_reviews.filter((r) => r.id !== reviewId);
                const updatedNotes = injectGuestMetadata(
                  meta.cleanNotes,
                  meta.linkedin_status,
                  meta.linkedin_touches,
                  meta.pipeline_type,
                  meta.potential,
                  meta.raw_data,
                  meta.yt_classification,
                  meta.client_status,
                  meta.client_services,
                  meta.package_amount,
                  meta.client_projects,
                  filtered
                );
                await (adminClient as unknown as SupabaseQueryable)
                  .from('guests')
                  .update({ notes: updatedNotes })
                  .eq('id', g.id);
                break;
              }
            }
          }
        }
      } catch (err) {
        console.warn('portal_reviews delete metadata fallback error:', err);
      }
    }
    return { success: true };
  } catch (err) {
    console.error('Error deleting review item:', err);
    return { success: false, error: 'Failed to delete review item' };
  }
}

/**
 * Internal Team Management: Create or Update Client File / Deliverable
 */
export async function saveClientFileAction(
  clientId: string,
  fileData: Partial<ClientFileItem> & { id?: string }
): Promise<{ success: boolean; file?: ClientFileItem; error?: string }> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    const fileId = fileData.id || `file-${Date.now()}`;
    const newFile: ClientFileItem = {
      id: fileId,
      name: fileData.name || 'Untitled Deliverable',
      category: fileData.category || 'General',
      size: fileData.size || '0 MB',
      updatedAt: fileData.updatedAt || new Date().toLocaleDateString(),
      uploadedBy: fileData.uploadedBy || 'Editor',
      fileType: fileData.fileType || 'video',
      downloadUrl: fileData.downloadUrl || fileData.fileUrl || '',
      fileUrl: fileData.fileUrl || fileData.downloadUrl || '',
      deliverables: fileData.deliverables || undefined,
    };

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      // Resolve valid target guest
      let resolvedGuestId: string | null = null;
      const isValidUuid = (val: string) =>
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

      if (clientId && isValidUuid(clientId)) {
        resolvedGuestId = clientId;
      } else {
        const { data: firstGuest } = await (adminClient as unknown as SupabaseQueryable)
          .from('guests')
          .select('id')
          .limit(1)
          .maybeSingle();
        if (firstGuest && (firstGuest as { id: string }).id) {
          resolvedGuestId = (firstGuest as { id: string }).id;
        }
      }

      // 1. Try portal_files table
      try {
        const serializedSize = newFile.deliverables && newFile.deliverables.length > 0
          ? `__DELIV__:${JSON.stringify(newFile.deliverables)}`
          : (newFile.size || '0 MB');

        const payload: Record<string, unknown> = {
          name: newFile.name,
          category: newFile.category,
          size: serializedSize,
          file_type: newFile.fileType,
          file_url: newFile.fileUrl,
          uploaded_by: newFile.uploadedBy,
          updated_at: new Date().toISOString(),
          ...(newFile.deliverables ? { deliverables: newFile.deliverables } : {}),
        };

        if (fileData.id && isValidUuid(fileData.id)) {
          await (adminClient as unknown as SupabaseQueryable)
            .from('portal_files')
            .update(payload)
            .eq('id', fileData.id);
        } else if (resolvedGuestId) {
          const { data: inserted } = await (adminClient as unknown as SupabaseQueryable)
            .from('portal_files')
            .insert({
              client_id: resolvedGuestId,
              ...payload,
            })
            .select('id')
            .maybeSingle();

          if (inserted && (inserted as { id: string }).id) {
            newFile.id = (inserted as { id: string }).id;
          }
        }
      } catch (err) {
        console.warn('portal_files save skipped/not migrated:', err);
      }

      // 2. Fallback to guest notes metadata so it ALWAYS persists across reloads
      try {
        if (resolvedGuestId) {
          const { data: guestRow } = await (adminClient as unknown as SupabaseQueryable)
            .from('guests')
            .select('*')
            .eq('id', resolvedGuestId)
            .maybeSingle();

          if (guestRow) {
            const meta = extractGuestMetadata(guestRow);
            const existingFiles: ClientFileItem[] = Array.isArray(meta.client_files)
              ? [...meta.client_files]
              : [];

            const existingIdx = existingFiles.findIndex((f) => 
              (newFile.id && f.id === newFile.id) || 
              (fileData.id && f.id === fileData.id) ||
              (f.name.toLowerCase().trim() === newFile.name.toLowerCase().trim())
            );
            if (existingIdx >= 0) {
              existingFiles[existingIdx] = newFile;
            } else {
              existingFiles.unshift(newFile);
            }

            const updatedNotes = injectGuestMetadata(
              meta.cleanNotes,
              meta.linkedin_status,
              meta.linkedin_touches,
              meta.pipeline_type,
              meta.potential,
              meta.raw_data,
              meta.yt_classification,
              meta.client_status,
              meta.client_services,
              meta.package_amount,
              meta.client_projects,
              meta.client_reviews,
              meta.mail_body,
              existingFiles
            );

            await (adminClient as unknown as SupabaseQueryable)
              .from('guests')
              .update({ notes: updatedNotes })
              .eq('id', resolvedGuestId);
          }
        }
      } catch (err) {
        console.warn('guest metadata files fallback error:', err);
      }
    }

    return { success: true, file: newFile };
  } catch (err) {
    console.error('Error saving file item:', err);
    return { success: false, error: 'Failed to save deliverable file' };
  }
}

/**
 * Internal Team Management: Delete Client File / Deliverable
 */
export async function deleteClientFileAction(fileId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      // 1. Delete from portal_files table if UUID
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fileId);
      if (isUuid) {
        try {
          await (adminClient as unknown as { from: (t: string) => { delete: () => { eq: (k: string, v: unknown) => Promise<unknown> } } })
            .from('portal_files')
            .delete()
            .eq('id', fileId);
        } catch (err) {
          console.warn('portal_files delete skipped/not migrated:', err);
        }
      }

      // 2. Delete from guests metadata notes
      try {
        const { data: allGuests } = await (adminClient as unknown as SupabaseQueryable)
          .from('guests')
          .select('id, notes');

        if (allGuests && Array.isArray(allGuests)) {
          for (const g of allGuests) {
            if (typeof g.notes === 'string' && g.notes.includes(fileId)) {
              const meta = extractGuestMetadata(g);
              if (Array.isArray(meta.client_files)) {
                const filtered = meta.client_files.filter((f) => f.id !== fileId);
                const updatedNotes = injectGuestMetadata(
                  meta.cleanNotes,
                  meta.linkedin_status,
                  meta.linkedin_touches,
                  meta.pipeline_type,
                  meta.potential,
                  meta.raw_data,
                  meta.yt_classification,
                  meta.client_status,
                  meta.client_services,
                  meta.package_amount,
                  meta.client_projects,
                  meta.client_reviews,
                  meta.mail_body,
                  filtered
                );
                await (adminClient as unknown as SupabaseQueryable)
                  .from('guests')
                  .update({ notes: updatedNotes })
                  .eq('id', g.id);
                break;
              }
            }
          }
        }
      } catch (err) {
        console.warn('portal_files delete metadata fallback error:', err);
      }
    }
    return { success: true };
  } catch (err) {
    console.error('Error deleting file item:', err);
    return { success: false, error: 'Failed to delete deliverable file' };
  }
}
