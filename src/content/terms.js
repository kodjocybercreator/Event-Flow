/*
 * EventFlow Terms and Conditions and Privacy Policy.
 *
 * Written to match how the app actually works (bookings, drafts,
 * monthly commission, holds, blacklisting). Commission figures are read
 * from the admin's live settings so the terms never disagree with what
 * providers are billed.
 *
 * IMPORTANT: this is a plain-language starting point, not legal advice.
 * Have a lawyer qualified in Ghana review it before public launch, and
 * bump TERMS_VERSION whenever the wording changes so accounts record
 * which version they accepted.
 */

export const TERMS_VERSION = "2026-12-17";
export const TERMS_UPDATED = "17 December 2026";

function ordinal(day) {
  const n = Math.max(1, Number(day) || 1);
  const suffix =
    n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th";
  return `${n}${suffix}`;
}

export function buildTerms(settings) {
  const { vendorPercent, venuePercent, freeMonths, graceDays } = settings.commission;
  const contact = settings.supportPhone
    ? `by phone or WhatsApp on ${settings.supportPhone}`
    : "through the contact details shown on the EventFlow website";
  const months = `${freeMonths} month${freeMonths === 1 ? "" : "s"}`;

  return [
    {
      id: "about",
      heading: "1. About these terms",
      paragraphs: [
        "EventFlow is an online marketplace that helps people in Ghana find and book event vendors and venues. These terms explain the rules for using EventFlow and what you and we can expect from each other.",
        "By creating an account or using EventFlow you agree to these terms and to the privacy policy in section 12. If you do not agree, please do not use EventFlow.",
        "\"Organizer\" means someone booking for an event. \"Provider\" means a vendor or venue owner offering services or spaces. \"We\" and \"EventFlow\" mean the people who run this website.",
      ],
    },
    {
      id: "accounts",
      heading: "2. Your account",
      list: [
        "You must be at least 18 years old and able to enter into a binding agreement.",
        "The details you give us must be true and kept up to date. You can change them at any time from your profile page.",
        "Keep your password private. You are responsible for what happens on your account. Tell us straight away if you think someone else has used it.",
        "Each person or business should have one account for each role. Do not create accounts for someone else without their permission.",
      ],
    },
    {
      id: "organizers",
      heading: "3. Booking as an organizer",
      list: [
        "Sending a booking request does not confirm a booking. A booking is confirmed only when you and the provider both accept the same price.",
        "Check a provider's details, photos and price before you accept. Ask questions in Messages before committing.",
        "Once a price is locked, both sides are expected to honour it. If plans change, tell the provider as early as possible.",
      ],
    },
    {
      id: "providers",
      heading: "4. Listing as a vendor or venue owner",
      list: [
        "You may save a service or venue as a private draft or publish it. Published listings can be seen by anyone visiting EventFlow.",
        "Your listings must be accurate and honest: real prices, real capacity, real availability, and photos of your own work or space.",
        "You must own, or have permission to use, every photo and piece of text you upload. You remain the owner; you allow EventFlow to show it on the website for as long as it is listed.",
        "When you accept a price, you agree to deliver what was agreed. Repeatedly cancelling confirmed bookings may lead to suspension.",
      ],
    },
    {
      id: "payments",
      heading: "5. Payments between organizers and providers",
      paragraphs: [
        "EventFlow does not collect, hold or process payments between organizers and providers. How and when the organizer pays the provider, including any deposit, refund or cancellation fee, is agreed directly between them.",
        "EventFlow is not a party to that agreement and is not responsible if either side does not pay or does not deliver. We strongly suggest agreeing payment terms in writing in Messages before the event.",
      ],
    },
    {
      id: "commission",
      heading: "6. EventFlow commission (providers only)",
      paragraphs: [
        `When a booking's price is locked, EventFlow charges the provider a commission of ${vendorPercent}% for vendors and ${venuePercent}% for venue owners, calculated on the locked price. Organizers do not pay commission.`,
        `New providers pay no commission on bookings locked during their first ${months} after signing up.`,
        `Commission is added up for each calendar month. The total for a month must be paid by the ${ordinal(graceDays)} day of the following month, using the bank or mobile money details shown on your dashboard.`,
        "After paying, enter the transaction ID from your receipt on your dashboard. A payment only counts once EventFlow has checked and confirmed it.",
        "If a month is not paid by the due date, your account is put on hold: your dashboard is locked and your listings are hidden until we confirm the payment. Bookings already confirmed with organizers remain your responsibility while on hold.",
        "We may change the commission rates, free period or due date. We will show the change on the website before it applies, and the terms shown here always reflect the current figures.",
      ],
    },
    {
      id: "conduct",
      heading: "7. Using EventFlow fairly",
      paragraphs: ["You must not:"],
      list: [
        "give false information, pretend to be someone else, or create fake listings, bookings or reviews;",
        "harass, threaten, insult or discriminate against anyone;",
        "use EventFlow for anything illegal under the laws of Ghana, including fraud;",
        "move a booking off EventFlow after agreeing it here in order to avoid commission;",
        "copy, scrape or interfere with the website, or try to access accounts or data that are not yours.",
      ],
    },
    {
      id: "suspension",
      heading: "8. Suspension and blacklisting",
      paragraphs: [
        "We may suspend or blacklist an account that breaks these terms, appears fraudulent, or puts other users at risk. A blacklisted person cannot sign in, their listings are hidden, and the same email address or phone number cannot be used to register again.",
        `If you think we have made a mistake, contact us ${contact} and we will review it.`,
        "You can stop using EventFlow at any time. Ask us to close your account and we will do so once any commission you owe is settled.",
      ],
    },
    {
      id: "liability",
      heading: "9. Our responsibility",
      list: [
        "We work to keep EventFlow available and accurate, but we provide it \"as is\" and cannot promise it will always be error-free or uninterrupted.",
        "Providers are independent businesses, not EventFlow employees. We do not guarantee the quality, safety or legality of any service or venue listed.",
        "As far as the law of Ghana allows, EventFlow is not liable for losses arising from agreements between organizers and providers, or for indirect losses such as lost profits. Nothing in these terms removes rights you have under Ghanaian law that cannot be excluded.",
      ],
    },
    {
      id: "notices",
      heading: "10. Messages and notifications",
      paragraphs: [
        "We send booking updates, counter offers and account notices to your EventFlow inbox. Where available, we may also send them to the email address and phone number on your account. Keep these details current so you do not miss anything important.",
      ],
    },
    {
      id: "changes",
      heading: "11. Changes to these terms",
      paragraphs: [
        `We may update these terms. The date at the top shows when they last changed. If a change is significant we will tell you on the website or by notification. Continuing to use EventFlow after a change means you accept the updated terms.`,
      ],
    },
    {
      id: "privacy",
      heading: "12. Privacy policy",
      paragraphs: [
        "We handle personal data in line with Ghana's Data Protection Act, 2012 (Act 843).",
        "What we collect: your name, email address, phone number and account type; business details, photos and listings if you are a provider; booking requests, prices and messages; and commission payment references.",
        "Why we use it: to run your account, show your listings, connect organizers with providers, send notifications, collect commission, and keep the platform safe.",
        "Who can see it: the other side of a booking sees the contact details needed to arrange it. Published listings are public. EventFlow administrators can see account and booking information to run and protect the service. We do not sell your personal data.",
        "We use service providers only where needed to run EventFlow, such as email and SMS delivery, and they may only use your data for that purpose.",
        "We keep data while your account is open and for as long afterwards as the law or unresolved commission requires.",
        `You may ask to see, correct or delete your personal data by contacting us ${contact}. You can correct most details yourself from your profile page.`,
      ],
    },
    {
      id: "law",
      heading: "13. Law and contact",
      paragraphs: [
        "These terms are governed by the laws of the Republic of Ghana, and the courts of Ghana have jurisdiction over any dispute.",
        `Questions about these terms? Contact us ${contact}.`,
      ],
    },
  ];
}
