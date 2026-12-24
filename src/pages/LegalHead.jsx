// the top of each of the three: what it is, in a line
const Head = ({ title, sum, children }) => (
  <header className="legal-head">
    <h1 className="legal-title">{title}</h1>
    <p className="legal-sum">{sum}</p>
    {children}
  </header>
);

export default Head;
