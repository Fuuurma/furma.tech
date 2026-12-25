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

export const TRACKED_EVENTS: Record<string, readonly string[]> = {
  beta_challenge_copy: ["product"],
  bloxs_piece_source_download: ["product", "piece"],
  bloxs_takeaway_copy: ["product"],
  byo_note_captured: ["product", "kind"],
  byo_piece_checked: ["product", "verdict"],
  byo_qart_text_checked: ["product", "version"],
  byo_times_checked: ["product", "kind", "verdict"],
  commission_brief_used: ["interest"],
  contact_form_submit: ["interest", "hasTried", "hasBrief", "hasShortlist"],
  contact_letter_seeded: ["interest", "hasTried", "hasBrief", "hasShortlist"],
  evaluation_room_copy: ["products"],
  evaluation_room_letter_seed: ["products"],
  evaluation_room_open: ["products"],
  fit_check_commission_handoff: ["proof"],
  fit_try_inline_open: ["product"],
  gambit_own_position_move: ["card"],
  gambit_rulesheet_download: ["product"],
  pond_calendar_download: ["product", "notes"],
  pond_import_calendar_download: ["product"],
  pond_import_note_download: ["product"],
  pond_own_calendar_download: ["product"],
  pond_own_note_download: ["product"],
  proof_sheet_print: ["count", "ids"],
  qart_print_sheet_download: ["printWidthMm", "verdict"],
  renfe_route_brief_copy: ["product"],
  showcase_circuit_complete: ["product"],
  showcase_circuit_step_open: ["product"],
  try_link_copy: ["product"],
  try_packet_download: ["count"],
  try_shortlist_letter_started: ["count", "ids"],
  try_shortlist_link_copy: ["count"],
  ttt_handout_download: ["product"],
  vanishing_game_finish: ["product", "outcome"],
};
