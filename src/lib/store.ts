import { create } from 'zustand';
import { Guest, ChangeRequest, Profile } from '@/types/crm';

interface AppState {
  guests: Guest[];
  pendingRequests: ChangeRequest[];
  userProfile: Profile | null;
  activeTab: string;
  search: string;
  statusFilter: string;
  icpFilter: string;
  outreachFilter: string;
  selectedIds: Set<string>;
  approvalDrawerOpen: boolean;
  addGuestModalOpen: boolean;
  importModalOpen: boolean;
  toastMessage: string | null;

  setGuests: (guests: Guest[]) => void;
  updateGuestLocally: (id: string, patch: Partial<Guest>) => void;
  addGuestLocally: (guest: Guest) => void;
  removeGuestLocally: (id: string) => void;
  setPendingRequests: (reqs: ChangeRequest[]) => void;
  setUserProfile: (profile: Profile | null) => void;
  setActiveTab: (tab: string) => void;
  setSearch: (query: string) => void;
  setStatusFilter: (filter: string) => void;
  setIcpFilter: (filter: string) => void;
  setOutreachFilter: (filter: string) => void;
  toggleSelect: (id: string) => void;
  selectAll: (ids: string[]) => void;
  clearSelection: () => void;
  setApprovalDrawerOpen: (open: boolean) => void;
  setAddGuestModalOpen: (open: boolean) => void;
  setImportModalOpen: (open: boolean) => void;
  showToast: (msg: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  guests: [],
  pendingRequests: [],
  userProfile: null,
  activeTab: 'master',
  search: '',
  statusFilter: '',
  icpFilter: '',
  outreachFilter: '',
  selectedIds: new Set(),
  approvalDrawerOpen: false,
  addGuestModalOpen: false,
  importModalOpen: false,
  toastMessage: null,

  setGuests: (guests) => set({ guests }),
  updateGuestLocally: (id, patch) =>
    set((state) => ({
      guests: state.guests.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    })),
  addGuestLocally: (guest) =>
    set((state) => ({
      guests: [guest, ...state.guests],
    })),
  removeGuestLocally: (id) =>
    set((state) => ({
      guests: state.guests.filter((g) => g.id !== id),
      selectedIds: new Set(Array.from(state.selectedIds).filter((x) => x !== id)),
    })),
  setPendingRequests: (pendingRequests) => set({ pendingRequests }),
  setUserProfile: (userProfile) => set({ userProfile }),
  setActiveTab: (activeTab) => set({ activeTab, selectedIds: new Set() }),
  setSearch: (search) => set({ search }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setIcpFilter: (icpFilter) => set({ icpFilter }),
  setOutreachFilter: (outreachFilter) => set({ outreachFilter }),
  toggleSelect: (id) =>
    set((state) => {
      const next = new Set(state.selectedIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { selectedIds: next };
    }),
  selectAll: (ids) =>
    set((state) => {
      const allSelected = ids.every((id) => state.selectedIds.has(id));
      const next = new Set(state.selectedIds);
      if (allSelected) {
        ids.forEach((id) => next.delete(id));
      } else {
        ids.forEach((id) => next.add(id));
      }
      return { selectedIds: next };
    }),
  clearSelection: () => set({ selectedIds: new Set() }),
  setApprovalDrawerOpen: (approvalDrawerOpen) => set({ approvalDrawerOpen }),
  setAddGuestModalOpen: (addGuestModalOpen) => set({ addGuestModalOpen }),
  setImportModalOpen: (importModalOpen) => set({ importModalOpen }),
  showToast: (msg) => {
    set({ toastMessage: msg });
    setTimeout(() => {
      set((state) => (state.toastMessage === msg ? { toastMessage: null } : {}));
    }, 2500);
  },
}));
