import { useEffect, useRef, useState } from "react";
import { Icon } from "../ui/Icon";
import TermsContent from "./TermsContent";

/*
 * Full terms in a dialog. "I agree" unlocks once the reader reaches the
 * end, so nobody agrees to terms they were never shown. Uses the native
 * <dialog> element for focus trapping and Escape-to-close.
 */
export default function TermsDialog({ open, onAgree, onClose }) {
  const dialogRef = useRef(null);
  const bodyRef = useRef(null);
  const [reachedEnd, setReachedEnd] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      bodyRef.current?.scrollTo(0, 0);
      // On very tall screens the whole text may already be visible.
      const frame = window.requestAnimationFrame(() => {
        const body = bodyRef.current;
        if (body && body.scrollHeight <= body.clientHeight + 24) setReachedEnd(true);
      });
      return () => window.cancelAnimationFrame(frame);
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const checkEnd = () => {
    const body = bodyRef.current;
    if (body && body.scrollTop + body.clientHeight >= body.scrollHeight - 24) setReachedEnd(true);
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="terms-dialog-title"
      className="m-auto h-[min(90vh,760px)] w-[min(94vw,720px)] overflow-hidden rounded-2xl border border-line bg-raised p-0 text-cream backdrop:bg-ink/60"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <h2 id="terms-dialog-title" className="text-lg font-bold">
              Terms and conditions
            </h2>
            <p className="text-sm text-mist">Including our privacy policy. Please read to the end.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close terms"
            className="rounded-lg p-2 text-mist hover:bg-paper hover:text-cream"
          >
            <Icon name="x" />
          </button>
        </header>

        <div ref={bodyRef} onScroll={checkEnd} className="flex-1 overflow-y-auto px-6 pb-8">
          <TermsContent headingLevel={3} />
        </div>

        <footer className="flex flex-col-reverse gap-3 border-t border-line bg-paper px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-mist" aria-live="polite">
            {reachedEnd ? "Thanks for reading." : "Scroll to the end to agree."}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-line-bright bg-raised px-4 py-2 text-sm font-medium text-cream hover:bg-paper"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!reachedEnd}
              onClick={onAgree}
              className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-raised hover:bg-gold-dim disabled:cursor-not-allowed disabled:opacity-50"
            >
              I agree
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
