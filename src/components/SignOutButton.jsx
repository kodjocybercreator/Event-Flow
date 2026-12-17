import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "../lib/navigation";

/*
 * Sign-out lives only in the navigation and always asks first, so a stray
 * tap on a phone doesn't throw anyone out mid-booking.
 */
export default function SignOutButton({ className = "", children = "Sign out", onDone }) {
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const confirm = () => {
    setOpen(false);
    signOut();
    onDone?.();
    navigate("/", { replace: true });
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        aria-labelledby="sign-out-title"
        className="m-auto w-[min(92vw,380px)] rounded-2xl border border-line bg-raised p-0 text-cream backdrop:bg-ink/50"
      >
        <div className="p-5 sm:p-6">
          <h2 id="sign-out-title" className="text-lg font-bold">
            Sign out of EventFlow?
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-mist">
            Your bookings and messages stay saved. You can sign back in any time.
          </p>
          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-lg border border-line-bright px-4 py-2.5 text-sm font-medium hover:bg-paper"
            >
              Stay signed in
            </button>
            <button
              type="button"
              onClick={confirm}
              className="flex-1 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-raised hover:bg-ink/90"
            >
              Sign out
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
