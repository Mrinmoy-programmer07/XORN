/** XORN wordmark: the O is the lens, set in the signal colour. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className ? `px-wordmark ${className}` : "px-wordmark"}>
      X<span className="px-wordmark-o">O</span>RN
    </span>
  );
}
