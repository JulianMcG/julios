// The little window for Google. Clerk does the talking, but none of its screens are
// ever shown: this goes to Google, comes back, tells the cloud who it is, and closes.
import { Clerk } from '@clerk/clerk-js';

const url = new URL(window.location.href);
const link = url.searchParams.get('link') === '1';
const here = (step) => `/google.html?step=${step}${link ? '&link=1' : ''}`;

function done(oops) {
  new BroadcastChannel('julios').postMessage({ google: oops });
  document.getElementById('note').innerHTML = '<a href="/">Back to Julio’s</a>';
  window.close();
}

async function finish(clerk) {
  const token = await clerk.session?.getToken();
  if (!token) return done('Google sign-in didn’t work. Try again.');
  const res = await fetch('/api/account', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ do: 'clerk', token, link }) });
  const { error } = await res.json();
  // Julio's keeps you signed in itself, so Clerk needn't
  await clerk.signOut(() => {}).catch(() => {});
  done(res.ok ? '' : error || 'Something went wrong. Try again.');
}

// Google asked, and they changed their mind
const cancelled = (e) => /access.?denied/i.test(`${e?.code || ''} ${e?.longMessage || ''} ${e?.message || ''}`);

try {
  const clerk = new Clerk(import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
  await clerk.load();
  const step = url.searchParams.get('step');
  if (!step) {
    if (clerk.session) await clerk.signOut(() => {});      // a fresh start, so you can pick any account
    await clerk.client.signIn.authenticateWithRedirect({ strategy: 'oauth_google', oidcPrompt: 'select_account', redirectUrl: here('back'), redirectUrlComplete: here('done') });
  } else if (step === 'back') {
    const oops = clerk.client.signIn.firstFactorVerification?.error || clerk.client.signUp.verifications?.externalAccount?.error;
    if (oops && cancelled(oops)) done('');
    else {
      // someone new gets a Clerk account on the way through
      await clerk.handleRedirectCallback({
        signInFallbackRedirectUrl: here('done'), signUpFallbackRedirectUrl: here('done'),
        signInUrl: here('failed'), signUpUrl: here('failed'), continueSignUpUrl: here('failed'), firstFactorUrl: here('failed'), secondFactorUrl: here('failed'),
      });
      // (the trip to 'done' can be skipped if it's already sorted)
    }
  } else if (step === 'done') await finish(clerk);
  else done('Google sign-in didn’t work. Try again.');
} catch (e) {
  console.error(e);
  done(cancelled(e) ? '' : 'Couldn’t reach Google. It may be blocked on this network.');
}
