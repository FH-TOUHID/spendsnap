const SYMBOLS = {
  BDT: "৳",
  USD: "$",
  EUR: "€",
  GBP: "£",
  CHF: "CHF "
};

export function money(value, currency = "BDT", maximumFractionDigits = 2) {
  const numeric = Number(value || 0);
  const code = String(currency || "BDT").toUpperCase();
  const symbol = SYMBOLS[code] ?? `${code} `;

  return `${symbol}${numeric.toLocaleString(undefined, {
    maximumFractionDigits
  })}`;
}

export function dateInputValue(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function displayDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown date";

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

export function exportExpensesCsv(expenses = []) {
  const headers = [
    "Merchant",
    "Category",
    "Receipt date",
    "Added at",
    "Total",
    "Currency",
    "Items",
    "Notes"
  ];

  const rows = expenses.map((expense) => [
    expense.merchant || "",
    expense.category || "",
    expense.date ? new Date(expense.date).toISOString().slice(0, 10) : "",
    expense.createdAt ? new Date(expense.createdAt).toISOString() : "",
    Number(expense.total || 0),
    expense.currency || "",
    expense.items?.length || 0,
    expense.notes || ""
  ]);

  const escapeCell = (value) => {
    const text = String(value ?? "");

    if (/[",\n]/.test(text)) {
      return `"${text.replaceAll('"', '""')}"`;
    }

    return text;
  };

  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCell).join(","))
    .join("\n");

  const blob = new Blob([`\uFEFF${csv}`], {
    type: "text/csv;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `spendsnap-expenses-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}
