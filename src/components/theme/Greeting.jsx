import { PALETTES } from "../../lib/occasions";
import Motif from "./Motif";

/* The greeting strip with bunting under it. Colours come from the occasion itself, so the admin can preview any. */
export default function Greeting({ occasion, greeting }) {
  const { ink, extra } = PALETTES[occasion.palette];
  const flags = Array.from({ length: 60 }, (_, index) => extra[index % extra.length]);
  return (
    <div role="note" aria-label="Greeting" className="overflow-hidden">
      <div className="flex items-center justify-center gap-3 px-4 py-2.5 text-center text-white sm:gap-4" style={{ background: ink }}>
        <Motif name={occasion.motif} className="h-5 w-5 shrink-0" style={{ color: extra[1] }} />
        <p className="text-base font-semibold leading-snug sm:text-lg">{greeting}</p>
        <Motif name={occasion.motif} className="h-5 w-5 shrink-0" style={{ color: extra[1] }} />
      </div>
      <div aria-hidden="true" className="flex h-3 justify-center">
        {flags.map((color, index) => (
          <span key={index} className="h-3 w-8 shrink-0" style={{ background: color, clipPath: "polygon(0 0, 100% 0, 50% 100%)" }} />
        ))}
      </div>
    </div>
  );
}
