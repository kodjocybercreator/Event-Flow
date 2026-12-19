import { Link } from 'react-router-dom';
import { Icon } from './ui/Icon';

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

/* Phones: the link groups stay folded until tapped, so the page ends cleanly. */
function PhoneFooter() {
  return (
    <div className="px-5 pb-5 pt-2 sm:hidden">
      {columns.map((column) => (
        <details key={column.title} className="group border-b border-line">
          <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between text-sm font-semibold text-cream [&::-webkit-details-marker]:hidden">
            {column.title}
            <Icon name="chevron-down" className="text-base text-mist transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <ul className="pb-3 text-sm text-mist">
            {column.links.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className="flex min-h-[44px] items-center hover:text-gold-dim">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ))}
      <p className="mt-5 flex items-center justify-center gap-2 text-xs text-mist">
        <GhanaFlag />
        <span>© {new Date().getFullYear()} EventFlow</span>
      </p>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="border-t border-line bg-raised sm:pb-4">
      <PhoneFooter />
      <div className="mx-auto hidden max-w-7xl px-8 py-14 sm:block lg:px-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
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

        <div className="mt-12 border-t border-line pt-6 text-xs text-fog">
          <p className="flex items-center gap-2">
            <GhanaFlag />
            <span>© {new Date().getFullYear()} EventFlow</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
