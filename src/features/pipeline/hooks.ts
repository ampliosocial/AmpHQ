import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Guest, LeadSet, UserRole } from '@/types/crm';
import { getPipelineInitialDataAction } from '@/actions/guests';
import {
  createGuestAction,
  updateGuestAction,
  deleteGuestAction,
  bulkDeleteGuestsAction,
  bulkImportGuestsAction,
} from '@/actions/leads';
import {
  createLeadSetAction,
  updateLeadSetAction,
  deleteLeadSetAction,
} from '@/actions/sets';

export const PIPELINE_QUERY_KEYS = {
  all: (pipelineType: 'lead' | 'yt_sorting') => ['pipeline', pipelineType] as const,
  initial: (pipelineType: 'lead' | 'yt_sorting') => ['pipeline', 'initial', pipelineType] as const,
};

export interface UsePipelineQueryOptions {
  pipelineType?: 'lead' | 'yt_sorting';
  initialData?: {
    guests: Guest[];
    sets: LeadSet[];
    profile: { id: string; full_name?: string; role?: UserRole } | null;
    editors: { id: string; name: string }[];
  };
}

/**
 * Custom hook wrapping pipeline data query with TanStack Query
 */
export function usePipelineQuery({
  pipelineType = 'lead',
  initialData,
}: UsePipelineQueryOptions = {}) {
  return useQuery({
    queryKey: PIPELINE_QUERY_KEYS.initial(pipelineType),
    queryFn: async () => {
      return await getPipelineInitialDataAction(undefined, pipelineType);
    },
    initialData,
    staleTime: 1000 * 60 * 10, // Fresh for 10 mins (conserves egress)
  });
}

/**
 * Mutation hooks for pipeline operations with optimistic updates and cache invalidation
 */
export function usePipelineMutations(pipelineType: 'lead' | 'yt_sorting' = 'lead') {
  const queryClient = useQueryClient();
  const queryKey = PIPELINE_QUERY_KEYS.initial(pipelineType);

  const createGuestMutation = useMutation({
    mutationFn: (guestData: Partial<Guest>) => createGuestAction(guestData, pipelineType),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const updateGuestMutation = useMutation({
    mutationFn: ({ guestId, patch }: { guestId: string; patch: Partial<Guest> }) =>
      updateGuestAction(guestId, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const deleteGuestMutation = useMutation({
    mutationFn: (guestId: string) => deleteGuestAction(guestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const bulkDeleteGuestsMutation = useMutation({
    mutationFn: (guestIds: string[]) => bulkDeleteGuestsAction(guestIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const bulkImportGuestsMutation = useMutation({
    mutationFn: ({
      guestsList,
      setInfo,
    }: {
      guestsList: Partial<Guest>[];
      setInfo?: { setId?: string; setName?: string; setNumber?: number };
    }) => bulkImportGuestsAction(guestsList, setInfo, pipelineType),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const createLeadSetMutation = useMutation({
    mutationFn: ({
      setName,
      creatorName,
      nextNumber,
    }: {
      setName: string;
      creatorName?: string;
      nextNumber?: number;
    }) => createLeadSetAction(setName, creatorName, nextNumber, pipelineType),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const updateLeadSetMutation = useMutation({
    mutationFn: ({
      setId,
      updates,
    }: {
      setId: string;
      updates: { setName?: string; creatorName?: string; pipelineType?: 'lead' | 'yt_sorting' };
    }) => updateLeadSetAction(setId, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const deleteLeadSetMutation = useMutation({
    mutationFn: ({ setId, deleteLeadsAlso }: { setId: string; deleteLeadsAlso: boolean }) =>
      deleteLeadSetAction(setId, deleteLeadsAlso),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  return {
    createGuestMutation,
    updateGuestMutation,
    deleteGuestMutation,
    bulkDeleteGuestsMutation,
    bulkImportGuestsMutation,
    createLeadSetMutation,
    updateLeadSetMutation,
    deleteLeadSetMutation,
  };
}
