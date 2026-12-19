import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import SignOutButton from "./SignOutButton";
import { Icon } from "./ui/Icon";
import { ME_PATH } from "../lib/navigation";
import { roleOf } from "../lib/profile";

const row =
  "flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50";

/*
 * The "Me" button and the menu it opens. Used in the top bar and in the
 * phone bottom bar; `placement` says which side of the button the menu
 * opens on. This is the only place to sign out.
 */
export default function MeMenu({ user, placement = "below", label, className = "", buttonClassName = "", children }) {
  const { pathname } = useLocation();
  const menuId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  // Remembers the page it was opened on, so it closes on navigation.
  const [openOn, setOpenOn] = useState(null);
  const open = openOn === pathname;
  const close = () => setOpenOn(null);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpenOn(null);
    };
    const onKeyDown = (event) => {
      // Escape inside the sign-out question only closes that question.
      if (event.key !== "Escape" || rootRef.current?.querySelector("dialog[open]")) return;
      setOpenOn(null);
      buttonRef.current?.focus();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const mePath = ME_PATH[roleOf(user)] || "/account/profile";

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpenOn(open ? null : pathname)}
        className={buttonClassName}
      >
        {children}
      </button>

      {open && (
        <div
          id={menuId}
          className={`absolute right-0 z-50 w-60 rounded-2xl border border-line bg-raised p-2 shadow-xl shadow-ink/15 ${
            placement === "above" ? "bottom-full mb-2 mr-2" : "top-full mt-2"
          }`}
        >
          <Link to={mePath} onClick={close} className={`${row} text-cream hover:bg-surface`}>
            <Icon name="user" className="text-lg text-mist" />
            My profile
          </Link>
          <Link to="/" onClick={close} className={`${row} text-cream hover:bg-surface`}>
            <Icon name="home" className="text-lg text-mist" />
            EventFlow website
          </Link>
          <div className="mt-1 border-t border-line pt-1">
            <SignOutButton onDone={close} className={`${row} text-rose-700 hover:bg-rose-50`}>
              <Icon name="logout" className="text-lg" />
              Sign out
            </SignOutButton>
          </div>
        </div>
      )}
    </div>
  );
}
