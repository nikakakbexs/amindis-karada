// Google-ით შესვლა (OpenID Connect, authorization code + PKCE). გასაღებები: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET;
// მათ გარეშე ღილაკი საიტზე არ ჩანს. Google-ის კოდს საიტზე არ ვტვირთავთ: მომხმარებელი Google-ის გვერდზე გადადის და ბრუნდება.
import { randomBytes, createHash, createHmac, timingSafeEqual } from 'node:crypto';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const id = () => process.env.GOOGLE_CLIENT_ID || '', secret = () => process.env.GOOGLE_CLIENT_SECRET || '';
export const googleEnabled = () => !!(id() && secret());

const rand = () => randomBytes(32).toString('base64url');
export const newAttempt = () => ({ state: rand(), verifier: rand() });

export function authUrl({ state, verifier }, redirectUri) {
  return `${AUTH_URL}?${new URLSearchParams({
    client_id: id(), redirect_uri: redirectUri, response_type: 'code', scope: 'openid email profile', state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', prompt: 'select_account',
  })}`;
}

// კოდს ვცვლით მომხმარებლის მონაცემებზე. პასუხი პირდაპირ Google-ის სერვერიდან მოდის (TLS), ამიტომ ხელმოწერის ცალკე შემოწმება არ სჭირდება.
export async function exchangeCode({ code, verifier, redirectUri }) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, code_verifier: verifier, client_id: id(), client_secret: secret(), redirect_uri: redirectUri, grant_type: 'authorization_code' }).toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id_token) throw new Error(`google token: ${res.status} ${data.error || ''}`);
  const c = JSON.parse(Buffer.from(String(data.id_token).split('.')[1] || '', 'base64url').toString('utf8'));
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) || c.aud !== id() || !(c.exp * 1000 > Date.now()) || !c.sub)
    throw new Error('google token: bad claims');
  if (!c.email || c.email_verified !== true) throw new Error('google token: email not verified');
  const email = String(c.email).trim().toLowerCase();
  return {
    sub: String(c.sub), email, name: String(c.given_name || c.name || email.split('@')[0]).trim().slice(0, 60),
    // ელფოსტა ნამდვილად Google-ისაა (Gmail ან Workspace): მხოლოდ მაშინ ადასტურებს, რომ ყუთი ახლაც ამ ადამიანისაა
    owns: email.endsWith('@gmail.com') || !!c.hd,
  };
}

// ხელმოწერილი დროებითი ჩანაწერი cookie-ში: Google-მა ვინაობა დაადასტურა, მაგრამ ამ ელფოსტით პაროლიანი ანგარიში უკვე არსებობს
const mac = s => createHmac('sha256', secret()).update(`google-link:${s}`).digest();
export function sealLink(p, minutes = 10) {
  const s = Buffer.from(JSON.stringify({ sub: p.sub, email: p.email, owns: p.owns, exp: Date.now() + minutes * 60e3 })).toString('base64url');
  return `${s}.${mac(s).toString('base64url')}`;
}
export function openLink(v) {
  const [s, sig] = String(v || '').split('.');
  if (!googleEnabled() || !s || !sig) return null;
  const a = Buffer.from(sig, 'base64url'), b = mac(s);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const p = JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));
  return p.exp > Date.now() ? p : null;
}
