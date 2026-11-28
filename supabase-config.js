// ============================================================
// Supabase Configuration
// Only the public Project URL and public Publishable Key belong here.
// NEVER put your Supabase secret / service_role key in frontend code!
// ============================================================

const SUPABASE_URL = "https://rtlhxbzoumvyuxgvsuou.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_2Q0LczCaorFQVWvo-JsSdA_FKeBkvjw";

// Initialize one shared Supabase client for the whole website
const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

// Helper: Safely escape text before inserting into HTML (prevents XSS)
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : String(text);
  return div.innerHTML;
}

// Helper: Pick CSS badge class based on order status
function getStatusBadgeClass(status) {
  switch (status) {
    case "Preparing":
      return "badge-preparing";
    case "Ready for Pickup":
      return "badge-ready";
    case "Completed":
      return "badge-completed";
    default:
      return "badge-pending";
  }
}
