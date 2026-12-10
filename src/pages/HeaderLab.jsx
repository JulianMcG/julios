import Hero from '../components/Hero.jsx';

// /header: the home-page header on its own, with room to scroll, for working
// on the effect. Uses the same Hero component, so changes here show up on
// For You and Explore too.
export default function HeaderLab({ data }) {
  return (
    <div className="lab">
      <div className="page-inner has-hero lab-inner">
        <Hero data={data} />
      </div>
    </div>
  );
}
