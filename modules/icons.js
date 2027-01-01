// Bespoke Luxury Obsidian & Rose-Gold Vector Icon System
// Tier 1: APP_ICONS — Multi-layered metallic/gemstone gradient emblems for desktop tiles & app headers
// Tier 2: ICONS — Precision architectural dual-tone micro-icons for buttons, tabs, badges & HUDs (zero cheap emojis)

export const APP_ICONS = {
  bounty: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-bounty-1" x1="6" y1="4" x2="30" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffd1e6"/><stop offset="52%" stop-color="#f472b6"/><stop offset="100%" stop-color="#be185d"/>
      </linearGradient>
      <linearGradient id="dp-g-bounty-2" x1="12" y1="10" x2="24" y2="26" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#eab676"/>
      </linearGradient>
    </defs>
    <circle cx="18" cy="18" r="12.5" stroke="url(#dp-g-bounty-1)" stroke-width="1.5" stroke-opacity="0.72"/>
    <circle cx="18" cy="18" r="8.2" fill="url(#dp-g-bounty-1)" fill-opacity="0.16" stroke="url(#dp-g-bounty-1)" stroke-width="1.35"/>
    <path d="M18 3.2v5.2M18 27.6v5.2M3.2 18h5.2M27.6 18h5.2" stroke="url(#dp-g-bounty-2)" stroke-width="1.75" stroke-linecap="round"/>
    <path d="M18 12.2 22.8 18 18 23.8 13.2 18 18 12.2Z" fill="url(#dp-g-bounty-2)" fill-opacity="0.92"/>
    <circle cx="18" cy="18" r="1.7" fill="#1a0c18"/>
  </svg>`,

  intel: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-intel-1" x1="7" y1="4" x2="29" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ede9fe"/><stop offset="55%" stop-color="#a78bfa"/><stop offset="100%" stop-color="#6d28d9"/>
      </linearGradient>
      <linearGradient id="dp-g-intel-2" x1="12" y1="13" x2="24" y2="25" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
    </defs>
    <path d="M9.2 5.2h11.3l6.3 6.3v18.1a2.4 2.4 0 0 1-2.4 2.4H9.2a2.4 2.4 0 0 1-2.4-2.4V7.6a2.4 2.4 0 0 1 2.4-2.4Z" fill="url(#dp-g-intel-1)" fill-opacity="0.16" stroke="url(#dp-g-intel-1)" stroke-width="1.5"/>
    <path d="M20.5 5.2v5.4a1.2 1.2 0 0 0 1.2 1.2h5.1" stroke="url(#dp-g-intel-1)" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M10.8 20c1.8-3 4.3-4.6 7.2-4.6s5.4 1.6 7.2 4.6c-1.8 3-4.3 4.6-7.2 4.6s-5.4-1.6-7.2-4.6Z" fill="url(#dp-g-intel-2)" fill-opacity="0.22" stroke="url(#dp-g-intel-2)" stroke-width="1.5"/>
    <circle cx="18" cy="20" r="2.2" fill="url(#dp-g-intel-2)"/>
    <path d="M11 11.4h5.6" stroke="#ddd6fe" stroke-width="1.4" stroke-linecap="round" stroke-opacity="0.8"/>
  </svg>`,

  market: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-mkt-1" x1="5" y1="5" x2="31" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef3c7"/><stop offset="50%" stop-color="#eab676"/><stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
      <linearGradient id="dp-g-mkt-2" x1="11" y1="14" x2="25" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fbcfe8"/><stop offset="100%" stop-color="#ec4899"/>
      </linearGradient>
    </defs>
    <path d="M18 4.4 29.8 11v14L18 31.6 6.2 25V11L18 4.4Z" fill="url(#dp-g-mkt-1)" fill-opacity="0.14" stroke="url(#dp-g-mkt-1)" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M18 10.6 24.4 17.6 18 26.2 11.6 17.6 18 10.6Z" fill="url(#dp-g-mkt-2)" fill-opacity="0.28" stroke="url(#dp-g-mkt-1)" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M11.6 17.6h12.8M18 10.6v15.6" stroke="url(#dp-g-mkt-1)" stroke-width="1.15" stroke-opacity="0.72"/>
  </svg>`,

  users: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-club-1" x1="6" y1="4" x2="30" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#d1fae5"/><stop offset="50%" stop-color="#34d399"/><stop offset="100%" stop-color="#047857"/>
      </linearGradient>
      <linearGradient id="dp-g-club-2" x1="10" y1="8" x2="26" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#eab676"/>
      </linearGradient>
    </defs>
    <path d="M18 4.2 29 8.6v8.2c0 7.1-4.6 12.2-11 14.8-6.4-2.6-11-7.7-11-14.8V8.6L18 4.2Z" fill="url(#dp-g-club-1)" fill-opacity="0.16" stroke="url(#dp-g-club-1)" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M18 9.2 20.1 14.3 25.5 14.8 21.4 18.4 22.6 23.8 18 21 13.4 23.8 14.6 18.4 10.5 14.8 15.9 14.3 18 9.2Z" fill="url(#dp-g-club-2)" fill-opacity="0.9"/>
  </svg>`,

  wardrobe: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-wd-1" x1="6" y1="5" x2="30" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fce7f3"/><stop offset="50%" stop-color="#f472b6"/><stop offset="100%" stop-color="#a21caf"/>
      </linearGradient>
      <linearGradient id="dp-g-wd-2" x1="13" y1="4" x2="23" y2="14" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#eab676"/>
      </linearGradient>
    </defs>
    <path d="M18 11.4c0-1.5 2.4-2 2.4-3.8a2.4 2.4 0 1 0-4.8 0" stroke="url(#dp-g-wd-2)" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M18 11.4 5.8 19.6a1.8 1.8 0 0 0 1 3.3h22.4a1.8 1.8 0 0 0 1-3.3L18 11.4Z" fill="url(#dp-g-wd-1)" fill-opacity="0.2" stroke="url(#dp-g-wd-1)" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M11 22.9v5.4a1.6 1.6 0 0 0 1.6 1.6h10.8a1.6 1.6 0 0 0 1.6-1.6v-5.4" fill="url(#dp-g-wd-1)" fill-opacity="0.14" stroke="url(#dp-g-wd-1)" stroke-width="1.45"/>
    <path d="M18 14.8l1.2 2.5 2.5 1.2-2.5 1.2-1.2 2.5-1.2-2.5-2.5-1.2 2.5-1.2 1.2-2.5Z" fill="url(#dp-g-wd-2)"/>
  </svg>`,

  archive: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-arc-1" x1="5" y1="5" x2="31" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#e0f2fe"/><stop offset="52%" stop-color="#56ccf2"/><stop offset="100%" stop-color="#0284c7"/>
      </linearGradient>
      <linearGradient id="dp-g-arc-2" x1="12" y1="10" x2="24" y2="26" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#7dd3fc"/>
      </linearGradient>
    </defs>
    <rect x="6" y="4.8" width="24" height="26.4" rx="4.2" fill="url(#dp-g-arc-1)" fill-opacity="0.16" stroke="url(#dp-g-arc-1)" stroke-width="1.5"/>
    <circle cx="18" cy="14" r="3.9" fill="url(#dp-g-arc-2)" fill-opacity="0.88"/>
    <path d="M11.2 26.2c1.4-4 4-5.8 6.8-5.8s5.4 1.8 6.8 5.8" fill="url(#dp-g-arc-2)" fill-opacity="0.34" stroke="url(#dp-g-arc-2)" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M9.4 9h3.2M23.4 9h3.2" stroke="url(#dp-g-arc-1)" stroke-width="1.4" stroke-linecap="round" stroke-opacity="0.75"/>
  </svg>`,

  live: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-live-1" x1="4" y1="8" x2="32" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffe4e6"/><stop offset="50%" stop-color="#fb7185"/><stop offset="100%" stop-color="#be123c"/>
      </linearGradient>
      <radialGradient id="dp-g-live-2" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#fff1f2"/><stop offset="100%" stop-color="#f43f5e"/>
      </radialGradient>
    </defs>
    <rect x="4.5" y="9" width="19.5" height="18" rx="4.2" fill="url(#dp-g-live-1)" fill-opacity="0.18" stroke="url(#dp-g-live-1)" stroke-width="1.55"/>
    <path d="M24 14.6 31.2 10.6v14.8L24 21.4v-6.8Z" fill="url(#dp-g-live-1)" fill-opacity="0.28" stroke="url(#dp-g-live-1)" stroke-width="1.5" stroke-linejoin="round"/>
    <circle cx="14.2" cy="18" r="4.4" stroke="url(#dp-g-live-1)" stroke-width="1.35" stroke-opacity="0.8"/>
    <circle cx="14.2" cy="18" r="2.2" fill="url(#dp-g-live-2)"/>
  </svg>`,

  chat: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-chat-1" x1="5" y1="6" x2="31" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#d1fae5"/><stop offset="52%" stop-color="#34d399"/><stop offset="100%" stop-color="#059669"/>
      </linearGradient>
    </defs>
    <path d="M6.2 10.4A4.4 4.4 0 0 1 10.6 6h14.8a4.4 4.4 0 0 1 4.4 4.4v9.8a4.4 4.4 0 0 1-4.4 4.4H15.6l-6.2 5v-5h1.2a4.4 4.4 0 0 1-4.4-4.4v-9.8Z" fill="url(#dp-g-chat-1)" fill-opacity="0.2" stroke="url(#dp-g-chat-1)" stroke-width="1.55" stroke-linejoin="round"/>
    <circle cx="13" cy="15.3" r="1.65" fill="#ecfdf5"/>
    <circle cx="18" cy="15.3" r="1.65" fill="#a7f3d0"/>
    <circle cx="23" cy="15.3" r="1.65" fill="#6ee7b7"/>
  </svg>`,

  auction: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-auc-1" x1="6" y1="5" x2="30" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef3c7"/><stop offset="50%" stop-color="#eab676"/><stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
    </defs>
    <path d="m20.4 6.2 8.8 8.8-4.8 4.8-8.8-8.8 4.8-4.8Z" fill="url(#dp-g-auc-1)" fill-opacity="0.34" stroke="url(#dp-g-auc-1)" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="m17.6 15.8-10.2 10.2a2.1 2.1 0 0 0 3 3l10.2-10.2" fill="url(#dp-g-auc-1)" fill-opacity="0.2" stroke="url(#dp-g-auc-1)" stroke-width="1.55" stroke-linecap="round"/>
    <rect x="6" y="28.6" width="16.4" height="3.2" rx="1.6" fill="url(#dp-g-auc-1)" fill-opacity="0.88"/>
    <path d="M26.5 6.8 28.4 4.9M30.2 10.5l1.9-1.9" stroke="#fef3c7" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`,

  forum: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-frm-1" x1="5" y1="5" x2="31" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ede9fe"/><stop offset="52%" stop-color="#a78bfa"/><stop offset="100%" stop-color="#7c3aed"/>
      </linearGradient>
    </defs>
    <rect x="5.2" y="6" width="25.6" height="24" rx="4.6" fill="url(#dp-g-frm-1)" fill-opacity="0.16" stroke="url(#dp-g-frm-1)" stroke-width="1.5"/>
    <rect x="9.6" y="10.8" width="16.8" height="3.8" rx="1.9" fill="url(#dp-g-frm-1)" fill-opacity="0.72"/>
    <path d="M10.2 19.2h15.6M10.2 24h9.6" stroke="#ddd6fe" stroke-width="1.75" stroke-linecap="round"/>
    <circle cx="24.2" cy="24" r="1.8" fill="#f472b6"/>
  </svg>`,

  vault: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-vlt-1" x1="5" y1="6" x2="31" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fce7f3"/><stop offset="52%" stop-color="#f472b6"/><stop offset="100%" stop-color="#9d174d"/>
      </linearGradient>
      <linearGradient id="dp-g-vlt-2" x1="10" y1="10" x2="26" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#f472b6"/>
      </linearGradient>
    </defs>
    <rect x="5" y="6.2" width="26" height="23.6" rx="4.5" fill="url(#dp-g-vlt-1)" fill-opacity="0.16" stroke="url(#dp-g-vlt-1)" stroke-width="1.55"/>
    <circle cx="13" cy="13.8" r="2.7" fill="url(#dp-g-vlt-2)"/>
    <path d="M30.5 23.4 23 16.2a2.2 2.2 0 0 0-3 0L9.2 27v2.4h17.5a3.8 3.8 0 0 0 3.8-3.8v-2.2Z" fill="url(#dp-g-vlt-1)" fill-opacity="0.34"/>
    <path d="M30.5 23.4 23 16.2a2.2 2.2 0 0 0-3 0L9.2 27" stroke="url(#dp-g-vlt-1)" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,

  trophy: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-trp-1" x1="8" y1="4" x2="28" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fffbeb"/><stop offset="48%" stop-color="#f6c177"/><stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
    </defs>
    <path d="M10.4 6h15.2v8.2a7.6 7.6 0 0 1-15.2 0V6Z" fill="url(#dp-g-trp-1)" fill-opacity="0.3" stroke="url(#dp-g-trp-1)" stroke-width="1.55"/>
    <path d="M10.4 9.2H6.2v3.2a4.4 4.4 0 0 0 4.2 4.4M25.6 9.2h4.2v3.2a4.4 4.4 0 0 1-4.2 4.4" stroke="url(#dp-g-trp-1)" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M18 21.8v5" stroke="url(#dp-g-trp-1)" stroke-width="1.75"/>
    <rect x="11.2" y="26.8" width="13.6" height="3.8" rx="1.9" fill="url(#dp-g-trp-1)" fill-opacity="0.88"/>
    <path d="M18 10l1.1 2.2 2.4.3-1.8 1.6.4 2.4L18 15.3l-2.1 1.2.4-2.4-1.8-1.6 2.4-.3L18 10Z" fill="#fffbeb"/>
  </svg>`,

  zap: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-zap-1" x1="6" y1="4" x2="30" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffd1e6"/><stop offset="50%" stop-color="#f472b6"/><stop offset="100%" stop-color="#9333ea"/>
      </linearGradient>
      <linearGradient id="dp-g-zap-2" x1="12" y1="7" x2="24" y2="29" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#fb7185"/>
      </linearGradient>
    </defs>
    <path d="M18 4.2 29.8 11v14L18 31.8 6.2 25V11L18 4.2Z" fill="url(#dp-g-zap-1)" fill-opacity="0.16" stroke="url(#dp-g-zap-1)" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M19.8 7.8 11.4 19h6.2l-1.4 9.2L24.6 17h-6.2l1.4-9.2Z" fill="url(#dp-g-zap-2)" stroke="#fff1f2" stroke-width="1.1" stroke-linejoin="round"/>
  </svg>`,

  compass: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-cmp-1" x1="5" y1="5" x2="31" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ede9fe"/><stop offset="50%" stop-color="#c084fc"/><stop offset="100%" stop-color="#6d28d9"/>
      </linearGradient>
      <linearGradient id="dp-g-cmp-2" x1="11" y1="11" x2="25" y2="25" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#f472b6"/>
      </linearGradient>
    </defs>
    <circle cx="18" cy="18" r="13" fill="url(#dp-g-cmp-1)" fill-opacity="0.16" stroke="url(#dp-g-cmp-1)" stroke-width="1.5"/>
    <circle cx="18" cy="18" r="9.4" stroke="url(#dp-g-cmp-1)" stroke-width="1" stroke-dasharray="2.4 2.4" stroke-opacity="0.65"/>
    <path d="m24.6 11.4-3.8 9.4-9.4 3.8 3.8-9.4 9.4-3.8Z" fill="url(#dp-g-cmp-2)" fill-opacity="0.9"/>
    <circle cx="18" cy="18" r="2" fill="#171128"/>
  </svg>`,

  calendar: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-cal-1" x1="5" y1="6" x2="31" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#d1fae5"/><stop offset="52%" stop-color="#34d399"/><stop offset="100%" stop-color="#047857"/>
      </linearGradient>
    </defs>
    <rect x="5.4" y="7.6" width="25.2" height="22.8" rx="4.4" fill="url(#dp-g-cal-1)" fill-opacity="0.16" stroke="url(#dp-g-cal-1)" stroke-width="1.55"/>
    <path d="M5.4 14.4h25.2V12a4.4 4.4 0 0 0-4.4-4.4H9.8A4.4 4.4 0 0 0 5.4 12v2.4Z" fill="url(#dp-g-cal-1)" fill-opacity="0.34"/>
    <path d="M12.4 4.8v5.4M23.6 4.8v5.4" stroke="#ecfdf5" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="10.4" y="18.6" width="4.2" height="4.2" rx="1.2" fill="#a7f3d0"/>
    <rect x="15.9" y="18.6" width="4.2" height="4.2" rx="1.2" fill="#6ee7b7"/>
    <rect x="21.4" y="18.6" width="4.2" height="4.2" rx="1.2" fill="#fde68a"/>
  </svg>`,

  lorebook: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-lb-1" x1="6" y1="4" x2="30" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#e0f2fe"/><stop offset="52%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#1d4ed8"/>
      </linearGradient>
      <linearGradient id="dp-g-lb-2" x1="12" y1="10" x2="24" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#eab676"/>
      </linearGradient>
    </defs>
    <path d="M7.2 8.2A3.6 3.6 0 0 1 10.8 4.6h18v22.2h-18a3.6 3.6 0 0 0-3.6 3.6V8.2Z" fill="url(#dp-g-lb-1)" fill-opacity="0.18" stroke="url(#dp-g-lb-1)" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M7.2 28.4a3.2 3.2 0 0 1 3.2-3.2h18.4v6.2H10.4a3.2 3.2 0 0 1-3.2-3Z" fill="url(#dp-g-lb-1)" fill-opacity="0.3" stroke="url(#dp-g-lb-1)" stroke-width="1.45"/>
    <path d="M18.6 10.2l1.4 3 3 1.4-3 1.4-1.4 3-1.4-3-3-1.4 3-1.4 1.4-3Z" fill="url(#dp-g-lb-2)"/>
  </svg>`,

  comic: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-cmc-1" x1="5" y1="4" x2="31" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fae8ff"/><stop offset="50%" stop-color="#c084fc"/><stop offset="100%" stop-color="#7e22ce"/>
      </linearGradient>
      <linearGradient id="dp-g-cmc-2" x1="10" y1="8" x2="26" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#f472b6"/>
      </linearGradient>
    </defs>
    <rect x="5.2" y="5.2" width="25.6" height="25.6" rx="4.2" fill="url(#dp-g-cmc-1)" fill-opacity="0.14" stroke="url(#dp-g-cmc-1)" stroke-width="1.5"/>
    <rect x="8.2" y="8.2" width="11" height="9" rx="1.5" fill="url(#dp-g-cmc-1)" fill-opacity="0.28" stroke="url(#dp-g-cmc-1)" stroke-width="1.2"/>
    <rect x="21.2" y="8.2" width="6.6" height="9" rx="1.5" fill="url(#dp-g-cmc-2)" fill-opacity="0.28" stroke="url(#dp-g-cmc-2)" stroke-width="1.2"/>
    <rect x="8.2" y="19.2" width="19.6" height="8.6" rx="1.5" fill="url(#dp-g-cmc-1)" fill-opacity="0.22" stroke="url(#dp-g-cmc-1)" stroke-width="1.2"/>
    <path d="M11 22.2h8.5a2 2 0 0 1 2 2v1.2l-2.6-1.2H11v-2Z" fill="url(#dp-g-cmc-2)"/>
  </svg>`,

  settings: `<svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dp-g-set-1" x1="5" y1="5" x2="31" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#f8fafc"/><stop offset="50%" stop-color="#f472b6"/><stop offset="100%" stop-color="#831843"/>
      </linearGradient>
    </defs>
    <circle cx="18" cy="18" r="11.6" fill="url(#dp-g-set-1)" fill-opacity="0.14" stroke="url(#dp-g-set-1)" stroke-width="1.5" stroke-dasharray="4.2 2.4"/>
    <circle cx="18" cy="18" r="7.4" stroke="url(#dp-g-set-1)" stroke-width="1.5"/>
    <circle cx="18" cy="18" r="3" fill="url(#dp-g-set-1)"/>
    <path d="M18 3.6v3.2M18 29.2v3.2M3.6 18h3.2M29.2 18h3.2" stroke="#fbcfe8" stroke-width="1.7" stroke-linecap="round"/>
  </svg>`
};

export const ICONS = {
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2.2" width="12" height="19.6" rx="3" fill="currentColor" fill-opacity="0.15"/><path d="M10.2 5h3.6"/><circle cx="12" cy="18.2" r="0.95" fill="currentColor" stroke="none"/></svg>',
  bounty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8" fill="currentColor" fill-opacity="0.12"/><path d="M12 2.2v3.2M12 18.6v3.2M2.2 12h3.2M18.6 12h3.2"/><path d="M12 8.4 15.6 12 12 15.6 8.4 12 12 8.4Z" fill="currentColor" fill-opacity="0.32"/></svg>',
  intel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 4.4A2.4 2.4 0 0 1 7.9 2H14.6l4 4v13.6a2.4 2.4 0 0 1-2.4 2.4H7.9a2.4 2.4 0 0 1-2.4-2.4V4.4Z" fill="currentColor" fill-opacity="0.14"/><path d="M14.6 2v4h4"/><circle cx="11.5" cy="12.5" r="2.6" fill="currentColor" fill-opacity="0.26"/><path d="m13.5 14.5 2.3 2.3"/></svg>',
  market: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4L12 2.8Z" fill="currentColor" fill-opacity="0.14"/><path d="M12 7.2 16.2 12 12 16.8 7.8 12 12 7.2Z" fill="currentColor" fill-opacity="0.28"/></svg>',
  auction: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m13.8 3.6 6 6-3.2 3.2-6-6 3.2-3.2Z" fill="currentColor" fill-opacity="0.28"/><path d="m11.8 10.6-6.8 6.8a1.4 1.4 0 0 0 2 2l6.8-6.8"/><path d="M3.5 20h11.6"/></svg>',
  live: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.8" y="5.8" width="13.8" height="12.4" rx="2.8" fill="currentColor" fill-opacity="0.15"/><path d="m16.6 9.8 4.6-2.6v9.6l-4.6-2.6V9.8Z" fill="currentColor" fill-opacity="0.26"/><circle cx="9.6" cy="12" r="2" fill="currentColor" stroke="none"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.8 6.8A3 3 0 0 1 6.8 3.8h10.4a3 3 0 0 1 3 3v6.6a3 3 0 0 1-3 3H10.2l-4.2 3.4v-3.4h.8a3 3 0 0 1-3-3V6.8Z" fill="currentColor" fill-opacity="0.16"/><circle cx="8.8" cy="10.2" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="10.2" r="1" fill="currentColor" stroke="none"/><circle cx="15.2" cy="10.2" r="1" fill="currentColor" stroke="none"/></svg>',
  forum: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="3.8" width="17.6" height="16.4" rx="3" fill="currentColor" fill-opacity="0.14"/><path d="M7 8.4h10M7 12.2h10M7 16h6"/></svg>',
  vault: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3" fill="currentColor" fill-opacity="0.14"/><circle cx="8.6" cy="9.4" r="1.7" fill="currentColor" fill-opacity="0.38"/><path d="m21 15.8-4.8-4.6a1.5 1.5 0 0 0-2.1 0L6.8 18.4"/></svg>',
  lorebook: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.4 5.4A2.6 2.6 0 0 1 7 2.8h12.6v15.8H7a2.6 2.6 0 0 0-2.6 2.6V5.4Z" fill="currentColor" fill-opacity="0.16"/><path d="M4.4 18.8A2.4 2.4 0 0 1 6.8 16.4h12.8v4.8H6.8a2.4 2.4 0 0 1-2.4-2.4Z" fill="currentColor" fill-opacity="0.24"/><path d="M8.8 7.8h6.8M8.8 11.2h4.6"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2" fill="currentColor" fill-opacity="0.28"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/><circle cx="12" cy="12" r="7" stroke-opacity="0.45"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m3.4 10.6 8.6-7.4 8.6 7.4v.4a.8.8 0 0 1-.8.8h-1.4v6.8a1.8 1.8 0 0 1-1.8 1.8H7.4a1.8 1.8 0 0 1-1.8-1.8v-6.8H4.2a.8.8 0 0 1-.8-.8v-.4Z" fill="currentColor" fill-opacity="0.16"/><path d="M9.6 20.4v-5a1.2 1.2 0 0 1 1.2-1.2h2.4a1.2 1.2 0 0 1 1.2 1.2v5"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m14.8 17.6-5.6-5.6 5.6-5.6"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.2 6.8 6.8 17.2M6.8 6.8l10.4 10.4"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.2 12a8.2 8.2 0 1 1-2.4-5.8"/><path d="M20.5 3.8v5h-5"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.6 14.3 9.7 21.4 12l-7.1 2.3L12 21.4l-2.3-7.1L2.6 12l7.1-2.3L12 2.6Z" fill="currentColor" fill-opacity="0.28"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="4.2" width="17.6" height="15.6" rx="2.8" fill="currentColor" fill-opacity="0.14"/><circle cx="8.6" cy="9.4" r="1.6" fill="currentColor" fill-opacity="0.36"/><path d="m20.8 15.8-4.6-4.4a1.4 1.4 0 0 0-2 0L7.4 18.2"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m21.4 2.8-7 18.4-3.4-8-8-3.4 18.4-7Z" fill="currentColor" fill-opacity="0.24"/><path d="M21.4 2.8 11 13.2"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4.8" y="10.4" width="14.4" height="10.4" rx="2.6" fill="currentColor" fill-opacity="0.18"/><path d="M8.2 10.4V7.4a3.8 3.8 0 0 1 7.6 0v3"/><circle cx="12" cy="15.2" r="1.3" fill="currentColor" stroke="none"/></svg>',
  crown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3 16.8 2-8.8 5 4 2-6.2 2 6.2 5-4 2 8.8H3Z" fill="currentColor" fill-opacity="0.26"/><path d="M4.5 20h15"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.2" r="3.6" fill="currentColor" fill-opacity="0.24"/><path d="M5 19.8c1.2-3.4 3.7-5 7-5s5.8 1.6 7 5" fill="currentColor" fill-opacity="0.14"/></svg>',
  willFragile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.6 4.4 9.6 12 21.4 19.6 9.6 12 2.6Z" fill="currentColor" fill-opacity="0.16"/><path d="M12 2.6 10.2 9.6 13.6 13 11.4 18"/></svg>',
  willNormal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2.8 20 12 12 21.2 4 12 12 2.8" fill="currentColor" fill-opacity="0.16"/><circle cx="12" cy="12" r="2.4" fill="currentColor" fill-opacity="0.34"/></svg>',
  willSolid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.4 4.4 5.8v5.8c0 5.2 3.2 8.8 7.6 10.2 4.4-1.4 7.6-5 7.6-10.2V5.8L12 2.4Z" fill="currentColor" fill-opacity="0.2"/></svg>',
  willBroken: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.4 4.4 5.8v5.8c0 5.2 3.2 8.8 7.6 10.2 4.4-1.4 7.6-5 7.6-10.2V5.8L12 2.4Z" fill="currentColor" fill-opacity="0.16"/><path d="m13.2 6.4-3 5.2h3.6l-3 5.6"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5.6 6.6h12.8l-1 13a2 2 0 0 1-2 1.8H8.6a2 2 0 0 1-2-1.8l-1-13Z" fill="currentColor" fill-opacity="0.16"/><path d="M3.6 6.6h16.8M9.2 6.6V4.4A1.4 1.4 0 0 1 10.6 3h2.8a1.4 1.4 0 0 1 1.4 1.4v2.2M10 11v5.8M14 11v5.8"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="19.6 6.8 9.6 16.8 4.8 12"/></svg>',
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.2 13.4 5 9.2 9.2 5"/><path d="M5 9.2h9a4.8 4.8 0 0 1 0 9.6h-3.4"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15.2v3.2A2.2 2.2 0 0 0 6.2 20.6h11.6a2.2 2.2 0 0 0 2.2-2.2v-3.2"/><path d="M12 3.4v11.2M7.8 10.6 12 14.8l4.2-4.2"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15.2v3.2A2.2 2.2 0 0 0 6.2 20.6h11.6a2.2 2.2 0 0 0 2.2-2.2v-3.2"/><path d="M12 14.8V3.6M7.8 7.6 12 3.4l4.2 4.2"/></svg>',
  pulse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.6 12h4l2.8-6.4 4.4 12.8 2.8-6.4h4.8"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5.4v13.2M5.4 12h13.2"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="2.6" fill="currentColor" fill-opacity="0.32"/></svg>',
  archive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.8" y="3.2" width="16.4" height="17.6" rx="2.8" fill="currentColor" fill-opacity="0.14"/><circle cx="12" cy="9.4" r="2.6" fill="currentColor" fill-opacity="0.28"/><path d="M7.2 17.8c1-2.4 2.6-3.6 4.8-3.6s3.8 1.2 4.8 3.6"/></svg>',
  userPlus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9.2" cy="8.2" r="3.4" fill="currentColor" fill-opacity="0.22"/><path d="M3.2 19.4c1-3 3.2-4.4 6-4.4s5 1.4 6 4.4"/><path d="M18.6 7.8v6M15.6 10.8h6"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.6 8.6A2.4 2.4 0 0 1 6 6.2h2l1.3-2h5.4l1.3 2h2a2.4 2.4 0 0 1 2.4 2.4v8.8a2.4 2.4 0 0 1-2.4 2.4H6a2.4 2.4 0 0 1-2.4-2.4V8.6Z" fill="currentColor" fill-opacity="0.15"/><circle cx="12" cy="13" r="3.4" fill="currentColor" fill-opacity="0.24"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.8h10v5.4a5 5 0 0 1-10 0V3.8Z" fill="currentColor" fill-opacity="0.24"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14.2v3.6M8 20.6h8"/></svg>',
  zap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="13.2 2.4 4 13.6 11.8 13.6 10.8 21.6 20 10.4 12.2 10.4 13.2 2.4" fill="currentColor" fill-opacity="0.28"/></svg>',
  compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.8" fill="currentColor" fill-opacity="0.14"/><polygon points="16.2 7.8 13.8 13.8 7.8 16.2 10.2 10.2 16.2 7.8" fill="currentColor" fill-opacity="0.34"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="4.8" width="17.6" height="16" rx="2.8" fill="currentColor" fill-opacity="0.14"/><path d="M3.2 9.8h17.6M8 2.8v4M16 2.8v4"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8.2" r="3.2" fill="currentColor" fill-opacity="0.22"/><path d="M2.8 19.4c1.1-2.8 3.2-4.4 6.2-4.4s5.1 1.6 6.2 4.4"/><circle cx="17" cy="9.2" r="2.4" fill="currentColor" fill-opacity="0.18"/><path d="M16.2 14.8c2 .3 3.8 1.5 4.8 4"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="8.8" y="8.8" width="11.6" height="11.6" rx="2.4" fill="currentColor" fill-opacity="0.18"/><path d="M5.6 15.2H4.8a2 2 0 0 1-2-2V4.8a2 2 0 0 1 2-2h8.4a2 2 0 0 1 2 2v.8"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12.2 2.4c.8 3.5 4.2 5.4 4.2 9.4A4.4 4.4 0 0 1 12 16.2a4.4 4.4 0 0 1-4.4-4.4c0-1.5.6-2.9 1.6-4-.2 1.6.8 2.6 1.8 2.6-.2-2.6.3-5.4 1.2-8Z" fill="currentColor" fill-opacity="0.28"/><path d="M12 21.6c4.6 0 7.8-3.2 7.8-7.6 0-2.8-1.3-5.1-3-6.8"/></svg>',
  wardrobe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.6a2 2 0 1 0-2-2c0 1.1 2 2 2 2Z"/><path d="M12 6.6 3.6 12.6a1.4 1.4 0 0 0 .8 2.5h15.2a1.4 1.4 0 0 0 .8-2.5L12 6.6Z" fill="currentColor" fill-opacity="0.2"/><path d="M6.6 15.1v4.2a1 1 0 0 0 1 1h8.8a1 1 0 0 0 1-1v-4.2"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.4 12s3.6-6.2 9.6-6.2S21.6 12 21.6 12s-3.6 6.2-9.6 6.2S2.4 12 2.4 12Z" fill="currentColor" fill-opacity="0.14"/><circle cx="12" cy="12" r="2.8" fill="currentColor" fill-opacity="0.34"/></svg>',
  gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="8" width="17" height="4" rx="1.2" fill="currentColor" fill-opacity="0.24"/><path d="M5.2 12h13.6v7.4a1.6 1.6 0 0 1-1.6 1.6H6.8a1.6 1.6 0 0 1-1.6-1.6V12Z" fill="currentColor" fill-opacity="0.14"/><path d="M12 8v13M12 8H8.6a2.1 2.1 0 1 1 0-4.2C10.8 3.8 12 8 12 8Zm0 0h3.4a2.1 2.1 0 1 0 0-4.2C13.2 3.8 12 8 12 8Z"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M16.4 3.6a2.1 2.1 0 0 1 3 3L8.8 17.2l-4.4 1.2 1.2-4.4L16.4 3.6Z" fill="currentColor" fill-opacity="0.2"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s6.5-5.6 6.5-10.8a6.5 6.5 0 1 0-13 0C5.5 15.4 12 21 12 21Z" fill="currentColor" fill-opacity="0.18"/><circle cx="12" cy="10.2" r="2.2" fill="currentColor" fill-opacity="0.36"/></svg>',
  film: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.2" width="18" height="15.6" rx="2.6" fill="currentColor" fill-opacity="0.14"/><path d="M7.2 4.2v15.6M16.8 4.2v15.6M3 12h18M3 8.2h4.2M3 15.8h4.2M16.8 8.2H21M16.8 15.8H21"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13.8a4.2 4.2 0 0 0 6 0l2.8-2.8a4.2 4.2 0 0 0-6-6L11.2 6.6"/><path d="M14 10.2a4.2 4.2 0 0 0-6 0l-2.8 2.8a4.2 4.2 0 0 0 6 6l1.6-1.6"/></svg>',
  monitor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.8" y="4" width="18.4" height="12.6" rx="2.4" fill="currentColor" fill-opacity="0.15"/><path d="M8.4 20h7.2M12 16.6V20"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 21 7.8 12 12.6 3 7.8 12 3" fill="currentColor" fill-opacity="0.24"/><path d="m3 12.2 9 4.8 9-4.8M3 16.4l9 4.8 9-4.8"/></svg>',
  folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.4 6.6A2.2 2.2 0 0 1 5.6 4.4h4.2l2 2.2h6.6a2.2 2.2 0 0 1 2.2 2.2v8.8a2.2 2.2 0 0 1-2.2 2.2H5.6a2.2 2.2 0 0 1-2.2-2.2V6.6Z" fill="currentColor" fill-opacity="0.16"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7.8h12l1.2 12a1.8 1.8 0 0 1-1.8 2H6.6a1.8 1.8 0 0 1-1.8-2L6 7.8Z" fill="currentColor" fill-opacity="0.16"/><path d="M9 7.8V6a3 3 0 0 1 6 0v1.8"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7.2 18.6h10.2a4 4 0 0 0 .8-7.9A5.4 5.4 0 0 0 7.6 9.4a3.6 3.6 0 0 0-.4 9.2Z" fill="currentColor" fill-opacity="0.18"/></svg>',
  server: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4" width="17" height="6.4" rx="2" fill="currentColor" fill-opacity="0.16"/><rect x="3.5" y="13.6" width="17" height="6.4" rx="2" fill="currentColor" fill-opacity="0.16"/><circle cx="7.4" cy="7.2" r="0.9" fill="currentColor" stroke="none"/><circle cx="7.4" cy="16.8" r="0.9" fill="currentColor" stroke="none"/></svg>',
  wrench: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4.4 4.4 0 0 0-5.4 5.4l-5.5 5.5a1.8 1.8 0 1 0 2.6 2.6l5.5-5.5a4.4 4.4 0 0 0 5.4-5.4l-2.4 2.4-2.6-2.6 2.4-2.4Z" fill="currentColor" fill-opacity="0.18"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M10.4 3.8 2.8 17.2a1.8 1.8 0 0 0 1.6 2.7h15.2a1.8 1.8 0 0 0 1.6-2.7L13.6 3.8a1.8 1.8 0 0 0-3.2 0Z" fill="currentColor" fill-opacity="0.16"/><path d="M12 9.4v4.4"/><circle cx="12" cy="16.8" r="0.9" fill="currentColor" stroke="none"/></svg>',
  thumbUp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 10.6v9.6H4.2a1.2 1.2 0 0 1-1.2-1.2v-7.2a1.2 1.2 0 0 1 1.2-1.2h3.3Zm0 0 3.4-6.4a2.2 2.2 0 0 1 3.4 2.1l-.8 3.5h5.1a2 2 0 0 1 2 2.4l-1.2 6.2a2.2 2.2 0 0 1-2.2 1.8H7.5" fill="currentColor" fill-opacity="0.16"/></svg>',
  scroll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.8h10.8a2.2 2.2 0 0 1 2.2 2.2v12.2a2.2 2.2 0 0 1-2.2 2.2H6.4A2.4 2.4 0 0 1 4 18V6.2A2.4 2.4 0 0 1 6.4 3.8H7Z" fill="currentColor" fill-opacity="0.14"/><path d="M8.5 8.6h7M8.5 12.2h7M8.5 15.8h4.5"/></svg>',
  door: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5.4 20.6V4.4A1.6 1.6 0 0 1 7 2.8h10a1.6 1.6 0 0 1 1.6 1.6v16.2" fill="currentColor" fill-opacity="0.14"/><path d="M3 20.6h18"/><circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/></svg>',
  palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 0 0 0 18h1.5a2.2 2.2 0 0 0 1.6-3.7 2.2 2.2 0 0 1 1.6-3.7h1.8A3.5 3.5 0 0 0 21 10.1C21 6.2 17 3 12 3Z" fill="currentColor" fill-opacity="0.16"/><circle cx="7.8" cy="10.2" r="1" fill="currentColor" stroke="none"/><circle cx="11.2" cy="7.4" r="1" fill="currentColor" stroke="none"/><circle cx="15.4" cy="8.4" r="1" fill="currentColor" stroke="none"/></svg>',
  comic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="2.8" fill="currentColor" fill-opacity="0.12"/><rect x="5.6" y="5.6" width="7" height="5.6" rx="1" fill="currentColor" fill-opacity="0.22"/><rect x="14.4" y="5.6" width="4" height="5.6" rx="1" fill="currentColor" fill-opacity="0.22"/><rect x="5.6" y="13" width="12.8" height="5.4" rx="1" fill="currentColor" fill-opacity="0.18"/></svg>',
  bookOpen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 5.2A2.2 2.2 0 0 1 4.7 3H11v16H4.7a2.2 2.2 0 0 0-2.2 2V5.2Z" fill="currentColor" fill-opacity="0.14"/><path d="M21.5 5.2A2.2 2.2 0 0 0 19.3 3H13v16h6.3a2.2 2.2 0 0 1 2.2 2V5.2Z" fill="currentColor" fill-opacity="0.2"/></svg>',
  arrowUp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  award: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="5.2" fill="currentColor" fill-opacity="0.2"/><path d="M8.6 13.2 7 21l5-2.6 5 2.6-1.6-7.8"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.6 4.4 6v5.8c0 5 3.2 8.6 7.6 10 4.4-1.4 7.6-5 7.6-10V6L12 2.6Z" fill="currentColor" fill-opacity="0.16"/><path d="m9 12 2 2 4-4"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.4s-7.6-4.8-9.2-9.2C1.7 8 3.8 4.6 7.2 4.6c2 0 3.6 1.1 4.8 2.7 1.2-1.6 2.8-2.7 4.8-2.7 3.4 0 5.5 3.4 4.4 6.6-1.6 4.4-9.2 9.2-9.2 9.2Z" fill="currentColor" fill-opacity="0.22"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.8" fill="currentColor" fill-opacity="0.14"/><path d="M12 7.2V12l3.4 2"/></svg>',
  network: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5.2" r="2.6" fill="currentColor" fill-opacity="0.26"/><circle cx="5.4" cy="17.6" r="2.6" fill="currentColor" fill-opacity="0.22"/><circle cx="18.6" cy="17.6" r="2.6" fill="currentColor" fill-opacity="0.22"/><path d="M10.5 7.4 6.8 15.2M13.5 7.4l3.7 7.8M8 17.6h8"/></svg>',
  brain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 4.2A3.3 3.3 0 0 0 6.2 7.5a3.2 3.2 0 0 0-1.6 5.4A3.4 3.4 0 0 0 7.4 18.8h2.6V4.2h-.5ZM14.5 4.2a3.3 3.3 0 0 1 3.3 3.3 3.2 3.2 0 0 1 1.6 5.4 3.4 3.4 0 0 1-2.8 5.9H14V4.2h.5Z" fill="currentColor" fill-opacity="0.16"/><path d="M12 4.2v14.6M7.5 9.5c1.1 0 1.8.6 2.5 1.4M16.5 9.5c-1.1 0-1.8.6-2.5 1.4"/></svg>',
  target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.6" fill="currentColor" fill-opacity="0.1"/><circle cx="12" cy="12" r="4.8" stroke-opacity="0.72"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>',
  chess: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="6.2" r="2.6" fill="currentColor" fill-opacity="0.28"/><path d="M8.6 10.2h6.8l-1.2 5.4H9.8l-1.2-5.4Z" fill="currentColor" fill-opacity="0.18"/><path d="M7.2 19.6h9.6l-1.4-4H8.6l-1.4 4ZM5.4 21h13.2"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="6.5 4.5 19.5 12 6.5 19.5 6.5 4.5" fill="currentColor" fill-opacity="0.28"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4.8" width="4.2" height="14.4" rx="1.2" fill="currentColor" fill-opacity="0.26"/><rect x="13.8" y="4.8" width="4.2" height="14.4" rx="1.2" fill="currentColor" fill-opacity="0.26"/></svg>',
  swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg>',
  chevDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6.4 9.2 5.6 5.6 5.6-5.6"/></svg>',
  chevRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9.2 6.4 5.6 5.6-5.6 5.6"/></svg>',
  chevUp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6.4 14.8 5.6-5.6 5.6 5.6"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2.8 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17l-5.6 3 1.1-6.2-4.5-4.4 6.2-.9L12 2.8Z" fill="currentColor" fill-opacity="0.26"/></svg>'
};

let _icoInstanceSeq = 0;

function scopeSvgIds(svg) {
  if (!svg || !svg.includes('id=')) return svg;
  const suffix = `_i${++_icoInstanceSeq}`;
  const ids = new Set();
  const idRe = /\bid="([^"]+)"/g;
  let m;
  while ((m = idRe.exec(svg)) !== null) ids.add(m[1]);
  if (!ids.size) return svg;
  let out = svg;
  for (const id of ids) {
    const escId = id.replace(/[.*+?^${}()|[\]\\]/g, ch => '\\' + ch);
    out = out
      .replace(new RegExp(`\\bid="${escId}"`, 'g'), `id="${id}${suffix}"`)
      .replace(new RegExp(`url\\(#${escId}\\)`, 'g'), `url(#${id}${suffix})`)
      .replace(new RegExp(`href="#${escId}"`, 'g'), `href="#${id}${suffix}"`);
  }
  return out;
}

export function ico(name, cls = 'dp-ico') {
  return `<span class="${cls}" aria-hidden="true">${scopeSvgIds(ICONS[name] || ICONS.spark)}</span>`;
}

export function appIco(name, cls = 'dp-ico dp-ico-app') {
  return `<span class="${cls}" aria-hidden="true">${scopeSvgIds(APP_ICONS[name] || ICONS[name] || ICONS.spark)}</span>`;
}

export function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
