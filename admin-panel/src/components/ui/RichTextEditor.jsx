import { useEffect, useId, useRef } from 'react'
import { Bold, Italic, Underline, List, Link as LinkIcon } from 'lucide-react'
import { cn } from '@/utils/cn'

const COMMANDS = [
  { command: 'bold', icon: Bold, label: 'Bold' },
  { command: 'italic', icon: Italic, label: 'Italic' },
  { command: 'underline', icon: Underline, label: 'Underline' },
  { command: 'insertUnorderedList', icon: List, label: 'Bulleted list' },
]

/**
 * A minimal contentEditable rich text editor — no new dependency (no
 * TipTap/Quill/etc. in this stack), just `document.execCommand` behind a
 * small toolbar. Deliberately not wired through react-hook-form's
 * register() (contentEditable isn't a native form control); like the image
 * file fields elsewhere in this app, it's plain controlled state the
 * caller merges into its submit payload manually.
 */
export function RichTextEditor({ label, value, onChange, error, helperText, placeholder, className }) {
  const editorRef = useRef(null)
  const inputId = useId()

  // Only push `value` into the DOM when it differs from what's already
  // there — contentEditable owns the DOM while typing, so re-syncing on
  // every keystroke would reset the cursor position.
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== (value || '')) {
      editorRef.current.innerHTML = value || ''
    }
  }, [value])

  const runCommand = (command) => {
    editorRef.current?.focus()
    document.execCommand(command)
    onChange?.(editorRef.current?.innerHTML || '')
  }

  const insertLink = () => {
    const url = window.prompt('Link URL')
    if (!url) return
    editorRef.current?.focus()
    document.execCommand('createLink', false, url)
    onChange?.(editorRef.current?.innerHTML || '')
  }

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <div
        className={cn(
          'overflow-hidden rounded-lg border bg-white',
          error ? 'border-red-400' : 'border-gray-300 focus-within:border-primary',
        )}
      >
        <div className="flex items-center gap-1 border-b border-gray-100 bg-gray-50 px-2 py-1.5">
          {COMMANDS.map(({ command, icon: Icon, label: cmdLabel }) => (
            <button
              key={command}
              type="button"
              onClick={() => runCommand(command)}
              className="rounded p-1.5 text-gray-500 hover:bg-gray-200 hover:text-gray-700"
              aria-label={cmdLabel}
            >
              <Icon size={14} />
            </button>
          ))}
          <button
            type="button"
            onClick={insertLink}
            className="rounded p-1.5 text-gray-500 hover:bg-gray-200 hover:text-gray-700"
            aria-label="Insert link"
          >
            <LinkIcon size={14} />
          </button>
        </div>
        <div
          ref={editorRef}
          id={inputId}
          contentEditable
          onInput={(e) => onChange?.(e.currentTarget.innerHTML)}
          onBlur={(e) => onChange?.(e.currentTarget.innerHTML)}
          data-placeholder={placeholder}
          className="min-h-[8rem] px-3 py-2 text-sm text-gray-900 focus:outline-none [&:empty]:before:text-gray-400 [&:empty]:before:content-[attr(data-placeholder)]"
        />
      </div>
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : (
        helperText && <p className="mt-1 text-xs text-gray-500">{helperText}</p>
      )}
    </div>
  )
}
