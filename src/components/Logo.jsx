/* The EFG mark (letters, calendar and swoosh), for light backgrounds. */
export function LogoMark({ className = "h-10", alt = "" }) {
  return <img src="/logo-mark.png" width="320" height="180" alt={alt} className={`w-auto shrink-0 ${className}`} />;
}

/* The full logo with the name and "Plan, Book, Celebrate". */
export function LogoFull({ className = "h-28" }) {
  return (
    <img
      src="/logo-full.png"
      width="640"
      height="477"
      alt="Event Flow Ghana: plan, book, celebrate"
      loading="lazy"
      className={`w-auto ${className}`}
    />
  );
}
