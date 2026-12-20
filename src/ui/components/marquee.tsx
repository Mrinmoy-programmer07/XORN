/** Infinite, pausable ticker. Items render twice; the copy is aria-hidden. */
export function Marquee({
  label,
  items,
}: {
  label: string;
  items: readonly string[];
}) {
  return (
    <div className="px-marquee" role="region" aria-label={label}>
      <ul className="px-marquee-track">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <ul className="px-marquee-track" aria-hidden="true">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
