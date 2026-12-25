/**
 * Username + password login on top of Supabase Auth.
 *
 * Supabase Auth identifies users by e-mail, but shop owners use a plain username.
 * We derive a private, fixed-length pseudo e-mail from the username:
 *     <first 32 hex chars of SHA-256("dukkanak:" + username)>@dukkanak.app
 * - no e-mail is ever sent (turn off "Confirm email" in Supabase, see README),
 * - the real username is kept in the user's own metadata (visible only to that user),
 * - the password is sent over HTTPS to Supabase, which stores only a bcrypt hash.
 *   The app never stores the password.
 */
import { supabase } from './supabase';

export const MIN_PASSWORD_LENGTH = 6;

export const normalizeUsername = (u: string) => u.trim().toLowerCase();

export async function usernameToEmail(username: string): Promise<string> {
  const data = new TextEncoder().encode('dukkanak:' + normalizeUsername(username));
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${hex.slice(0, 32)}@dukkanak.app`;
}

export interface SessionUser {
  id: string;
  username: string;
}

const toSessionUser = (u: any): SessionUser => ({ id: u.id, username: u.user_metadata?.username ?? '' });

export async function signIn(username: string, password: string): Promise<{ user?: SessionUser; error?: string }> {
  const email = await usernameToEmail(username);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    if (error && !error.status) return { error: 'تعذر الاتصال بالإنترنت. تسجيل الدخول لأول مرة يحتاج إلى اتصال.' };
    return { error: 'اسم المستخدم أو كلمة المرور غير صحيحة. يرجى التأكد والمحاولة مجدداً.' };
  }
  return { user: toSessionUser(data.user) };
}

export async function signUp(username: string, password: string): Promise<{ user?: SessionUser; error?: string }> {
  const email = await usernameToEmail(username);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username: username.trim() } },
  });
  if (error) {
    if (!error.status) return { error: 'تعذر الاتصال بالإنترنت. إنشاء الحساب يحتاج إلى اتصال.' };
    if (/already|registered|exists/i.test(error.message)) return { error: 'اسم المستخدم هذا محجوز مسبقاً لدكانة أخرى، اختر اسماً آخر.' };
    if (/password/i.test(error.message)) return { error: `كلمة المرور يجب أن تتكون من ${MIN_PASSWORD_LENGTH} رموز على الأقل.` };
    return { error: 'تعذر إنشاء الحساب. حاول مرة أخرى بعد قليل.' };
  }
  // With "Confirm email" turned off Supabase returns a session right away.
  // If it is still on, there is no session and the account could not be used: tell the owner clearly.
  if (!data.session || !data.user) {
    // An existing user re-registering returns an obfuscated user with no identities.
    if (data.user && Array.isArray((data.user as any).identities) && (data.user as any).identities.length === 0) {
      return { error: 'اسم المستخدم هذا محجوز مسبقاً لدكانة أخرى، اختر اسماً آخر.' };
    }
    return { error: 'إعداد الخادم غير مكتمل: يجب تعطيل خيار "Confirm email" في لوحة Supabase (راجع ملف README).' };
  }
  return { user: toSessionUser(data.user) };
}

export async function signOut() {
  // scope 'local' = only this device. (The default 'global' would also log out the shop on every other device.)
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    /* the local session is removed regardless */
  }
}

/** Reads the saved session from the device (works offline; refreshes tokens when online). */
export async function restoreSession(): Promise<SessionUser | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user ? toSessionUser(data.session.user) : null;
}

export async function changePassword(newPassword: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    if (!error.status) return { ok: false, error: 'تعذر الاتصال بالإنترنت. تغيير كلمة المرور يحتاج إلى اتصال.' };
    return { ok: false, error: `تعذر تحديث كلمة المرور. تأكد أنها ${MIN_PASSWORD_LENGTH} رموز على الأقل.` };
  }
  return { ok: true };
}
