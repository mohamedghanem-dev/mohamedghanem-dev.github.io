// Username <-> email mapping for Supabase Auth.
// The app keeps a username/password login, but Supabase Auth needs an email
// address, so each participant gets a fixed one on a domain that never receives
// mail. Passwords are reset from the Supabase dashboard, not by email.
export const EMAIL_DOMAIN = "plane.local";

export function emailForUsername(username) {
  return String(username).trim().toLowerCase() + "@" + EMAIL_DOMAIN;
}

export function usernameFromEmail(email) {
  if (!email) return null;
  return String(email).split("@")[0].toLowerCase();
}
