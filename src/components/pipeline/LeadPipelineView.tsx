'use client';

import React from 'react';
import { Guest, LeadSet, UserRole } from '@/types/crm';
import OutreachPipelineView from './OutreachPipelineView';
import EditorsPipelineView from './EditorsPipelineView';
import YtSortingView from './YtSortingView';

interface LeadPipelineProps {
  initialGuests: Guest[];
  initialSets?: LeadSet[];
  currentUserRole?: UserRole;
  isEditorPipeline?: boolean;
  editorsList?: { id: string; name: string }[];
  showMetrics?: boolean;
  pipelineType?: 'lead' | 'yt_sorting';
}

/**
 * Backward-compatibility wrapper that delegates to the modular view corresponding to the route/type.
 */
export default function LeadPipelineView(props: LeadPipelineProps) {
  if (props.pipelineType === 'yt_sorting') {
    return (
      <YtSortingView
        initialGuests={props.initialGuests}
        initialSets={props.initialSets}
        currentUserRole={props.currentUserRole}
        editorsList={props.editorsList}
      />
    );
  }

  if (props.isEditorPipeline) {
    return (
      <EditorsPipelineView
        initialGuests={props.initialGuests}
        initialSets={props.initialSets}
        currentUserRole={props.currentUserRole}
        editorsList={props.editorsList}
      />
    );
  }

  return (
    <OutreachPipelineView
      initialGuests={props.initialGuests}
      initialSets={props.initialSets}
      currentUserRole={props.currentUserRole}
      editorsList={props.editorsList}
    />
  );
}
