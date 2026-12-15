// Where the app lives and what happened when someone came back from an emailed link. Pure, unit tested.

/** The folder the app is served from, with a trailing slash: https://x.github.io/Uneswa-Timetable/ */
export const appBase = loc=>`${loc.origin}${String(loc.pathname || '/').replace(/[^/]*$/, '')}`;

/** What a link from an email (confirm address, reset password) brought us back with.
    Supabase puts it after the # (or in the query): type=signup with a session, or error_code=otp_expired. */
export function parseAuthReturn(hash = '', search = ''){
  const p = new URLSearchParams(String(hash || '').replace(/^#/, '') + '&' + String(search || '').replace(/^\?/, ''));
  const type = p.get('type') || '', code = p.get('error_code') || p.get('error') || '';
  if(code){
    const expired = /expired|otp/i.test(code + ' ' + (p.get('error_description') || ''));
    return { kind:'error', message: expired ? 'That confirmation link has expired or was already used. Sign in, and if your address is not confirmed we will send a new link.'
      : 'That link did not work. Sign in below, or ask for a new link.' };
  }
  if(p.get('access_token') || p.get('code')){
    if(type === 'recovery') return { kind:'recovery', message:'Choose a new password in Settings.' };
    return { kind:'verified', message:"Email confirmed. You're signed in." };
  }
  return { kind:'', message:'' };
}
