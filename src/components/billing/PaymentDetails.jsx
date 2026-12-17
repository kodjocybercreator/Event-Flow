import { useSiteSettings } from "../../lib/settings";

/*
 * Where providers send EventFlow's commission. The admin sets these in
 * Settings, so every provider sees the same, current details.
 */
export default function PaymentDetails({ reference }) {
  const { paymentAccounts, supportPhone } = useSiteSettings();

  if (paymentAccounts.length === 0) {
    return (
      <p className="text-sm text-mist">
        EventFlow hasn't added its payment details yet.
        {supportPhone ? ` Call or WhatsApp ${supportPhone} to pay.` : " Check back soon."}
      </p>
    );
  }

  return (
    <div>
      <ul className="divide-y divide-line rounded-xl border border-line bg-raised">
        {paymentAccounts.map((account) => (
          <li key={account.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-cream">{account.provider}</p>
              <p className="text-sm text-mist">
                {account.accountName}
                {account.branch ? `, ${account.branch} branch` : ""}
              </p>
            </div>
            <p className="font-mono text-base tracking-wide text-cream select-all">{account.accountNumber}</p>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs leading-5 text-fog">
        {reference
          ? `Put "${reference}" as the payment reference so we can match it to you.`
          : "Put your business name as the payment reference so we can match it to you."}
        {supportPhone ? ` Questions? ${supportPhone}.` : ""}
      </p>
    </div>
  );
}
