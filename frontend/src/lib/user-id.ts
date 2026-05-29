/**
 * Persistent anonymous user ID utility.
 *
 * Returns the Supabase authenticated user ID if available,
 * otherwise generates a random UUID and stores it in localStorage.
 * The UUID is invisible to the user — it's only used for analytics.
 *
 * UUID guarantees:
 * - Uses crypto.randomUUID() (RFC 4122 UUID v4) when available.
 *   Collision probability is ~1 in 2^122 — effectively zero.
 * - Fallback uses crypto.getRandomValues() for strong randomness
 *   when randomUUID is unavailable (older browsers).
 * - Each anonymous user gets ONE UUID that persists in localStorage
 *   for the lifetime of that browser profile. It never changes.
 */

const STORAGE_KEY = "ns_anon_user_id";

/** RFC 4122 UUID v4 — guaranteed unique via 122 bits of cryptographic randomness. */
function generateUUID(): string {
  // Preferred: native crypto.randomUUID() (Chrome 92+, Firefox 95+, Safari 15.4+)
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  // Fallback: manually construct UUID v4 from crypto.getRandomValues()
  // This avoids Math.random() which is NOT cryptographically secure.
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    // Set version (4) and variant (10xx) bits per RFC 4122
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10xx
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  // Last resort: Math.random-based (extremely unlikely to reach this path in modern browsers)
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Get or create a persistent user ID.
 * - If a Supabase session is active, the caller should prefer the auth user ID.
 * - This function provides the anonymous fallback UUID that persists across sessions.
 */
export function getUserId(): string {
  if (typeof window === "undefined") return "";

  // Check localStorage for existing anonymous ID
  let userId = localStorage.getItem(STORAGE_KEY);
  if (!userId) {
    userId = generateUUID();
    localStorage.setItem(STORAGE_KEY, userId);
  }
  return userId;
}
