// /terms, /privacy and /contact: the rules, what Julio's keeps about you, and a way to
// write in. One centered column each, built from the panel's own pieces: its boxes of
// rows, and the nav's gliding pill to switch between the three.
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { Icon, Squircle } from '../components/ui.jsx';
import { Words } from '../components/Panel.jsx';
import { navigate } from '../router.js';
import Contact from './Contact.jsx';
import Head from './LegalHead.jsx';
import { GlidePills } from '../components/PillGlide.jsx';

const UPDATED = 'December 24, 2026';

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
        <p>If a game is broken or shouldn’t be here, use <b>Report a problem</b> in the game’s menu. If you made a game on Julio’s and want it changed or taken down, <a href="/contact" onClick={(e) => { e.preventDefault(); navigate('/contact'); }}>tell us</a> and we’ll sort it out.</p>
      </>],
      ['Julio’s Emulator', <>
        <p>Julio’s Emulator plays game files that you add yourself. It doesn’t come with any games, and Julio’s doesn’t provide, host or share game files.</p>
        <p>Only add games you have the right to play, like copies of games you own. You’re responsible for the files you add.</p>
        <p>The emulator is in beta. Saves can be lost, so don’t count on them for anything you can’t replace. Saves kept with your account have a size limit, and a save that’s too big stays on the device it was made on.</p>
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
        <p>To show what people are searching for, we count which game you open from a search, with that same code. The words you type are never sent to us, and these counts are deleted after about a week. Your search history, the games you opened from a search, is saved only in your browser.</p>
      </>],
      ['With an account', <>
        <p>Signing in keeps a copy of all that in the cloud, so it follows you to other devices. We also keep:</p>
        <Rows items={[
          ['Your username and password', 'The password scrambled, so no one can read it back'],
          ['When you changed your username', 'Only the last 30 days, so it can change twice a month'],
          ['Your picture and banner'],
          ['Your friends', 'Requests, who you’ve blocked, and your notifications'],
          ['Whether you’re online, and what you’re playing', 'So friends can see it, if you let them'],
          ['Your Julio’s Emulator saves', 'Never the games themselves'],
          ['Your Julio’s Chess games', 'The moves, who played and how it ended, so you can pick a game back up and see your record'],
          ['Which games you open from a search', 'Never the words you type, and only for about a week, to show what people are searching for'],
        ]} />
        <p>If you continue with Google, it’s only used to confirm who you are. We never see your Google password.</p>
      </>],
      ['Julio’s Emulator', <>
        <p>The games you add stay on your device. They’re kept in your browser and are never uploaded to Julio’s.</p>
        <p>If you’re signed in, your saves are kept with your account so they follow you to other devices: the saves you make in the Saves menu, with a picture of that moment, and the save the game makes itself. Each game’s saves are filed under a code worked out from its file, so the same game finds them on another device. The code can’t be turned back into the game. Signed out, your saves stay in your browser.</p>
        <p>Deleting a save in the Saves menu deletes it from your account too, and deleting your account deletes all of them. Only you can see your saves.</p>
        <p>To find a game’s box art, the emulator looks up its name in a public picture library on GitHub. The emulator itself loads from EmulatorJS, an open-source project, and some of its parts from jsDelivr. Like any site, these see your internet address when they send something to your browser.</p>
      </>],
      ['Julio’s Chess', <>
        <p>Signed in, your chess games are kept with your account: the moves, who played each side, how the game ended, and how many hints and take-backs you used against the bots. Your friend sees the games you play with them, and nobody else does. Unfinished games against the bots are deleted after 60 days, and challenges nobody answered after 14 days. Deleting your account deletes all of them.</p>
        <p>Signed out, your games against the bots stay in your browser. The bots, and Julio’s coaching, run in your browser too: your moves aren’t sent anywhere to be worked out.</p>
      </>],
      ['When you write to us', <>
        <p>When you use <b>Report a problem</b> or <b>Contact us</b>, we get an email with what you sent, which game it was about, your username if you’re signed in, your kind of browser, and your rough location (like the city). Your internet address isn’t kept with it.</p>
        <p>You don’t have to give an email. If you add one so we can reply, we only use it to answer you. Messages are kept for up to 180 days, and the emails are sent through Resend.</p>
      </>],
      ['Who can see what', <>
        <p>Anyone can see your username, picture and banner. Friends can also see when you’re online, what you’re playing and your top games, unless you turn that off in <b>Account</b>, in your menu. You choose whether anyone can add you.</p>
      </>],
      ['Cookies', <>
        <p>Julio’s uses one cookie of its own, to keep you signed in, and scripts on the page can’t read it. No advertising cookies.</p>
        <p>We also use Google Analytics to count visits and see which pages and games people use. It sets its own cookies and tells Google which pages you open, along with things like your browser, device and rough location. You can block it with your browser’s privacy settings or a blocker, and Julio’s works the same.</p>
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
        <p>If you’re under 13, ask a parent or guardian before making an account. If you think a child’s information is here and shouldn’t be, <a href="/contact" onClick={(e) => { e.preventDefault(); navigate('/contact'); }}>tell us</a> and we’ll remove it.</p>
      </>],
    ],
  },
};
const ORDER = [['terms', 'Terms'], ['privacy', 'Privacy'], ['contact', 'Contact']];

export default function Legal({ doc }) {
  const d = DOCS[doc];
  return (
    <div className="page-inner legal">
      <div className="legal-col">
        <GlidePills layout="legal-pick" className="legal-pick" label="Terms, privacy and contact" value={doc} onChange={(k) => { if (k !== doc) { window.scrollTo(0, 0); navigate(`/${k}`, { replace: true }); } }} options={ORDER} />
        {doc === 'contact' ? <Contact /> : <>
          <Head title={d.title} sum={d.sum}><p className="muted legal-date">Updated {UPDATED}</p></Head>
          {d.sections.map(([h, body]) => (
            <section key={h} className="legal-sec">
              <h2>{h}</h2>
              {body}
            </section>
          ))}
          <Squircle radius={20} className="p-box legal-ask">
            <button type="button" className="p-row p-go" onClick={() => { window.scrollTo(0, 0); navigate('/contact', { replace: true }); }}>
              <Words name="Still have a question?" note="Send us a message, no email needed" />
              <Icon icon={ArrowRight01Icon} size={18} />
            </button>
          </Squircle>
        </>}
      </div>
    </div>
  );
}
