import { Link } from 'react-router-dom';

/* Small inline flag of Ghana: red, gold and green bands with a black star. */
function GhanaFlag() {
  return (
    <svg viewBox="0 0 30 20" className="h-3.5 w-[21px] shrink-0 rounded-[2px] shadow-sm" role="img" aria-label="Flag of Ghana">
      <rect width="30" height="20" fill="#006b3f" />
      <rect width="30" height="13.33" fill="#fcd116" />
      <rect width="30" height="6.67" fill="#ce1126" />
      <path fill="#000" d="m15 6.9 .76 2.33h2.45l-1.98 1.44.76 2.33L15 11.56l-1.98 1.44.76-2.33-1.98-1.44h2.45z" />
    </svg>
  );
}

const columns = [
  {
    title: 'Plan an event',
    links: [
      { label: 'Discover providers', to: '/discover' },
      { label: 'Browse venues', to: '/discover/venues' },
      { label: 'How booking works', to: '/#how-it-works' },
      { label: 'Create an account', to: '/register' },
    ],
  },
  {
    title: 'For businesses',
    links: [
      { label: 'Join as a vendor', to: '/register/vendor' },
      { label: 'List your venue', to: '/register/venue' },
      { label: 'Log in', to: '/login' },
      { label: 'Terms and privacy', to: '/terms' },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="border-t border-line bg-raised pb-4">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:py-14 sm:px-8 lg:px-12">
        <div className="grid gap-6 sm:gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Link to="/" className="inline-flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold text-sm font-bold text-raised">
                EF
              </span>
              <span className="text-lg font-bold tracking-tight text-cream">
                Event<span className="text-gold">Flow</span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-mist">
              The easier way to find and book event vendors and venues in Ghana.
            </p>
          </div>

          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h3 className="text-sm font-semibold text-cream">{column.title}</h3>
              <ul className="mt-4 space-y-3 text-sm text-mist">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link to={link.to} className="transition-colors hover:text-gold-dim">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-8 sm:mt-12 flex flex-col gap-2 border-t border-line pt-6 text-xs text-fog sm:flex-row sm:justify-between">
          <p className="flex items-center gap-2">
            <GhanaFlag />
            <span>© {new Date().getFullYear()} EventFlow</span>
          </p>
          <p>Photos from Unsplash and Pexels photographers.</p>
        </div>
      </div>
    </footer>
  );
}
