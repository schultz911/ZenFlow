import React, { useLayoutEffect, useRef, useState } from 'react';
import { ExternalLink, Link2, Plus, X } from 'lucide-react';
import { isValidHttpUrl } from '../../utils/taskMetadata';

interface LinkListInputProps {
  id: string;
  label: string;
  links: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  readOnly?: boolean;
  accent?: 'blue' | 'indigo';
}

export const LinkListInput: React.FC<LinkListInputProps> = ({
  id,
  label,
  links,
  onChange,
  placeholder = 'https://...',
  readOnly = false,
  accent = 'blue',
}) => {
  const [draft, setDraft] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (!isAdding && restoreFocus.current) {
      restoreFocus.current = false;
      addButton.current?.focus();
    }
  }, [isAdding]);

  const cancelAdd = () => {
    restoreFocus.current = true;
    setIsAdding(false);
    setDraft('');
    setError(null);
  };

  const handleAdd = (returnFocus = false) => {
    const trimmed = draft.trim();
    if (!trimmed) {
      restoreFocus.current = returnFocus;
      setIsAdding(false);
      setError(null);
      return;
    }
    if (!isValidHttpUrl(trimmed)) {
      setError('Enter a valid URL starting with http:// or https://');
      return;
    }
    if (!links.includes(trimmed)) {
      onChange([...links, trimmed]);
    }
    setDraft('');
    setError(null);
    restoreFocus.current = returnFocus;
    setIsAdding(false);
  };

  const accentText = accent === 'indigo'
    ? 'text-indigo-700 dark:text-indigo-400'
    : 'text-[var(--accent-ink)]';

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span id={`${id}-label`} className="field-label !mb-0">
          {label}
        </span>
        {!readOnly && !isAdding && (
          <button
            type="button"
            ref={addButton}
            onClick={() => {
              setIsAdding(true);
              setError(null);
            }}
            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${accentText} hover:underline cursor-pointer`}
            style={{ minHeight: 'auto' }}
          >
            <Plus className="h-3 w-3" />
            <span>Add Link</span>
          </button>
        )}
      </div>

      {!readOnly && isAdding && (
        <div className="space-y-1.5 mb-2">
          <div className="flex items-center gap-1.5">
            <input
              id={id}
              aria-labelledby={`${id}-label`}
              type="url"
              value={draft}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={e => {
                setDraft(e.target.value);
                const value = e.target.value.trim();
                e.target.setCustomValidity(value && !isValidHttpUrl(value) ? 'Enter a valid URL starting with http:// or https://' : '');
                if (error) setError(null);
              }}
              onInvalid={() => setError('Enter a valid URL starting with http:// or https://')}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd(true);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  cancelAdd();
                }
              }}
              onBlur={e => {
                const action = (e.relatedTarget as HTMLElement | null)?.dataset?.linkAction;
                if (action === 'cancel' || action === 'add') return;
                handleAdd();
              }}
              placeholder={placeholder}
              autoFocus
              className="field-control flex-1"
            />
            <button
              type="button"
              data-link-action="add"
              onClick={() => handleAdd(true)}
              className="button-primary shrink-0"
            >
              Add
            </button>
            <button
              type="button"
              data-link-action="cancel"
              onClick={cancelAdd}
              className="button-secondary shrink-0"
            >
              Cancel
            </button>
          </div>
          {error && <p id={`${id}-error`} role="alert" className="text-[11px] text-red-600 dark:text-red-400">{error}</p>}
        </div>
      )}

      {links.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {links.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[5px] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] max-w-full"
            >
              <Link2 className={`h-3 w-3 shrink-0 ${accentText}`} />
              {isValidHttpUrl(url) ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={url}
                  className="truncate max-w-[230px] hover:underline"
                >
                  {url}
                </a>
              ) : (
                <span title={url} className="truncate max-w-[230px]">{url}</span>
              )}
              <ExternalLink className="h-2.5 w-2.5 shrink-0 text-[var(--text-muted)]" />
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    onChange(links.filter((_, i) => i !== idx));
                    (addButton.current ?? document.getElementById(id))?.focus();
                  }}
                  aria-label={`Remove link ${url}`}
                  className="text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 ml-0.5 cursor-pointer"
                  style={{ minHeight: 'auto' }}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        readOnly && <p className="text-[11px] text-[var(--text-secondary)] italic">No reference links added</p>
      )}
    </div>
  );
};
