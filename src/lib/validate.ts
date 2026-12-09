export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function passwordIssue(pw: string) {
  if (!pw) return 'Password is required';
  if (pw.length < 8) return 'Use at least 8 characters';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Include at least one letter and one number';
  return null;
}

export function emailIssue(email: string) {
  if (!email || !email.trim()) return 'Email is required';
  if (!EMAIL_RE.test(email.trim())) return 'Enter a valid email address';
  return null;
}

/** Remove null/undefined entries so `Object.keys(errors).length` means "has errors". */
export function compact<T extends Record<string, string | null | undefined>>(errors: T) {
  const out: Record<string, string> = {};
  Object.entries(errors).forEach(([key, value]) => {
    if (value) out[key] = value;
  });
  return out;
}
