// The connection to Supabase. Both values here are meant to be public: every rule about who
// can see what is enforced in supabase/setup.sql. Never put a secret or service_role key in this project.
import { type AuthError, createClient } from '@supabase/supabase-js'

const env = import.meta.env
const URL_ = env.VITE_SUPABASE_URL || 'https://cibzcwdqybhqezfksysy.supabase.co'
const KEY = env.VITE_SUPABASE_KEY || 'sb_publishable_N6W7fWfCOrAk3JFNVTM96A_-I9dh2Sd'

// A link from an email that was already used or is too old comes back with an error in the address.
export let linkError = ''
if (/^#error=/.test(location.hash)) { linkError = 'That link has expired or was already used. Log in, or ask for a new one.'; history.replaceState(null, '', location.pathname + '#login') }

export const db = createClient(URL_, KEY, { auth: { flowType: 'implicit' } })
export const files = () => db.storage.from('media')

const WORDS: Record<string, string> = {
  slow_down: 'That’s a lot in a short time. Try again later.', gone: 'This isn’t available any more.', not_open: 'You can’t wave at this person right now.', answer_first: 'Answer the question first.',
  under_18: 'Shyklo is only for people 18 and older.', bad_birthday: 'Check your date of birth.', banned: 'This account has been removed from Shyklo.',
  invalid_credentials: 'That email or password isn’t right.', user_already_exists: 'That email already has an account. Log in instead.', email_exists: 'That email already has an account.', email_not_confirmed: 'Open the link we emailed you first, then log in.',
  weak_password: 'Use a longer password, with at least 6 characters.', same_password: 'That’s already your password.', over_email_send_rate_limit: 'Too many emails were sent just now. Wait an hour and try again.', over_request_rate_limit: 'Too many tries. Wait a few minutes.', email_address_invalid: 'That email address doesn’t look right.', validation_failed: 'That email address doesn’t look right.',
}
/** An error with words people can read. `code` is for the app. */
export class Problem extends Error { code: string; constructor(code: string, text?: string) { super(text ?? WORDS[code] ?? 'Something went wrong. Try again.'); this.code = code } }
const offline = (m = '') => !navigator.onLine || /fetch|network|load failed|timed? ?out/i.test(m)
export const problem = (e: { message?: string; code?: string } | AuthError) => {
  const code = e.code && WORDS[e.code] ? e.code : e.message && WORDS[e.message] ? e.message : e.code ?? e.message ?? ''
  return offline(e.message) ? new Problem('offline', 'No connection. Check your internet and try again.') : new Problem(e.message === 'no_profile' || e.message === 'signed_out' ? e.message : code)
}
export async function call<T = void>(fn: string, args?: object): Promise<T> {
  const { data, error } = await db.rpc(fn, args)
  if (error) throw problem(error)
  return data as T
}
