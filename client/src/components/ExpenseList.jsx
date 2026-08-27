import { useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  Check,
  Download,
  Pencil,
  Search,
  SlidersHorizontal,
  Store,
  Trash2
} from "lucide-react";
import { displayDate, exportExpensesCsv, money } from "../lib/format.js";

const SORTS = {
  newest: (a, b) =>
    new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date),
  oldest: (a, b) =>
    new Date(a.createdAt || a.date) - new Date(b.createdAt || b.date),
  highest: (a, b) => Number(b.total || 0) - Number(a.total || 0),
  lowest: (a, b) => Number(a.total || 0) - Number(b.total || 0)
};

export default function ExpenseList({
  expenses = [],
  onDelete,
  onEdit
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("newest");
  const [confirmId, setConfirmId] = useState(null);
  const confirmTimer = useRef(null);

  const categories = useMemo(
    () => [
      "All",
      ...new Set(expenses.map((expense) => expense.category).filter(Boolean))
    ],
    [expenses]
  );

  const visible = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    const filtered = expenses.filter((expense) => {
      const matchesSearch =
        !normalizedQuery ||
        expense.merchant?.toLowerCase().includes(normalizedQuery) ||
        expense.category?.toLowerCase().includes(normalizedQuery) ||
        expense.notes?.toLowerCase().includes(normalizedQuery);

      const matchesCategory =
        category === "All" || expense.category === category;

      return matchesSearch && matchesCategory;
    });

    return filtered.slice().sort(SORTS[sort]);
  }, [expenses, query, category, sort]);

  function requestDelete(id) {
    if (confirmId === id) {
      window.clearTimeout(confirmTimer.current);
      setConfirmId(null);
      onDelete?.(id);
      return;
    }

    setConfirmId(id);

    window.clearTimeout(confirmTimer.current);

    confirmTimer.current = window.setTimeout(() => {
      setConfirmId((current) => (current === id ? null : current));
    }, 3000);
  }

  return (
    <section className="panel expense-panel" id="expenses">
      <div className="section-heading expense-heading">
        <div>
          <span className="eyebrow">Activity</span>
          <h2>Recent expenses</h2>
          <p className="section-copy">
            Search, filter, export and correct OCR results before your demo.
          </p>
        </div>

        <div className="list-title-actions">
          <span className="count-badge">{expenses.length} total</span>

          <button
            type="button"
            className="ghost-btn"
            disabled={!expenses.length}
            onClick={() => exportExpensesCsv(expenses)}
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {expenses.length > 0 && (
        <div className="expense-toolbar">
          <label className="search-box">
            <Search size={17} />

            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search merchant, category or notes"
              aria-label="Search expenses"
            />
          </label>

          <label className="select-wrap">
            <SlidersHorizontal size={16} />

            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              aria-label="Filter by category"
            >
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label className="select-wrap">
            <ArrowUpDown size={16} />

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              aria-label="Sort expenses"
            >
              <option value="newest">Newest added</option>
              <option value="oldest">Oldest added</option>
              <option value="highest">Highest amount</option>
              <option value="lowest">Lowest amount</option>
            </select>
          </label>
        </div>
      )}

      {expenses.length === 0 ? (
        <div className="empty-state expense-empty">
          <div className="empty-icon">
            <Store size={23} />
          </div>
          <strong>No expenses yet</strong>
          <span>Scan your first receipt to build your expense history.</span>
        </div>
      ) : visible.length === 0 ? (
        <div className="empty-state compact-empty">
          <strong>No matching expenses</strong>
          <span>Try another search term, category or sort option.</span>
        </div>
      ) : (
        <div className="expense-list">
          {visible.map((expense) => (
            <article className="expense-row" key={expense._id}>
              <div className="merchant-icon">
                <Store size={19} />
              </div>

              <div className="expense-main">
                <strong>{expense.merchant || "Unknown merchant"}</strong>

                <span>
                  <span className="category-dot" />
                  {expense.category || "Other"} · {displayDate(expense.date)}
                </span>

                {expense.ocrConfidence != null && (
                  <small>
                    OCR confidence {Math.round(Number(expense.ocrConfidence))}%
                  </small>
                )}
              </div>

              <div className="expense-amount">
                <strong>{money(expense.total, expense.currency)}</strong>
                <span>
                  {expense.items?.length || 0} item
                  {expense.items?.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="row-actions">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onEdit?.(expense)}
                  aria-label={`Edit ${expense.merchant || "expense"}`}
                  title="Edit OCR result"
                >
                  <Pencil size={16} />
                </button>

                <button
                  type="button"
                  className={`icon-btn danger ${
                    confirmId === expense._id ? "confirming" : ""
                  }`}
                  onClick={() => requestDelete(expense._id)}
                  aria-label={
                    confirmId === expense._id
                      ? "Confirm delete"
                      : `Delete ${expense.merchant || "expense"}`
                  }
                  title={
                    confirmId === expense._id
                      ? "Click again to confirm"
                      : "Delete"
                  }
                >
                  {confirmId === expense._id ? (
                    <Check size={17} />
                  ) : (
                    <Trash2 size={17} />
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
