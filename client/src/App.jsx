import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import {
  ArrowDown,
  CheckCircle2,
  RefreshCw,
  ScanLine,
  Sparkles,
  WalletCards
} from "lucide-react";

import {
  api
} from "./lib/api.js";

import AnalyticsPanel from "./components/AnalyticsPanel.jsx";
import EditExpenseModal from "./components/EditExpenseModal.jsx";
import ExpenseList from "./components/ExpenseList.jsx";
import Stats from "./components/Stats.jsx";
import Toast from "./components/Toast.jsx";
import TrendChart from "./components/TrendChart.jsx";
import UploadReceipt from "./components/UploadReceipt.jsx";

const initialAnalytics = {
  totalSpend: 0,
  thisMonthSpend: 0,
  receiptCount: 0,
  topCategory: "—",
  categoryBreakdown: [],

  baseCurrency:
    "BDT",

  convertedCurrencyCount:
    0,

  unconvertedCount:
    0
};

export default function App() {
  const [
    expenses,
    setExpenses
  ] = useState([]);

  const [
    analytics,
    setAnalytics
  ] =
    useState(
      initialAnalytics
    );

  const [
    loading,
    setLoading
  ] = useState(true);

  const [
    loadError,
    setLoadError
  ] = useState("");

  const [
    apiOnline,
    setApiOnline
  ] = useState(false);

  const [
    toast,
    setToast
  ] = useState(null);

  const [
    editingExpense,
    setEditingExpense
  ] = useState(null);

  const [
    savingEdit,
    setSavingEdit
  ] = useState(false);

  const toastTimer =
    useRef(null);

  const showToast =
    useCallback(
      (
        message,
        type = "success"
      ) => {
        window.clearTimeout(
          toastTimer.current
        );

        setToast({
          message,
          type
        });

        toastTimer.current =
          window.setTimeout(
            () => {
              setToast(null);
            },
            3400
          );
      },
      []
    );

  const loadData =
    useCallback(
      async () => {
        setLoadError("");

        try {
          const [
            expenseData,
            analyticsData
          ] =
            await Promise.all([
              api.listExpenses(),
              api.analytics()
            ]);

          setExpenses(
            Array.isArray(
              expenseData
            )
              ? expenseData
              : []
          );

          setAnalytics({
            ...initialAnalytics,
            ...(analyticsData ||
              {})
          });

          setApiOnline(true);
        } catch (error) {
          console.error(
            error
          );

          setApiOnline(
            false
          );

          setLoadError(
            error.message ||
              "Could not load dashboard data."
          );
        } finally {
          setLoading(false);
        }
      },
      []
    );

  useEffect(() => {
    loadData();

    return () => {
      window.clearTimeout(
        toastTimer.current
      );
    };
  }, [loadData]);

  async function handleUploaded(
    expense
  ) {
    /*
      IMPORTANT:
      Reload both expenses
      AND analytics after upload.
    */

    await loadData();

    const confidence =
      expense?.ocrConfidence !=
      null
        ? ` · ${Math.round(
            Number(
              expense.ocrConfidence
            )
          )}% OCR confidence`
        : "";

    showToast(
      `Saved ${
        expense?.merchant ||
        "receipt"
      }${confidence}`
    );
  }

  async function deleteExpense(
    id
  ) {
    try {
      await api.deleteExpense(
        id
      );

      /*
        Refresh analytics after delete too.
      */

      await loadData();

      showToast(
        "Expense deleted."
      );
    } catch (error) {
      showToast(
        error.message ||
          "Could not delete expense.",
        "error"
      );
    }
  }

  async function saveExpenseEdits(
    updates
  ) {
    if (!editingExpense) {
      return;
    }

    setSavingEdit(
      true
    );

    try {
      await api.updateExpense(
        editingExpense._id,
        updates
      );

      setEditingExpense(
        null
      );

      /*
        Refresh dashboard because
        category/amount may have changed.
      */

      await loadData();

      showToast(
        "Expense corrected successfully."
      );
    } catch (error) {
      showToast(
        error.message ||
          "Could not update expense.",
        "error"
      );
    } finally {
      setSavingEdit(
        false
      );
    }
  }

  function scrollToUpload() {
    document
      .getElementById(
        "upload-receipt"
      )
      ?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
  }

  function scrollToExpenses() {
    document
      .getElementById(
        "expenses"
      )
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-wrap">
            <div className="brand-mark">
              <Sparkles size={21} />
            </div>

            <div>
              <h1>
                SpendSnap AI
              </h1>

              <p>
                Smart receipt expense manager
              </p>
            </div>
          </div>

          <div
            className={`status-pill ${
              apiOnline
                ? "status-online"
                : "status-offline"
            }`}
          >
            <span />

            {apiOnline
              ? "AI workspace online"
              : "API offline"}
          </div>
        </div>
      </header>

      <div className="content">
        <section className="hero">
          <div className="hero-copy">
            <span className="hero-pill">
              <Sparkles size={14} />

              AI-powered expense manager
            </span>

            <h2>
              Your receipts,
              organized{" "}
              <em>
                automatically.
              </em>
            </h2>

            <p>
              Upload a receipt and let SpendSnap
              extract the merchant, date, amount,
              items and category — then correct
              anything OCR gets wrong.
            </p>

            <div className="hero-actions">
              <button
                className="hero-primary"
                onClick={
                  scrollToUpload
                }
                type="button"
              >
                <ScanLine size={19} />

                Scan a receipt
              </button>

              <button
                className="hero-secondary"
                onClick={
                  scrollToExpenses
                }
                type="button"
              >
                View expenses

                <ArrowDown size={17} />
              </button>
            </div>

            <div className="hero-proof">
              <span>
                <CheckCircle2 size={16} />
                No image storage
              </span>

              <span>
                <CheckCircle2 size={16} />
                Duplicate protection
              </span>

              <span>
                <CheckCircle2 size={16} />
                Editable OCR
              </span>

              <span>
                <CheckCircle2 size={16} />
                Multi-chart analytics
              </span>
            </div>
          </div>

          <div
            className="hero-visual"
            aria-hidden="true"
          >
            <div className="orb-ring ring-one" />

            <div className="orb-ring ring-two" />

            <div className="hero-orb">
              <WalletCards size={47} />

              <span className="scan-line" />
            </div>

            <div className="floating-chip chip-one">
              AI extracted
            </div>

            <div className="floating-chip chip-two">
              Ready to correct
            </div>
          </div>
        </section>

        {loadError && (
          <div
            className="alert error-alert"
            role="alert"
          >
            <div>
              <strong>
                Dashboard connection issue
              </strong>

              <span>
                {loadError}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setLoading(true);

                loadData();
              }}
            >
              <RefreshCw size={17} />

              Retry
            </button>
          </div>
        )}

        <Stats
          analytics={
            analytics
          }
        />

        <div className="dashboard-grid">
          <UploadReceipt
            onUploaded={
              handleUploaded
            }
            onError={(
              message
            ) =>
              showToast(
                message,
                "error"
              )
            }
          />

          <AnalyticsPanel
            data={
              analytics
                .categoryBreakdown
            }

            expenses={
              expenses
            }

            baseCurrency={
              analytics
                .baseCurrency
            }

            convertedCurrencyCount={
              analytics
                .convertedCurrencyCount
            }

            unconvertedCount={
              analytics
                .unconvertedCount
            }
          />
        </div>

        <div className="dashboard-grid secondary">
          <TrendChart
            expenses={
              expenses
            }

            baseCurrency={
              analytics
                .baseCurrency
            }
          />

          {loading ? (
            <section
              className="panel skeleton-panel"
              aria-label="Loading expenses"
            >
              <div className="skeleton skeleton-title" />

              {[1, 2, 3, 4].map(
                (item) => (
                  <div
                    className="skeleton skeleton-row"
                    key={item}
                  />
                )
              )}
            </section>
          ) : (
            <ExpenseList
              expenses={
                expenses
              }

              onDelete={
                deleteExpense
              }

              onEdit={
                setEditingExpense
              }
            />
          )}
        </div>
      </div>

      <Toast
        toast={toast}
        onClose={() => {
          window.clearTimeout(
            toastTimer.current
          );

          setToast(null);
        }}
      />

      <EditExpenseModal
        expense={
          editingExpense
        }

        saving={
          savingEdit
        }

        onClose={() => {
          if (!savingEdit) {
            setEditingExpense(
              null
            );
          }
        }}

        onSave={
          saveExpenseEdits
        }
      />
    </main>
  );
}