import { useState } from 'react';
import { NOTE_MAX, useProgress } from '../context/ProgressContext';
import type { Problem } from '../lib/stats';
import { Modal } from './Modal';
import { Spinner } from './ui';

export function NoteModal({ problem, onClose }: { problem: Problem; onClose: () => void }) {
  const { progress, saveNote } = useProgress();
  const initial = progress[problem.id]?.note ?? '';
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function onSave() {
    setBusy(true);
    try {
      await saveNote(problem.id, draft.trim());
      onClose();
    } catch {
      setBusy(false); // error toast is shown by the context; keep the dialog open
    }
  }

  return (
    <Modal
      title={`Note · ${problem.name}`}
      onClose={() => !busy && onClose()}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={onSave}
            disabled={busy || draft.trim() === initial}
          >
            {busy && <Spinner className="h-4 w-4" />}
            Save note
          </button>
        </>
      }
    >
      <label htmlFor="note" className="label">
        Your note
      </label>
      <textarea
        id="note"
        rows={5}
        autoFocus
        maxLength={NOTE_MAX}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Key idea, edge cases, complexity…"
        className="input resize-y"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void onSave();
        }}
      />
      <div className="muted mt-1.5 flex justify-between text-xs">
        <span>Ctrl/⌘ + Enter to save</span>
        <span className="tabular-nums">
          {draft.length} / {NOTE_MAX}
        </span>
      </div>
    </Modal>
  );
}
