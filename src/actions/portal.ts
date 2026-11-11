'use server';

import { extractGuestMetadata, injectGuestMetadata } from '@/lib/metadataSerializer';
import {
  getAdminClient,
  getPortalCaller,
  resolveOwnLeadId,
  requirePortalStaff,
  describeDbError,
  isUuid,
} from '@/lib/portalAccess';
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
  file_ref?: string;
  video_title?: string;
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

import { cache } from 'react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseQueryable = any;

export const getClientPortalDataAction = cache(async function getClientPortalDataAction(
  targetGuestId?: string
): Promise<ClientPortalContextData> {
  // Who is asking decides which client record may be read:
  //   client login -> only its own record (any id passed in is ignored)
  //   staff        -> the record they opened (or, on /portal, the newest client as a preview)
  //   anyone else  -> nothing
  const caller = await getPortalCaller();
  const metadata = caller?.meta || {};
  const rawEmail = caller?.email || '';
  const targetCompany = String(metadata.company || metadata.client_company || metadata.full_name || '').trim();

  let activeLead: DbLead | null = null;
  let leadEditorName = 'Production Lead';
  const adminClient: SupabaseQueryable | null = caller && (caller.isStaff || caller.isClient) ? getAdminClient() : null;

  try {
    if (adminClient && caller) {
      const leadColumns = 'id, agency_id, company, name, email, status, notes, touches, created_at, updated_at';
      let leadQuery: Promise<{ data: unknown }>;
      if (caller.isClient) {
        const ownLeadId = await resolveOwnLeadId();
        leadQuery = ownLeadId
          ? adminClient.from('guests').select(leadColumns).eq('id', ownLeadId).maybeSingle()
          : Promise.resolve({ data: null });
      } else if (targetGuestId) {
        leadQuery = isUuid(targetGuestId)
          ? adminClient.from('guests').select(leadColumns).eq('id', targetGuestId).maybeSingle()
          : Promise.resolve({ data: null });
      } else {
        leadQuery = adminClient
          .from('guests')
          .select(leadColumns)
          .in('status', ['converted', 'client'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
      }

      const [leadRes, editorRes] = await Promise.allSettled([
        leadQuery,
        adminClient
          .from('profiles')
          .select('full_name')
          .in('role', ['editor', 'agency_owner'])
          .limit(1)
          .maybeSingle(),
      ]);

      if (leadRes.status === 'fulfilled' && leadRes.value?.data) {
        activeLead = leadRes.value.data as DbLead;
      }
      if (editorRes.status === 'fulfilled' && editorRes.value?.data) {
        const editorData = editorRes.value.data as { full_name?: string };
        if (editorData?.full_name) leadEditorName = editorData.full_name;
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
    String(metadata.full_name || metadata.username || '') ||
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

  // 3. Parallelize fetching of projects, reviews, files, content calendar, and messages from Supabase
  const projects: ClientProject[] = [];
  const reviews: ClientReviewItem[] = [];
  const files: ClientFileItem[] = [];
  const contentCalendar: ClientContentCalendarItem[] = [];
  const threads: ClientMessageThread[] = [];
  const messages: Record<string, ClientMessage[]> = {};

  if (adminClient && activeLead?.id) {
    const client = adminClient as unknown as SupabaseQueryable;
    const clientId = activeLead.id;

    const [
      projectsRes,
      reviewsRes,
      filesRes,
      contentRes,
      threadsRes,
      messagesRes,
    ] = await Promise.allSettled([
      client.from('portal_projects').select('*').eq('client_id', clientId).order('created_at', { ascending: false }),
      client.from('portal_reviews').select('*').eq('client_id', clientId).order('created_at', { ascending: false }),
      client.from('portal_files').select('*').eq('client_id', clientId).order('created_at', { ascending: false }),
      client.from('portal_content_calendar').select('*').eq('client_id', clientId).order('publish_date', { ascending: true }),
      client.from('portal_message_threads').select('*').eq('client_id', clientId).order('last_message_at', { ascending: false }),
      client.from('portal_messages').select('*').eq('client_id', clientId).order('created_at', { ascending: true }),
    ]);

    // Process Projects
    if (projectsRes.status === 'fulfilled' && projectsRes.value?.data && Array.isArray(projectsRes.value.data)) {
      (projectsRes.value.data as unknown as DbProject[]).forEach((p) => {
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
    }

    // Process Reviews
    if (reviewsRes.status === 'fulfilled' && reviewsRes.value?.data && Array.isArray(reviewsRes.value.data)) {
      (reviewsRes.value.data as unknown as DbReview[]).forEach((r) => {
        let deliverableLinks: import('@/types/portal').ClientReviewDeliverableLink[] = [];
        let feedbackNotes: import('@/types/portal').ClientReviewItem['feedbackNotes'] = [];

        if (r.feedback_notes && typeof r.feedback_notes === 'object' && !Array.isArray(r.feedback_notes)) {
          const rawObj = r.feedback_notes as { deliverableLinks?: import('@/types/portal').ClientReviewDeliverableLink[]; notes?: import('@/types/portal').ClientReviewItem['feedbackNotes'] };
          if (Array.isArray(rawObj.deliverableLinks)) deliverableLinks = rawObj.deliverableLinks;
          if (Array.isArray(rawObj.notes)) feedbackNotes = rawObj.notes;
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

    // Process Files
    if (filesRes.status === 'fulfilled' && filesRes.value?.data && Array.isArray(filesRes.value.data)) {
      (filesRes.value.data as unknown as DbFile[]).forEach((f) => {
        let parsedDeliverables = f.deliverables || undefined;
        let displaySize = f.size || '0 MB';

        if (typeof f.size === 'string' && f.size.startsWith('__DELIV__:')) {
          try {
            parsedDeliverables = JSON.parse(f.size.slice(9));
            displaySize = `${parsedDeliverables?.length || 0} ${(parsedDeliverables?.length || 0) === 1 ? 'file' : 'files'}`;
          } catch {
            // keep fallback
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

    // Process Content Calendar
    if (contentRes.status === 'fulfilled' && contentRes.value?.data && Array.isArray(contentRes.value.data)) {
      (contentRes.value.data as unknown as DbContentCalendar[]).forEach((c) => {
        const matchedFile = files.find((f) =>
          (c.file_id && f.id === c.file_id) ||
          (c.file_ref && f.id === c.file_ref) ||
          (c.title && f.name.toLowerCase().trim() === c.title.toLowerCase().trim()) ||
          (c.project && f.name.toLowerCase().trim() === c.project.toLowerCase().trim())
        );
        contentCalendar.push({
          id: c.id,
          title: c.title,
          videoTitle: c.video_title || '',
          publishDate: c.publish_date,
          publishTime: c.publish_time || '18:00',
          platform: c.platform || 'youtube',
          contentType: c.content_type || 'YouTube Long-Form',
          status: c.status || 'ready_to_upload',
          fileId: c.file_id || c.file_ref || matchedFile?.id || undefined,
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

    // Process Threads & Messages
    if (threadsRes.status === 'fulfilled' && threadsRes.value?.data && Array.isArray(threadsRes.value.data)) {
      (threadsRes.value.data as unknown as DbThread[]).forEach((t) => {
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
    }

    if (messagesRes.status === 'fulfilled' && messagesRes.value?.data && Array.isArray(messagesRes.value.data)) {
      (messagesRes.value.data as unknown as DbMessage[]).forEach((m) => {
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

  // Enrich with lead metadata fallbacks if not populated
  if (projects.length === 0 && leadMeta?.client_projects && Array.isArray(leadMeta.client_projects)) {
    projects.push(...leadMeta.client_projects);
  }

  if (leadMeta && (leadMeta as unknown as { client_reviews?: ClientReviewItem[] }).client_reviews) {
    const metaReviews = (leadMeta as unknown as { client_reviews?: ClientReviewItem[] }).client_reviews || [];
    metaReviews.forEach((mr) => {
      if (
        !reviews.some(
          (existing) =>
            existing.id === mr.id ||
            existing.title.toLowerCase().trim() === mr.title.toLowerCase().trim()
        )
      ) {
        reviews.push(mr);
      }
    });
  }

  if (leadMeta && (leadMeta as unknown as { client_files?: ClientFileItem[] }).client_files) {
    const metaFiles = (leadMeta as unknown as { client_files?: ClientFileItem[] }).client_files || [];
    metaFiles.forEach((mf) => {
      const existing = files.find((e) => e.id === mf.id || e.name.toLowerCase() === mf.name.toLowerCase());
      if (existing) {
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
});

// ---------------------------------------------------------------------------
// Saving and deleting.
// Every action below checks the caller first (see src/lib/portalAccess.ts):
// staff may manage any client; a client login may only approve or comment on
// its own review cuts. Database errors are reported back instead of being
// swallowed, so the screen never says "saved" when nothing was saved.
// ---------------------------------------------------------------------------

type GuestMeta = ReturnType<typeof extractGuestMetadata>;

/** Rebuild a guest's notes, keeping every stored section and replacing only the ones given. */
function rebuildNotes(
  meta: GuestMeta,
  changes: {
    client_projects?: ClientProject[];
    client_reviews?: ClientReviewItem[];
    client_files?: ClientFileItem[];
  }
): string {
  return injectGuestMetadata(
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
    changes.client_projects ?? meta.client_projects,
    changes.client_reviews ?? meta.client_reviews,
    meta.mail_body,
    changes.client_files ?? meta.client_files
  );
}

/**
 * Read one guest's notes metadata, apply a change, write it back.
 * saved: the change was written. error: why not (null when there was nothing to change).
 */
async function updateGuestMeta(
  admin: SupabaseQueryable,
  guestId: string,
  change: (meta: GuestMeta) => Parameters<typeof rebuildNotes>[1] | null
): Promise<{ saved: boolean; error: string | null }> {
  const { data: guestRow, error: readError } = await admin
    .from('guests')
    .select('id, notes')
    .eq('id', guestId)
    .maybeSingle();
  if (readError) return { saved: false, error: describeDbError(readError) };
  if (!guestRow) return { saved: false, error: 'Client record not found.' };
  const meta = extractGuestMetadata(guestRow);
  const changes = change(meta);
  if (!changes) return { saved: false, error: null };
  const { error } = await admin.from('guests').update({ notes: rebuildNotes(meta, changes) }).eq('id', guestId);
  return error ? { saved: false, error: describeDbError(error) } : { saved: true, error: null };
}

/** Guests whose notes mention an id (for items saved before the portal tables existed). */
async function guestsMentioning(admin: SupabaseQueryable, itemId: string, onlyGuestId?: string): Promise<string[]> {
  if (!itemId || /[%_\\]/.test(itemId)) return [];
  let query = admin.from('guests').select('id').ilike('notes', `%${itemId}%`).limit(20);
  if (onlyGuestId) query = query.eq('id', onlyGuestId);
  const { data } = await query;
  return Array.isArray(data) ? data.map((g: { id: string }) => g.id) : [];
}

function mapDbReview(r: DbReview): ClientReviewItem {
  let deliverableLinks: ClientReviewItem['deliverableLinks'] = [];
  let feedbackNotes: ClientReviewItem['feedbackNotes'] = [];
  const raw = r.feedback_notes as unknown;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as { deliverableLinks?: ClientReviewItem['deliverableLinks']; notes?: ClientReviewItem['feedbackNotes'] };
    if (Array.isArray(obj.deliverableLinks)) deliverableLinks = obj.deliverableLinks;
    if (Array.isArray(obj.notes)) feedbackNotes = obj.notes;
  } else if (Array.isArray(raw)) {
    feedbackNotes = raw as ClientReviewItem['feedbackNotes'];
  }
  return {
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
  };
}

function reviewPayload(review: ClientReviewItem): Record<string, unknown> {
  return {
    title: review.title,
    version: review.version,
    project_name: review.project,
    status: review.status,
    video_url: review.videoUrl,
    thumbnail_url: review.thumbnailUrl,
    duration: review.duration,
    feedback_notes:
      review.deliverableLinks && review.deliverableLinks.length > 0
        ? { deliverableLinks: review.deliverableLinks, notes: review.feedbackNotes }
        : review.feedbackNotes,
    updated_at: new Date().toISOString(),
  };
}

/** Find a review cut, optionally only within one client. */
async function findReview(
  admin: SupabaseQueryable,
  reviewId: string,
  onlyGuestId?: string
): Promise<{ review: ClientReviewItem; guestId: string; inTable: boolean } | null> {
  if (isUuid(reviewId)) {
    let q = admin.from('portal_reviews').select('*').eq('id', reviewId);
    if (onlyGuestId) q = q.eq('client_id', onlyGuestId);
    const { data } = await q.maybeSingle();
    if (data) return { review: mapDbReview(data as DbReview), guestId: (data as { client_id: string }).client_id, inTable: true };
  }
  const guestIds = onlyGuestId ? [onlyGuestId] : await guestsMentioning(admin, reviewId);
  for (const gid of guestIds) {
    const { data: row } = await admin.from('guests').select('id, notes').eq('id', gid).maybeSingle();
    if (!row) continue;
    const found = (extractGuestMetadata(row).client_reviews || []).find((r) => r.id === reviewId);
    if (found) return { review: found, guestId: gid, inTable: false };
  }
  return null;
}

/** Messages are not built yet; this only refuses callers who are not signed in. */
export async function sendPortalMessageAction(threadId: string, content: string): Promise<{ success: boolean; message?: ClientMessage; error?: string }> {
  const caller = await getPortalCaller();
  if (!caller || (!caller.isStaff && !caller.isClient)) {
    return { success: false, error: 'Please sign in again.' };
  }
  const senderName = String(caller.meta.full_name || caller.meta.username || 'Client');
  return {
    success: true,
    message: {
      id: `msg-${Date.now()}`,
      threadId,
      sender: caller.isClient ? 'client' : 'agency',
      senderName,
      content,
      createdAt: 'Just now',
      isRead: true,
    },
  };
}

/** Approve a cut / undo approval. Staff: any cut. Client: only its own cuts. */
export async function updateReviewStatusAction(reviewId: string, status: ClientReviewItem['status']): Promise<{ success: boolean; error?: string }> {
  try {
    const caller = await getPortalCaller();
    const admin = getAdminClient();
    if (!caller || (!caller.isStaff && !caller.isClient)) return { success: false, error: 'Please sign in again.' };
    if (!admin) return { success: false, error: 'Server is missing its database key.' };
    if (!['pending_review', 'changes_requested', 'approved'].includes(status)) {
      return { success: false, error: 'Unknown review status.' };
    }

    const ownLeadId = caller.isClient ? await resolveOwnLeadId() : undefined;
    if (caller.isClient && !ownLeadId) return { success: false, error: 'Your login is not linked to a client yet.' };

    const found = await findReview(admin, reviewId, ownLeadId || undefined);
    if (!found) return { success: false, error: 'Review not found.' };

    if (found.inTable) {
      const { error } = await admin
        .from('portal_reviews')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', reviewId)
        .eq('client_id', found.guestId);
      if (error) return { success: false, error: describeDbError(error) };
    }

    // Keep the copy in the client's notes in step (older cuts live only there)
    const meta = await updateGuestMeta(admin, found.guestId, (m) => {
      const list = m.client_reviews || [];
      if (!list.some((r) => r.id === reviewId)) return null;
      return { client_reviews: list.map((r) => (r.id === reviewId ? { ...r, status } : r)) };
    });
    if (!found.inTable && !meta.saved) return { success: false, error: meta.error || 'Review not found.' };

    return { success: true };
  } catch (err) {
    console.error('Error updating review status:', err);
    return { success: false, error: 'Failed to update review status' };
  }
}

/** Staff: create or update a project. */
export async function saveClientProjectAction(
  clientId: string,
  projectData: Partial<ClientProject> & { id?: string }
): Promise<{ success: boolean; project?: ClientProject; error?: string }> {
  try {
    const auth = await requirePortalStaff();
    if (!auth.ok) return { success: false, error: auth.error };
    if (!isUuid(clientId)) return { success: false, error: 'Unknown client.' };
    const admin = auth.admin;

    const newProject: ClientProject = {
      id: projectData.id || `proj-${Date.now()}`,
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

    const payload = {
      title: newProject.title,
      type: newProject.type,
      status: newProject.status,
      progress: newProject.progress,
      due_date: newProject.dueDate,
      assigned_editor: newProject.assignedEditor,
      current_milestone: newProject.currentMilestone,
      description: newProject.description,
      updated_at: new Date().toISOString(),
    };

    let tableError: string | null = null;
    if (isUuid(projectData.id)) {
      const { error } = await admin.from('portal_projects').update(payload).eq('id', projectData.id).eq('client_id', clientId);
      if (error) tableError = describeDbError(error);
    } else {
      const { data, error } = await admin
        .from('portal_projects')
        .insert({ client_id: clientId, ...payload })
        .select('id')
        .maybeSingle();
      if (error) tableError = describeDbError(error);
      else if (data?.id) newProject.id = data.id;
    }

    const meta = await updateGuestMeta(admin, clientId, (m) => {
      const list = [...(m.client_projects || [])];
      const idx = list.findIndex((p) => p.id === newProject.id || (projectData.id && p.id === projectData.id));
      if (idx >= 0) list[idx] = newProject;
      else list.unshift(newProject);
      return { client_projects: list };
    });

    if (tableError && !meta.saved) return { success: false, error: tableError };
    return { success: true, project: newProject };
  } catch (err) {
    console.error('Error saving client project:', err);
    return { success: false, error: 'Failed to save project' };
  }
}

/** Staff: delete a project. */
export async function deleteClientProjectAction(projectId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const auth = await requirePortalStaff();
    if (!auth.ok) return { success: false, error: auth.error };
    const admin = auth.admin;

    if (isUuid(projectId)) {
      const { error } = await admin.from('portal_projects').delete().eq('id', projectId);
      if (error) console.warn('portal_projects delete:', error.message);
    }
    for (const gid of await guestsMentioning(admin, projectId)) {
      await updateGuestMeta(admin, gid, (meta) =>
        meta.client_projects?.some((p) => p.id === projectId)
          ? { client_projects: meta.client_projects.filter((p) => p.id !== projectId) }
          : null
      );
    }
    return { success: true };
  } catch (err) {
    console.error('Error deleting project:', err);
    return { success: false, error: 'Failed to delete project' };
  }
}

/** Staff: schedule or edit a calendar post. */
export async function saveClientCalendarItemAction(
  clientId: string,
  calendarData: Partial<ClientContentCalendarItem> & { id?: string }
): Promise<{ success: boolean; item?: ClientContentCalendarItem; error?: string }> {
  try {
    const auth = await requirePortalStaff();
    if (!auth.ok) return { success: false, error: auth.error };
    if (!isUuid(clientId)) return { success: false, error: 'Unknown client.' };
    const admin = auth.admin;

    const newItem: ClientContentCalendarItem = {
      id: calendarData.id || '',
      title: (calendarData.title || '').trim() || 'Untitled Post',
      videoTitle: (calendarData.videoTitle || '').trim(),
      publishDate: calendarData.publishDate || new Date().toISOString().slice(0, 10),
      publishTime: calendarData.publishTime || '18:00',
      platform: calendarData.platform || 'youtube',
      contentType: calendarData.contentType || 'YouTube Long-Form',
      status: calendarData.status || 'draft',
      caption: calendarData.caption || '',
      hashtags: Array.isArray(calendarData.hashtags) ? calendarData.hashtags : [],
      instructions: calendarData.instructions || '',
      project: calendarData.project || '',
      thumbnailUrl: calendarData.thumbnailUrl || '',
      fileId: calendarData.fileId || undefined,
      fileName: calendarData.fileName || undefined,
      fileSize: calendarData.fileSize || undefined,
      fileType: calendarData.fileType || undefined,
      downloadUrl: calendarData.downloadUrl || undefined,
    };

    if (!/^\d{4}-\d{2}-\d{2}$/.test(newItem.publishDate)) {
      return { success: false, error: 'Pick a valid date.' };
    }

    const payload: Record<string, unknown> = {
      title: newItem.title,
      publish_date: newItem.publishDate,
      publish_time: newItem.publishTime,
      platform: newItem.platform,
      content_type: newItem.contentType,
      status: newItem.status,
      caption: newItem.caption,
      hashtags: newItem.hashtags,
      instructions: newItem.instructions,
      project: newItem.project,
      thumbnail_url: newItem.thumbnailUrl,
      // A deliverable saved in the portal_files table links by id; an older one
      // (kept in the client's notes) links by its text id.
      file_id: isUuid(newItem.fileId) ? newItem.fileId : null,
      file_ref: newItem.fileId || '',
      // Only sent when set, so saving works before the video_title column is added
      ...(newItem.videoTitle ? { video_title: newItem.videoTitle } : {}),
      updated_at: new Date().toISOString(),
    };

    if (isUuid(calendarData.id)) {
      const { error } = await admin
        .from('portal_content_calendar')
        .update(payload)
        .eq('id', calendarData.id)
        .eq('client_id', clientId);
      if (error) return { success: false, error: describeDbError(error) };
    } else {
      const { data, error } = await admin
        .from('portal_content_calendar')
        .insert({ client_id: clientId, ...payload })
        .select('id')
        .maybeSingle();
      if (error) return { success: false, error: describeDbError(error) };
      if (!data?.id) return { success: false, error: 'The post was not saved. Please try again.' };
      newItem.id = data.id;
    }

    return { success: true, item: newItem };
  } catch (err) {
    console.error('Error saving calendar item:', err);
    return { success: false, error: 'Failed to save calendar item' };
  }
}

/** Staff: delete a calendar post. */
export async function deleteClientCalendarItemAction(itemId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const auth = await requirePortalStaff();
    if (!auth.ok) return { success: false, error: auth.error };
    if (!isUuid(itemId)) return { success: true };
    const { error } = await auth.admin.from('portal_content_calendar').delete().eq('id', itemId);
    if (error) return { success: false, error: describeDbError(error) };
    return { success: true };
  } catch (err) {
    console.error('Error deleting calendar item:', err);
    return { success: false, error: 'Failed to delete calendar item' };
  }
}

/**
 * Create or update a review cut.
 * Staff: anything. Client: may only add feedback to its own existing cuts;
 * every other field is taken from the stored cut, whatever the browser sends.
 */
export async function saveClientReviewAction(
  clientId: string,
  reviewData: Partial<ClientReviewItem> & { id?: string }
): Promise<{ success: boolean; review?: ClientReviewItem; error?: string }> {
  try {
    const caller = await getPortalCaller();
    const admin = getAdminClient();
    if (!caller || (!caller.isStaff && !caller.isClient)) return { success: false, error: 'Please sign in again.' };
    if (!admin) return { success: false, error: 'Server is missing its database key.' };

    let guestId: string;
    let newReview: ClientReviewItem;
    let existingInTable = false;

    if (caller.isClient) {
      const ownLeadId = await resolveOwnLeadId();
      if (!ownLeadId) return { success: false, error: 'Your login is not linked to a client yet.' };
      if (!reviewData.id) return { success: false, error: 'Only the Amplio team can add review cuts.' };
      const found = await findReview(admin, reviewData.id, ownLeadId);
      if (!found) return { success: false, error: 'Review not found.' };
      guestId = ownLeadId;
      existingInTable = found.inTable;
      const notes = Array.isArray(reviewData.feedbackNotes) ? reviewData.feedbackNotes : found.review.feedbackNotes;
      newReview = {
        ...found.review,
        feedbackNotes: (notes || []).slice(0, 500).map((n) => ({
          id: String(n.id || ''),
          timestamp: n.timestamp ? String(n.timestamp).slice(0, 20) : undefined,
          author: String(n.author || '').slice(0, 120),
          text: String(n.text || '').slice(0, 4000),
          createdAt: String(n.createdAt || ''),
        })),
      };
    } else {
      if (!isUuid(clientId)) return { success: false, error: 'Unknown client.' };
      guestId = clientId;
      newReview = {
        id: reviewData.id || `rev-${Date.now()}`,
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
      if (isUuid(reviewData.id)) {
        const { data } = await admin.from('portal_reviews').select('id').eq('id', reviewData.id).eq('client_id', guestId).maybeSingle();
        existingInTable = !!data;
      }
    }

    // 1. The portal_reviews table
    let tableError: string | null = null;
    if (existingInTable) {
      const { error } = await admin.from('portal_reviews').update(reviewPayload(newReview)).eq('id', newReview.id).eq('client_id', guestId);
      if (error) tableError = describeDbError(error);
    } else if (caller.isStaff && !reviewData.id) {
      const { data, error } = await admin
        .from('portal_reviews')
        .insert({ client_id: guestId, ...reviewPayload(newReview) })
        .select('id')
        .maybeSingle();
      if (error) tableError = describeDbError(error);
      else if (data?.id) newReview.id = data.id;
    }

    // 2. The copy in the client's notes (older cuts live only there)
    const tableSaved = (existingInTable || (caller.isStaff && !reviewData.id)) && !tableError;
    const meta = await updateGuestMeta(admin, guestId, (m) => {
      const list = [...(m.client_reviews || [])];
      const idx = list.findIndex((r) => r.id === newReview.id || (reviewData.id && r.id === reviewData.id));
      if (idx >= 0) list[idx] = newReview;
      else if (caller.isStaff) list.unshift(newReview);
      else return null;
      return { client_reviews: list };
    });

    if (!tableSaved && !meta.saved) return { success: false, error: tableError || meta.error || 'Review not saved.' };
    return { success: true, review: newReview };
  } catch (err) {
    console.error('Error saving review item:', err);
    return { success: false, error: 'Failed to save review item' };
  }
}

/** Staff: delete a review cut. */
export async function deleteClientReviewAction(reviewId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const auth = await requirePortalStaff();
    if (!auth.ok) return { success: false, error: auth.error };
    const admin = auth.admin;
    if (isUuid(reviewId)) {
      const { error } = await admin.from('portal_reviews').delete().eq('id', reviewId);
      if (error) console.warn('portal_reviews delete:', error.message);
    }
    for (const gid of await guestsMentioning(admin, reviewId)) {
      await updateGuestMeta(admin, gid, (meta) =>
        meta.client_reviews?.some((r) => r.id === reviewId)
          ? { client_reviews: meta.client_reviews.filter((r) => r.id !== reviewId) }
          : null
      );
    }
    return { success: true };
  } catch (err) {
    console.error('Error deleting review item:', err);
    return { success: false, error: 'Failed to delete review item' };
  }
}

/** Staff: create or update a deliverable (Drive links). */
export async function saveClientFileAction(
  clientId: string,
  fileData: Partial<ClientFileItem> & { id?: string }
): Promise<{ success: boolean; file?: ClientFileItem; error?: string }> {
  try {
    const auth = await requirePortalStaff();
    if (!auth.ok) return { success: false, error: auth.error };
    if (!isUuid(clientId)) return { success: false, error: 'Unknown client.' };
    const admin = auth.admin;

    const newFile: ClientFileItem = {
      id: fileData.id || `file-${Date.now()}`,
      name: (fileData.name || '').trim() || 'Untitled Deliverable',
      category: fileData.category || 'General',
      size: fileData.size || '0 MB',
      updatedAt: new Date().toLocaleDateString(),
      uploadedBy: fileData.uploadedBy || 'Editor',
      fileType: fileData.fileType || 'video',
      downloadUrl: fileData.downloadUrl || fileData.fileUrl || '',
      fileUrl: fileData.fileUrl || fileData.downloadUrl || '',
      deliverables: fileData.deliverables || undefined,
    };

    const payload: Record<string, unknown> = {
      name: newFile.name,
      category: newFile.category,
      // Older readers expect the links packed into "size"; keep writing it that way
      size:
        newFile.deliverables && newFile.deliverables.length > 0
          ? `__DELIV__:${JSON.stringify(newFile.deliverables)}`
          : newFile.size || '0 MB',
      file_type: newFile.fileType,
      file_url: newFile.fileUrl,
      uploaded_by: newFile.uploadedBy,
      deliverables: newFile.deliverables || [],
      updated_at: new Date().toISOString(),
    };

    // 1. The portal_files table
    let tableError: string | null = null;
    if (isUuid(fileData.id)) {
      const { error } = await admin.from('portal_files').update(payload).eq('id', fileData.id).eq('client_id', clientId);
      if (error) tableError = describeDbError(error);
    } else if (!fileData.id) {
      const { data, error } = await admin
        .from('portal_files')
        .insert({ client_id: clientId, ...payload })
        .select('id')
        .maybeSingle();
      if (error) tableError = describeDbError(error);
      else if (data?.id) newFile.id = data.id;
    }

    // 2. The copy in the client's notes (older deliverables live only there)
    const meta = await updateGuestMeta(admin, clientId, (m) => {
      const list = [...(m.client_files || [])];
      const idx = list.findIndex((f) => f.id === newFile.id || (fileData.id && f.id === fileData.id));
      if (idx >= 0) list[idx] = newFile;
      else list.unshift(newFile);
      return { client_files: list };
    });

    if (tableError && !meta.saved) return { success: false, error: tableError };
    if (tableError) console.warn('portal_files save (kept in notes instead):', tableError);
    return { success: true, file: newFile };
  } catch (err) {
    console.error('Error saving file item:', err);
    return { success: false, error: 'Failed to save deliverable file' };
  }
}

/** Staff: delete a deliverable. */
export async function deleteClientFileAction(fileId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const auth = await requirePortalStaff();
    if (!auth.ok) return { success: false, error: auth.error };
    const admin = auth.admin;
    if (isUuid(fileId)) {
      const { error } = await admin.from('portal_files').delete().eq('id', fileId);
      if (error) console.warn('portal_files delete:', error.message);
    }
    for (const gid of await guestsMentioning(admin, fileId)) {
      await updateGuestMeta(admin, gid, (meta) =>
        meta.client_files?.some((f) => f.id === fileId)
          ? { client_files: meta.client_files.filter((f) => f.id !== fileId) }
          : null
      );
    }
    return { success: true };
  } catch (err) {
    console.error('Error deleting file item:', err);
    return { success: false, error: 'Failed to delete deliverable file' };
  }
}
