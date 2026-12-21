/**
 * Track custom events
 * Usage: trackEvent('contact_form_submit', { product: 'restauManager' })
 */
export function trackEvent(eventName: string, data?: Record<string, unknown>) {
  if (typeof window !== 'undefined') {
    if (window.va) {
      window.va('event', { eventName, data });
    }
  }
}

export const TRACKED_EVENTS = {
  beta_challenge_copy: ["product"],
  bloxs_piece_source_download: ["product", "piece"],
  bloxs_takeaway_copy: ["product"],
  byo_note_captured: ["product"],
  byo_piece_checked: ["product", "verdict"],
  byo_times_checked: ["product", "kind"],
  commission_brief_used: ["interest"],
  fit_check_commission_handoff: ["proof"],
  gambit_own_position_move: ["card"],
  gambit_rulesheet_download: ["product"],
  pond_calendar_download: ["product", "notes"],
  pond_own_calendar_download: ["product"],
  pond_own_note_download: ["product"],
  proof_sheet_print: ["count", "ids"],
  qart_print_sheet_download: ["printWidthMm", "verdict"],
  renfe_route_brief_copy: ["product"],
  showcase_circuit_complete: ["product"],
  showcase_circuit_step_open: ["product"],
  try_link_copy: ["product"],
  try_packet_download: ["count"],
  try_shortlist_link_copy: ["count"],
  ttt_handout_download: ["product"],
} as const satisfies Record<string, readonly string[]>;
