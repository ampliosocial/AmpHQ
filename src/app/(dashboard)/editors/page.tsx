import { redirect } from 'next/navigation';

// The Editor Pipeline was removed; old links land on the Lead Pipeline.
export default function EditorsPipelinePage() {
  redirect('/pipeline');
}
