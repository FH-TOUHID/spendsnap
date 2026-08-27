import {
  CalendarDays,
  CircleDollarSign,
  ReceiptText,
  Trophy
} from "lucide-react";

import {
  money
} from "../lib/format.js";

export default function Stats({
  analytics
}) {
  const baseCurrency =
    analytics.baseCurrency ||
    "BDT";

  const cards = [
    {
      label:
        "Total spend",

      value:
        money(
          analytics.totalSpend,
          baseCurrency
        ),

      hint:
        analytics.convertedCurrencyCount
          ? `Normalized to ${baseCurrency}`
          : `Base currency: ${baseCurrency}`,

      icon:
        CircleDollarSign
    },

    {
      label:
        "This month",

      value:
        money(
          analytics.thisMonthSpend,
          baseCurrency
        ),

      hint:
        "Added this month",

      icon:
        CalendarDays
    },

    {
      label:
        "Receipts",

      value:
        analytics.receiptCount ||
        0,

      hint:
        "Saved expenses",

      icon:
        ReceiptText
    },

    {
      label:
        "Top category",

      value:
        analytics.topCategory ||
        "—",

      hint:
        `Highest ${baseCurrency} spend`,

      icon:
        Trophy
    }
  ];

  return (
    <div className="stats-grid">
      {cards.map(
        ({
          label,
          value,
          hint,
          icon: Icon
        }) => (
          <article
            className="stat-card"
            key={label}
          >
            <div className="stat-card-top">
              <div className="stat-icon">
                <Icon size={21} />
              </div>

              <span className="stat-status">
                Live
              </span>
            </div>

            <span className="stat-label">
              {label}
            </span>

            <strong>
              {value}
            </strong>

            <small>
              {hint}
            </small>
          </article>
        )
      )}
    </div>
  );
}