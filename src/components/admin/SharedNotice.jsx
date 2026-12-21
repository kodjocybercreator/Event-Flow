/* Tells the admin when a change here would not reach other people. */
export default function SharedNotice({ shared }) {
  if (shared.status === "ready") return null;
  if (shared.status === "loading") return <p role="status" className="text-sm text-mist">Loading...</p>;
  return (
    <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
      {shared.status === "off"
        ? "Shared storage isn't connected yet, so changes on this page stay in this browser. Ghana's holidays still switch on for everyone by themselves."
        : `${shared.error} Until then, changes on this page stay in this browser. Reload to try again.`}
    </p>
  );
}
