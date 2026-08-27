const TOTAL_KEYWORDS = [
  "grand total",
  "net total",
  "amount payable",
  "amount due",
  "total amount",
  "balance due",
  "total"
];

const SUBTOTAL_KEYWORDS = [
  "subtotal",
  "sub total",
  "sub-total"
];

const TAX_KEYWORDS = [
  "vat",
  "tax",
  "gst"
];

const NON_ITEM_KEYWORDS = [
  ...TOTAL_KEYWORDS,
  ...SUBTOTAL_KEYWORDS,
  ...TAX_KEYWORDS,
  "cash",
  "change",
  "card",
  "visa",
  "mastercard",
  "invoice",
  "receipt",
  "phone",
  "mobile",
  "tel",
  "address",
  "table",
  "tisch",
  "thank you",
  "thanks"
];

export function parseReceipt(text = "") {
  const lines = text
    .split(/\r?\n/)
    .map((line) => cleanLine(line))
    .filter(Boolean);

  const totalMatch = findLabeledAmount(lines, TOTAL_KEYWORDS, {
    searchFromBottom: true
  });

  const subtotalMatch = findLabeledAmount(lines, SUBTOTAL_KEYWORDS);
  const taxMatch = findLabeledAmount(lines, TAX_KEYWORDS);

  const total =
    totalMatch?.amount ??
    findBottomFallbackAmount(lines) ??
    0;

  const currency = detectCurrency(
    totalMatch?.line || "",
    text
  );

  return {
    merchant: findMerchant(lines),
    date: findDate(text),
    items: findItems(lines, total),
    subtotal: subtotalMatch?.amount || 0,
    tax: taxMatch?.amount || 0,
    total,
    currency
  };
}

