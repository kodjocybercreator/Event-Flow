import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Avatar } from './ui/Avatar';
import MobileNav from './MobileNav';
import MeMenu from './MeMenu';
import { useSiteSettings } from '../lib/settings';
import { roleOf } from '../lib/profile';
import {
  DASHBOARD_PATH,
  displayNameFor,
  isNavItemActive,
  navItemsFor,
} from '../lib/navigation';

function readUser() {
  try {
    return JSON.parse(localStorage.getItem('eventflowUser') || 'null');
  } catch {
    return null;
  }
}

const globe = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M3.5 9h17M3.5 15h17M12 3c2.5 2.4 3.75 5.4 3.75 9S14.5 18.6 12 21c-2.5-2.4-3.75-5.4-3.75-9S9.5 5.4 12 3Z" />
  </svg>
);

export default function Navbar() {
  const { announcement } = useSiteSettings();
  const location = useLocation();
  // The menu remembers which page it was opened on, so it closes on navigation.
  const [menuPath, setMenuPath] = useState(null);
  const mobileOpen = menuPath === location.pathname;
  const setMobileOpen = (open) => setMenuPath(open ? location.pathname : null);
  const [user, setUser] = useState(readUser);

  useEffect(() => {
    const updateUser = () => setUser(readUser());
    window.addEventListener('eventflow-auth-changed', updateUser);
    window.addEventListener('storage', updateUser);
    return () => {
      window.removeEventListener('eventflow-auth-changed', updateUser);
      window.removeEventListener('storage', updateUser);
    };
  }, []);

  const role = roleOf(user);
  const homePath = DASHBOARD_PATH[role] || '/';
  const name = displayNameFor(user);
  // "Me" has its own button beside the avatar, so the link row skips it.
  const links = navItemsFor(user).filter((item) => !item.me && !(user && item.to === '/login'));
  const guestLinks = user ? links : links.filter((item) => item.to !== '/login');

  return (
    <>
      {announcement && (
        <div role="note" className="bg-ink px-4 py-2 text-center text-sm text-raised">
          {announcement}
        </div>
      )}
      <header className="sticky top-0 z-50 border-b border-line bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-[60px] max-w-7xl items-center justify-between gap-3 px-4 sm:min-h-[68px] sm:px-8 lg:px-12">
          <Link to={homePath} className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-gold to-gold-dim text-sm font-bold text-cream sm:h-10 sm:w-10">
              EF
            </span>
            <span className="text-lg font-bold tracking-tight text-cream sm:text-xl">
              Event<span className="text-gold">Flow</span>
            </span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {guestLinks.map((item) => {
              const active = isNavItemActive(item, location);
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`relative rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                    active ? 'bg-gold/10 text-gold' : 'text-mist hover:bg-raised hover:text-cream'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="navbar-active"
                      className="absolute inset-x-2 -bottom-px h-px bg-gold"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}
                </Link>
              );
            })}

            {user && (
              <Link
                to="/"
                className="ml-2 flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2.5 text-sm font-medium text-mist transition-colors hover:border-gold/30 hover:text-cream"
              >
                {globe}
                Website
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2">
            {!user ? (
              <>
                <Link
                  to="/login"
                  className="flex min-h-[40px] items-center whitespace-nowrap rounded-xl border border-ink/25 bg-raised px-3 text-sm font-semibold text-cream transition-colors hover:border-ink/50 sm:px-5"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="flex min-h-[40px] items-center whitespace-nowrap rounded-xl bg-gold px-3 text-sm font-semibold text-ink transition-colors hover:bg-gold-300 sm:px-5"
                >
                  Sign up
                </Link>
              </>
            ) : (
              <>
                <MeMenu
                  user={user}
                  label={`Me: ${name}`}
                  buttonClassName="flex text-left items-center gap-2 rounded-xl border border-line bg-raised py-1.5 pl-1.5 pr-3 transition-colors hover:border-gold/30"
                >
                  <Avatar src={user.profileImage} label={name} size="sm" />
                  <span className="hidden max-w-[140px] sm:block">
                    <span className="block truncate text-sm font-semibold text-cream">{name}</span>
                    <span className="block text-xs text-gold-dim">Me</span>
                  </span>
                  <span className="text-sm font-semibold text-cream sm:hidden">Me</span>
                </MeMenu>
              </>
            )}

            {/* Guests have everything in the bottom bar and the two buttons above. */}
            {user && (
              <button
                type="button"
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen(!mobileOpen)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-line text-cream hover:bg-raised lg:hidden"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
                  <path d={mobileOpen ? 'M18 6 6 18M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} />
                </svg>
              </button>
            )}
          </div>
        </div>

        <AnimatePresence>
          {user && mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="overflow-hidden border-t border-line bg-paper lg:hidden"
            >
              <div className="px-4 pb-6 pt-3 sm:px-8">
                <nav aria-label="Menu" className="flex flex-col gap-1">
                  {links.map((item) => (
                    <Link
                      key={item.label}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={`rounded-lg px-4 py-3 text-sm font-medium ${
                        isNavItemActive(item, location) ? 'bg-gold/10 text-gold' : 'text-mist hover:bg-raised hover:text-cream'
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                  <Link
                    to="/"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-mist hover:bg-raised hover:text-cream"
                  >
                    {globe}
                    EventFlow website
                  </Link>
                </nav>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Kept outside the header: its backdrop-blur would pin this fixed bar. */}
      <MobileNav user={user} />
    </>
  );
}
