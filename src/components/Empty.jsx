// Nothing to show yet: one of Julian's drawings, what's missing, and what to do
// about it. Each drawing comes in two: black lines for light, white for dark.
// (public/illustrations: no-friends, no-results, no-notifications)
import { useLight } from '../theme.js';

export default function Empty({ art, size = 160, title, children, className = '' }) {
  const light = useLight();
  return (
    <div className={`empty-state ${className}`}>
      <img className="empty-art" src={`/illustrations/${art}-${light ? 'light' : 'dark'}.svg`} alt="" width={size} height={size} draggable={false} />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}