function cleanLine(line) {
  return String(line || "")
    .replace(/[|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findMerchant(lines) {
  const ignored = [
    "receipt",
    "invoice",
    "cash memo",
    "customer copy",
    "tax invoice",
    "welcome",
    "thank you"
  ];

  const candidate = lines.slice(0, 8).find((line) => {
    const normalized = line.toLowerCase();

    const hasLetters = /[a-zA-Z]{3,}/.test(line);
    const mostlyNumbers = /^[\d\s\-/:.,]+$/.test(line);
    const ignoredLine = ignored.some((word) =>
      normalized.includes(word)
    );

    return hasLetters && !mostlyNumbers && !ignoredLine;
  });

  return candidate || lines[0] || "Unknown Merchant";
}

function findLabeledAmount(
  lines,
  keywords,
  { searchFromBottom = false } = {}
) {
  const indexes = searchFromBottom
    ? [...lines.keys()].reverse()
    : [...lines.keys()];

  for (const index of indexes) {
    const line = lines[index];
    const normalized = line.toLowerCase();

    if (!keywords.some((keyword) => normalized.includes(keyword))) {
      continue;
    }

    const amounts = extractAmounts(line);

    if (amounts.length) {
      return {
        line,
        amount: amounts[amounts.length - 1]
      };
    }

    const nextLine = lines[index + 1];

    if (nextLine) {
      const nextAmounts = extractAmounts(nextLine);

      if (nextAmounts.length) {
        return {
          line: `${line} ${nextLine}`,
          amount: nextAmounts[nextAmounts.length - 1]
        };
      }
    }
  }

  return null;
}

function findBottomFallbackAmount(lines) {
  const candidates = lines
    .slice(-10)
    .flatMap((line) =>
      extractAmounts(line).map((amount) => ({
        amount,
        line
      }))
    )
    .filter(
      ({ amount }) =>
        Number.isFinite(amount) &&
        amount > 0 &&
        amount < 100000000
    );

  if (!candidates.length) return null;

  return Math.max(...candidates.map((item) => item.amount));
}

function extractAmounts(line) {
  const matches =
    String(line || "").match(
      /(?:৳|tk\.?|bdt|usd|eur|chf|gbp|\$|€|£)?\s*(?:\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)/gi
    ) || [];

  return matches
    .map((value) =>
      value
        .replace(/৳|tk\.?|bdt|usd|eur|chf|gbp|\$|€|£/gi, "")
        .trim()
    )
    .map(parseMoneyToken)
    .filter((value) => Number.isFinite(value));
}

function parseMoneyToken(token) {
  let value = String(token || "").replace(/\s/g, "");

  const lastComma = value.lastIndexOf(",");
  const lastDot = value.lastIndexOf(".");

  if (lastComma >= 0 && lastDot >= 0) {
    const decimalSeparator =
      lastComma > lastDot ? "," : ".";

    const thousandsSeparator =
      decimalSeparator === "," ? "." : ",";

    value = value.split(thousandsSeparator).join("");

    if (decimalSeparator === ",") {
      value = value.replace(",", ".");
    }

    return Number(value);
  }

  if (lastComma >= 0) {
    const parts = value.split(",");

    if (parts.length === 2 && parts[1].length === 2) {
      return Number(`${parts[0]}.${parts[1]}`);
    }

    return Number(parts.join(""));
  }

  if (lastDot >= 0) {
    const parts = value.split(".");

    if (
      parts.length > 2 ||
      (parts.length === 2 && parts[1].length === 3)
    ) {
      return Number(parts.join(""));
    }
  }

  return Number(value);
}

function detectCurrency(totalLine, fullText) {
  const totalCurrency = detectCurrencyInText(totalLine);

  if (totalCurrency) return totalCurrency;

  return detectCurrencyInText(fullText) || "BDT";
}

function detectCurrencyInText(text = "") {
  const normalized = text.toLowerCase();

  if (
    text.includes("৳") ||
    /\bbdt\b/i.test(text) ||
    /\btk\.?\b/i.test(text)
  ) {
    return "BDT";
  }

  if (/\bchf\b/i.test(text)) return "CHF";
  if (text.includes("€") || /\beur\b/i.test(text)) return "EUR";
  if (text.includes("£") || /\bgbp\b/i.test(text)) return "GBP";
  if (text.includes("$") || /\busd\b/i.test(text)) return "USD";

  if (normalized.includes("taka")) return "BDT";

  return null;
}

function findDate(text) {
  const patterns = [
    {
      regex: /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/,
      map: (match) => [
        Number(match[1]),
        Number(match[2]),
        Number(match[3])
      ]
    },
    {
      regex: /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/,
      map: (match) => [
        Number(match[3]),
        Number(match[2]),
        Number(match[1])
      ]
    }
  ];

  for (const { regex, map } of patterns) {
    const match = text.match(regex);

    if (!match) continue;

    const [year, month, day] = map(match);
    const date = safeDate(year, month, day);

    if (date) return date;
  }

  const monthNameMatch = text.match(
    /\b(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{4})\b/i
  );

  if (monthNameMatch) {
    const parsed = new Date(
      `${monthNameMatch[1]} ${monthNameMatch[2]} ${monthNameMatch[3]}`
    );

    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  return new Date();
}

function safeDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function findItems(lines, grandTotal) {
  const items = [];

  for (const line of lines) {
    const normalized = line.toLowerCase();

    if (
      NON_ITEM_KEYWORDS.some((keyword) =>
        normalized.includes(keyword)
      )
    ) {
      continue;
    }

    if (looksLikeDateOrTime(line)) continue;

    const amounts = extractAmounts(line);

    if (!amounts.length) continue;

    const amount = amounts[amounts.length - 1];

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      (grandTotal > 0 && amount > grandTotal * 1.05)
    ) {
      continue;
    }

    const priceTokenMatch = line.match(
      /(?:৳|tk\.?|bdt|usd|eur|chf|gbp|\$|€|£)?\s*(?:\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*$/i
    );

    if (!priceTokenMatch) continue;

    let name = line
      .slice(0, priceTokenMatch.index)
      .replace(/\s+[xX]\s*\d+(?:[.,]\d+)?\s*$/, "")
      .trim();

    if (
      name.length < 2 ||
      !/[a-zA-Z]/.test(name) ||
      name.length > 100
    ) {
      continue;
    }

    const quantityMatch = line.match(
      /\b(\d+(?:\.\d+)?)\s*[xX]\b/
    );

    const quantity = quantityMatch
      ? Math.max(Number(quantityMatch[1]) || 1, 0.01)
      : 1;

    items.push({
      name,
      quantity,
      unitPrice: amount / quantity,
      amount
    });

    if (items.length >= 20) break;
  }

  return items;
}

function looksLikeDateOrTime(line) {
  return (
    /\b\d{1,2}:\d{2}(?::\d{2})?\b/.test(line) ||
    /\b\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}\b/.test(line)
  );
}
