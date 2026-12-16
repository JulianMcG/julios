// The preview shows Tabletop as a signed-in player, "sam", so the nav, the
// profile and the tab all look the way they would for a member. Only on preview
// builds, never on julios.games, and never over a real sign-in: when someone is
// really signed in, or "See Tabletop as: Guest" is picked, it steps aside.
// Nothing reaches the cloud: syncing and friends need a real account id.
import { getAccount, onAccount } from '../account.js';
import { getState, setState } from '../store.js';
import { getTabletop, subscribeTabletop } from './store.js';

/* global __TABLETOP_DEMO__ */
export const DEMO = typeof __TABLETOP_DEMO__ !== 'undefined' && __TABLETOP_DEMO__
  && typeof location !== 'undefined' && !/(^|\.)julios\.games$/.test(location.hostname);
export const DEMO_NAME = 'sam';

function apply() {
  const a = getAccount();
  if (a.id) return;                              // (a real sign-in is left alone)
  if (!a.ready && getState().sync?.userId) return; // (and so is one this device remembers, until the cloud says)
  const want = getTabletop().as === 'guest' ? null : DEMO_NAME;
  const now = getState().user?.username || null;
  if (now === want) return;
  setState(want ? { user: { username: want }, avatar: getState().avatar || { game: 'chess' } } : { user: null });
}

if (DEMO) { onAccount(apply); subscribeTabletop(apply); apply(); }
