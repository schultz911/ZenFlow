import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DashboardProvider, fixtureTasks, useWorkspace } from './context';
import { TaskModal } from '../../src/components/TaskModal';
import { TaskAssignmentModal } from '../../src/components/TaskAssignmentModal';
import { DuplicateTaskModal } from '../../src/components/DuplicateTaskModal';
import { BillableHoursModal } from '../../src/components/BillableHoursModal';
import { AddMemberModal } from '../../src/components/AddMemberModal';
import { ClickupMemberPicker } from '../../src/components/ClickupMemberPicker';
import { LinkListInput } from '../../src/components/ui/LinkListInput';
import { DialogPanel } from '../../src/components/ui/DialogPanel';
import '../../src/index.css';

function Fixture() {
  const [revision, setRevision] = useState(0);
  const [open, setOpen] = useState(true);
  const [links, setLinks] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState('');
  const { updateUserProfile } = useWorkspace();
  const mode = new URLSearchParams(location.search).get('mode');
  const task = { ...fixtureTasks[mode === 'assignment' ? 0 : 2], updatedAt: revision ? '2026-11-28T00:00:00Z' : '2026-11-27T00:00:00Z' };
  (window as any).fixtureChange = () => { setRevision(n => n + 1); void updateUserProfile(mode === 'member' ? 'cd-1' : 'u-content', { name: 'Updated member' }); };
  (window as any).fixtureReopen = () => { setOpen(false); setTimeout(() => setOpen(true), 100); };
  const close = () => setOpen(false);
  return <>
    {mode === 'links' && <>
      <button type="button" onClick={() => setOpen(true)}>Open references</button>
      {open && <DialogPanel aria-label="Reference links" onClose={close}>
        <form onSubmit={event => { event.preventDefault(); setSubmitted(links.join(',')); }}>
          <LinkListInput id="reference" label="References" links={links} onChange={setLinks} />
          <button type="submit">Save</button>
          <output>{submitted}</output>
        </form>
      </DialogPanel>}
    </>}
    {mode === 'task' && <TaskModal isOpen={open} taskToEdit={task} onClose={close} />}
    {mode === 'assignment' && <TaskAssignmentModal isOpen={open} task={task} onClose={close} onAssigned={() => {}} />}
    {mode === 'duplicate' && <DuplicateTaskModal isOpen={open} task={task} onClose={close} />}
    {mode === 'billable' && <BillableHoursModal isOpen={open} task={task} onClose={close} onSave={async () => {}} />}
    {mode === 'member' && <AddMemberModal isOpen={open} onClose={close} />}
    {mode === 'picker' && <DialogPanel aria-label="Member picker fixture"><ClickupMemberPicker members={Array.from({ length: 20 }, (_, index) => ({ id: String(index), username: `Member ${index}`, email: `member${index}@example.com` }))} onSelect={() => {}} /></DialogPanel>}
  </>;
}
createRoot(document.getElementById('root')!).render(<DashboardProvider><Fixture /></DashboardProvider>);
