/** Skeleton for a value still being read; the label is spoken. */
export function LoadingValue({
  label,
  width = "8ch",
}: {
  label: string;
  width?: string;
}) {
  return (
    <span className="px-skeleton" style={{ width }}>
      <span className="px-sr-only">{label}</span>
    </span>
  );
}
