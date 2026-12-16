// /terms and /privacy: the rules, and what Julio's keeps about you. Plain pages
// built from the panel's own pieces: its summary line, its boxes of rows, and its
// sliding pill to switch between the two.
import { motion } from 'motion/react';
import { Squircle } from '../components/ui.jsx';
import { Words } from '../components/Panel.jsx';
import { navigate } from '../router.js';

const UPDATED = 'December 13, 2026';
const spring = { type: 'spring', stiffness: 500, damping: 38 };   // the nav's

// a box of rows, like the panel's settings
const Rows = ({ items }) => (
  <Squircle radius={20} className="p-box legal-rows">
    {items.map(([name, note]) => <div key={name} className="p-row"><Words name={name} note={note} /></div>)}
  </Squircle>
);

const DOCS = {
  terms: {
    title: 'Terms of Service',
    sum: <>Play nice, don’t break things, and remember <b>the games belong to the people who made them.</b></>,
    sections: [
      ['Using Julio’s', <>
        <p>Julio’s is a free site for playing browser games. By using it you agree to these terms. If you don’t agree, please don’t use the site.</p>
        <p>We may change these terms as the site changes. When we do, the date above changes too, and using Julio’s after that means you’re okay with the new version.</p>
      </>],
      ['Your account', <>
        <p>You don’t need an account to play. If you make one, you’re responsible for what happens on it, so pick a password you don’t use anywhere else.</p>
        <p>Usernames have to be appropriate. We can change or take back one that’s rude, pretends to be someone else, or causes problems. You can delete your account any time in <b>Account</b>, in your menu.</p>
      </>],
      ['Be decent', <>
        <p>Don’t use Julio’s to do any of these. If you do, we can remove what you posted, or suspend or delete your account.</p>
        <Rows items={[
          ['Harass or bully anyone', 'Friend requests included'],
          ['Upload pictures that aren’t okay', 'Hateful, sexual, violent, or not yours to share'],
          ['Pretend to be someone else', 'Another player, or someone from Julio’s'],
          ['Break or overload the site', 'Or try to get around its security'],
          ['Take other people’s accounts'],
        ]} />
      </>],
      ['The games', <>
        <p>The games on Julio’s are made by other people and companies, and they own them. We can’t promise every game works, stays up, or suits everyone, and some load things from their own sites, which have their own rules.</p>
        <p>If a game is broken or shouldn’t be here, use <b>Report a problem</b> in the game’s menu. If you made a game on Julio’s and want it changed or taken down, tell us and we’ll sort it out.</p>
      </>],
      ['What you put on Julio’s', <>
        <p>Your username, pictures and banners stay yours. By uploading them you let us store them and show them on the site, so your profile works.</p>
      </>],
      ['No promises', <>
        <p>Julio’s is offered as it is. We do our best to keep it running, but it may go down, lose things, or change without warning. As far as the law allows, we aren’t responsible for any loss that comes from using the site or the games on it.</p>
      </>],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    sum: <>Julio’s keeps as little about you as it can, and <b>nothing is sold or used for ads.</b></>,
    sections: [
      ['Without an account', <>
        <p>Your favorites, play history, stats and settings are saved in your own browser, and stay on your device.</p>
        <p>To work out what’s trending, we count which games are played and for how long, along with a random code your browser makes up. It isn’t tied to your name, an account or your internet address.</p>
      </>],
      ['With an account', <>
        <p>Signing in keeps a copy of all that in the cloud, so it follows you to other devices. We also keep:</p>
        <Rows items={[
          ['Your username and password', 'The password scrambled, so no one can read it back'],
          ['When you changed your username', 'Only the last 30 days, so it can change twice a month'],
          ['Your picture and banner'],
          ['Your friends', 'Requests, who you’ve blocked, and your notifications'],
          ['Whether you’re online, and what you’re playing', 'So friends can see it, if you let them'],
        ]} />
        <p>If you continue with Google, it’s only used to confirm who you are. We never see your Google password.</p>
      </>],
      ['Who can see what', <>
        <p>Anyone can see your username, picture and banner. Friends can also see when you’re online, what you’re playing and your top games, unless you turn that off in <b>Account</b>, in your menu. You choose whether anyone can add you.</p>
      </>],
      ['Cookies', <>
        <p>Julio’s uses one cookie, to keep you signed in, and scripts on the page can’t read it. No tracking or advertising cookies.</p>
        <p>To stop people guessing passwords, we remember a scrambled version of the internet address a sign-in came from, for a day at most. Games come from other sites and may keep their own cookies or storage.</p>
      </>],
      ['Your choices', <>
        <p>All of these are in <b>Account</b>, in your menu.</p>
        <Rows items={[
          ['Stop saving what you play'],
          ['Clear your history, stats and favorites'],
          ['Hide when you’re online and what you’re playing'],
          ['Delete your account', 'Everything tied to it goes too, for good'],
        ]} />
      </>],
      ['Kids', <>
        <p>If you’re under 13, ask a parent or guardian before making an account. If you think a child’s information is here and shouldn’t be, tell us and we’ll remove it.</p>
      </>],
    ],
  },
};
const ORDER = ['terms', 'privacy'];

export default function Legal({ doc }) {
  const d = DOCS[doc];
  return (
    <div className="page-inner legal">
      <Squircle radius={22} className="p-pick legal-pick" role="group" aria-label="Legal">
        {ORDER.map((k) => (
          <button key={k} type="button" aria-pressed={k === doc} className={k === doc ? 'on' : ''} onClick={() => navigate(`/${k}`, { replace: true })}>
            {k === doc && <motion.span layoutId="legal-pick" className="nav-active" transition={spring}><Squircle radius={17} className="nav-active-fill" /></motion.span>}
            <span className="lbl">{DOCS[k].title}</span>
          </button>
        ))}
      </Squircle>
      <h1 className="page-title">{d.title}</h1>
      <p className="muted legal-date">Updated {UPDATED}</p>
      <p className="p-sum legal-sum">{d.sum}</p>
      {d.sections.map(([h, body]) => (
        <section key={h} className="legal-sec">
          <h2>{h}</h2>
          {body}
        </section>
      ))}
    </div>
  );
}
