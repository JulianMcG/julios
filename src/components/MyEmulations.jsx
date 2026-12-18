// My Emulations: Julio's Emulator first, then every game dropped into it on this
// computer. Shown once there's at least one.
import { useEffect, useRef } from 'react';
import { Row } from './GameCard.jsx';
import { EMULATOR, takeAdded, useEmulations } from '../emulations.js';

export default function MyEmulations({ data }) {
  const mine = useEmulations();
  const emulator = data.bySlug[EMULATOR];
  const ref = useRef(null);
  const any = mine.length > 0;
  // just dropped one in: bring the row into view once the game has shrunk away
  useEffect(() => {
    if (!any) return undefined;
    const added = takeAdded();
    if (!added) return undefined;
    const t = setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 700);
    return () => clearTimeout(t);
  }, [any, mine]);
  if (!any || !emulator) return null;
  return (
    <div ref={ref} className="my-emulations">
      <Row title="My Emulations" games={[emulator, ...mine]} />
    </div>
  );
}
