import { useId } from 'react';
import { DialogPanel } from './DialogPanel';

/** A nested confirmation keeps the form inaccessible until the user chooses. */
export function DiscardConfirmation({ title, onKeep, onDiscard }: {
  title: string;
  onKeep: () => void;
  onDiscard: () => void;
}) {
  const descriptionId = useId();
  return (
    <div className="dialog-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4">
      <DialogPanel role="alertdialog" onClose={onKeep} aria-label={title} aria-describedby={descriptionId} className="w-full max-w-sm p-5">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}?</h3>
        <p id={descriptionId} className="mt-2 text-xs text-[var(--text-secondary)]">Your unsaved changes will be lost if you discard them.</p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" data-autofocus onClick={onKeep} className="button-secondary">Keep Editing</button>
          <button type="button" onClick={onDiscard} className="button-danger-outline">Discard</button>
        </div>
      </DialogPanel>
    </div>
  );
}
