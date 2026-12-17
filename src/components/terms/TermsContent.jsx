import { useMemo } from "react";
import { TERMS_UPDATED, buildTerms } from "../../content/terms";
import { useSiteSettings } from "../../lib/settings";

/* The full terms and privacy policy, used by the page and the dialog. */
export default function TermsContent({ headingLevel = 2 }) {
  const settings = useSiteSettings();
  const sections = useMemo(() => buildTerms(settings), [settings]);
  const Heading = `h${headingLevel}`;

  return (
    <div className="text-[15px] leading-7 text-mist">
      <p className="text-sm text-fog">Last updated {TERMS_UPDATED}</p>

      {sections.map((section) => (
        <section key={section.id} id={`terms-${section.id}`} className="mt-7">
          <Heading className="text-base font-bold text-cream">{section.heading}</Heading>
          {section.paragraphs?.map((text) => (
            <p key={text.slice(0, 40)} className="mt-2">
              {text}
            </p>
          ))}
          {section.list && (
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              {section.list.map((text) => (
                <li key={text.slice(0, 40)}>{text}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
