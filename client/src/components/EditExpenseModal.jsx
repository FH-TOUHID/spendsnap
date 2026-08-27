import { useEffect, useState } from "react";
import { Loader2, Save, X } from "lucide-react";
import { CATEGORIES } from "../constants.js";
import { dateInputValue } from "../lib/format.js";

export default function EditExpenseModal({
  expense,
  saving,
  onClose,
  onSave
}) {
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!expense) {
      setForm(null);
      return;
    }

    setForm({
      merchant: expense.merchant || "",
      date: dateInputValue(expense.date),
      total: String(expense.total ?? ""),
      currency: expense.currency || "BDT",
      category: expense.category || "Other",
      notes: expense.notes || ""
    });

    setError("");
  }, [expense]);

  if (!expense || !form) return null;

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  async function submit(event) {
    event.preventDefault();

    const total = Number(form.total);

    if (!form.merchant.trim()) {
      setError("Merchant is required.");
      return;
    }

    if (!form.date) {
      setError("Receipt date is required.");
      return;
    }

    if (!Number.isFinite(total) || total <= 0) {
      setError("Total must be a positive number.");
      return;
    }

    setError("");

    await onSave?.({
      merchant: form.merchant.trim(),
      date: form.date,
      total,
      currency: form.currency.trim().toUpperCase() || "BDT",
      category: form.category,
      notes: form.notes.trim()
    });
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose?.();
        }
      }}
    >
      <section
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-expense-title"
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">OCR correction</span>
            <h2 id="edit-expense-title">Edit expense</h2>
            <p>
              Correct extraction mistakes without re-uploading the receipt.
            </p>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="Close edit expense"
          >
            <X size={18} />
          </button>
        </div>

        <form className="edit-form" onSubmit={submit}>
          <label className="field field-wide">
            <span>Merchant</span>
            <input
              value={form.merchant}
              onChange={(event) =>
                updateField("merchant", event.target.value)
              }
              autoFocus
            />
          </label>

          <label className="field">
            <span>Receipt date</span>
            <input
              type="date"
              value={form.date}
              onChange={(event) => updateField("date", event.target.value)}
            />
          </label>

          <label className="field">
            <span>Total</span>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={form.total}
              onChange={(event) => updateField("total", event.target.value)}
            />
          </label>

          <label className="field">
            <span>Currency</span>
            <input
              value={form.currency}
              maxLength={6}
              onChange={(event) =>
                updateField("currency", event.target.value)
              }
            />
          </label>

          <label className="field">
            <span>Category</span>
            <select
              value={form.category}
              onChange={(event) =>
                updateField("category", event.target.value)
              }
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>

          <label className="field field-wide">
            <span>Notes</span>
            <textarea
              rows="3"
              value={form.notes}
              onChange={(event) => updateField("notes", event.target.value)}
              placeholder="Optional note"
            />
          </label>

          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button type="submit" className="primary-inline-btn" disabled={saving}>
              {saving ? (
                <Loader2 className="spin" size={18} />
              ) : (
                <Save size={18} />
              )}
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
