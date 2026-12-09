import { SITE_CONFIG } from '@/config/site'

function chatLink(value) {
  let digits = String(value ?? '').replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  else if (digits.startsWith('0')) digits = `92${digits.slice(1)}`
  return /^\d{10,15}$/.test(digits) ? `https://wa.me/${digits}` : null
}

/** A lightweight direct chat link; no third-party widget or tracking script. */
export function WhatsAppButton({ number }) {
  const href = chatLink(number || SITE_CONFIG.contact.whatsapp)
  if (!href) return null

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Jasmine on WhatsApp (opens in a new tab)"
      className="group fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 inline-flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/90 bg-[#128c7e] text-white shadow-[0_6px_24px_rgba(0,0,0,0.22)] transition-colors hover:bg-[#075e54] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#128c7e] sm:right-6 sm:bottom-6 print:hidden"
    >
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="h-8 w-8" fill="none">
        <path
          d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.5L3 20.5l1.3-4.8A8.5 8.5 0 1 1 20.5 11.7Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="m8.1 7.2 1.2 2.6-.9 1.1c.8 1.6 2 2.8 3.6 3.6l1.1-.9 2.6 1.2c.2.1.3.3.2.6-.3 1.2-1.2 1.8-2.3 1.6-3.7-.8-6.6-3.7-7.4-7.4-.2-1.1.4-2 1.6-2.3.1-.1.3-.1.3-.1Z"
          fill="currentColor"
        />
      </svg>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-full mr-3 hidden rounded-lg bg-[#075e54] px-3 py-2 text-sm font-medium whitespace-nowrap text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 sm:block"
      >
        Chat on WhatsApp
      </span>
    </a>
  )
}
