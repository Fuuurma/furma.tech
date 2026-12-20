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

export const TRACKED_EVENTS = new Set([
  "bloxs_piece_source_download",
  "byo_note_captured",
  "byo_times_checked",
  "commission_brief_used",
  "gambit_rulesheet_download",
  "beta_challenge_copy",
  "pond_own_calendar_download",
  "pond_own_note_download",
  "pond_calendar_download",
  "qart_print_sheet_download",
  "renfe_route_brief_copy",
  "try_link_copy",
  "try_packet_download",
  "proof_sheet_print",
  "try_shortlist_link_copy",
  "ttt_handout_download",
  "bloxs_takeaway_copy",
])
