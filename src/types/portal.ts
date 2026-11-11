export interface ClientServicesBreakdown {
  podcast: number;
  long_form: number;
  short_form: number;
  thumbnails: number;
}

export interface ClientDeliverableProgress {
  total: number;
  completed: number; // Given / Completed
  inReview: number;  // In Review
  remaining: number; // Remaining
}

export interface ClientDeliverablesStatus {
  podcast: ClientDeliverableProgress;
  long_form: ClientDeliverableProgress;
  short_form: ClientDeliverableProgress;
  thumbnails: ClientDeliverableProgress;
  totalContracted: number;
  totalCompleted: number;
  totalInReview: number;
  totalRemaining: number;
  completionRate: number;
}

export interface ClientActiveProfile {
  company: string;
  name: string;
  email: string;
  website?: string;
  youtube?: string;
  linkedin?: string;
  client_status: string;
  package_amount: string;
  services: ClientServicesBreakdown;
  deliverablesStatus?: ClientDeliverablesStatus;
}

export interface ClientProject {
  id: string;
  title: string;
  type: 'Podcast' | 'Long Form' | 'Short Form' | 'Thumbnail' | 'Podcast Episode' | 'YouTube Long-Form' | 'Short-Form Reels/TikTok' | 'Thumbnail & Packaging' | 'Brand Package' | string;
  status: 'In Production' | 'Review & Approval' | 'Revision Requested' | 'Approved' | 'Completed';
  progress: number; // 0 - 100
  dueDate: string;
  assignedEditor: string;
  currentMilestone: string;
  revisionsCount: number;
  totalRevisions: number;
  description: string;
  quantity?: number;
  deliverables: {
    name: string;
    type: 'video' | 'audio' | 'image' | 'doc';
    completed: boolean;
  }[];
}


export interface ClientContentCalendarItem {
  id: string;
  title: string;
  /** The title the client pastes when uploading (e.g. the YouTube title). */
  videoTitle?: string;
  publishDate: string; // YYYY-MM-DD
  publishTime?: string;
  platform: 'youtube' | 'instagram' | 'tiktok' | 'podcast' | 'linkedin' | 'x' | string;
  contentType: 'YouTube Long-Form' | 'Instagram Reel' | 'TikTok' | 'Podcast Episode' | 'Thumbnail & Packaging' | string;
  status: 'ready_to_upload' | 'scheduled' | 'uploaded' | 'draft';
  fileId?: string;
  fileName?: string;
  fileSize?: string;
  fileType?: string;
  downloadUrl?: string;
  caption?: string;
  hashtags?: string[];
  thumbnailUrl?: string;
  project?: string;
  instructions?: string;
}

export interface ClientReviewDeliverableLink {
  id: string;
  type: 'podcast' | 'long_form' | 'short_form' | 'thumbnail' | string;
  url: string;
}

export interface ClientReviewItem {
  id: string;
  title: string;
  version: string;
  project: string;
  submittedDate: string;
  previewUrl?: string;
  thumbnailUrl?: string;
  videoUrl?: string;
  duration?: string;
  status: 'pending_review' | 'changes_requested' | 'approved';
  deliverableLinks?: ClientReviewDeliverableLink[];
  feedbackNotes?: {
    id: string;
    timestamp?: string;
    author: string;
    text: string;
    createdAt: string;
  }[];
}

export interface ClientFileItem {
  id: string;
  name: string;
  category: 'Podcast Episodes' | 'Long-Form Videos' | 'Short-Form Reels' | 'Thumbnails & Packaging' | 'Brand Assets' | string;
  size: string;
  updatedAt: string;
  uploadedBy: string;
  fileType: 'video' | 'audio' | 'image' | 'archive' | 'pdf' | 'doc';
  downloadUrl?: string;
  fileUrl?: string;
  deliverables?: {
    id: string;
    type: 'podcast' | 'long_form' | 'short_form' | 'thumbnail' | string;
    name?: string;
    url: string;
    fileType?: 'video' | 'audio' | 'image' | 'archive' | 'pdf' | 'doc';
  }[];
}

export interface ClientMessage {
  id: string;
  threadId: string;
  sender: 'agency' | 'client';
  senderName: string;
  avatar?: string;
  content: string;
  createdAt: string;
  isRead: boolean;
  attachments?: { name: string; size: string }[];
}

export interface ClientMessageThread {
  id: string;
  subject: string;
  project?: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
  status: 'open' | 'resolved';
}

export interface ClientInvoice {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  amount: number;
  status: 'paid' | 'pending' | 'overdue';
  items: { description: string; quantity: number; amount: number }[];
  pdfDownloadUrl?: string;
}

export interface ClientOnboardingStep {
  id: string;
  title: string;
  description: string;
  status: 'completed' | 'in_progress' | 'pending';
  category: 'Proposals & Quotations' | 'Contracts & Signature' | 'Brand Assets & Guidelines' | 'Deliverables Scope' | 'Kickoff & Scheduling';
  actionUrl?: string;
}
