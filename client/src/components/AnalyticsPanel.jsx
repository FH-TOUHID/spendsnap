import { useMemo, useState } from "react";

import {
  BarChart3,
  ChartNoAxesColumnIncreasing,
  ChartPie,
  CircleDot,
  TrendingUp
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import {
  CHART_PALETTE
} from "../constants.js";

import {
  money
} from "../lib/format.js";

/* =========================================================
   HELPERS
========================================================= */

function getNormalizedAmount(
  expense,
  baseCurrency = "BDT"
) {
  /*
    New records:
    use baseTotal.

    Example:
    $10 USD
      ↓
    baseTotal = ~৳1200
  */

  const baseTotal =
    Number(
      expense?.baseTotal
    );

  if (
    Number.isFinite(baseTotal) &&
    baseTotal > 0
  ) {
    return baseTotal;
  }

  /*
    Fallback for old records:

    If original currency is already
    the dashboard base currency,
    total can be used directly.
  */

  const expenseCurrency =
    String(
      expense?.currency ||
        baseCurrency
    )
      .trim()
      .toUpperCase();

  const normalizedBaseCurrency =
    String(
      baseCurrency ||
        "BDT"
    )
      .trim()
      .toUpperCase();

  if (
    expenseCurrency ===
    normalizedBaseCurrency
  ) {
    const total =
      Number(
        expense?.total || 0
      );

    return Number.isFinite(total)
      ? total
      : 0;
  }

  /*
    Foreign currency without baseTotal
    cannot safely participate in
    BDT/base-currency charts.
  */

  return 0;
}

/* =========================================================
   BAR TOOLTIP
========================================================= */

function SpendingTooltip({
  active,
  payload,
  label,
  currency
}) {
  if (
    !active ||
    !payload?.length
  ) {
    return null;
  }

  const point =
    payload[0]?.payload || {};

  return (
    <div className="chart-tooltip">
      <strong>
        {point.category ||
          label ||
          "Spend"}
      </strong>

      <span>
        {money(
          payload[0].value,
          currency
        )}
      </span>
    </div>
  );
}

/* =========================================================
   PIE / DONUT TOOLTIP
========================================================= */

function PieTooltip({
  active,
  payload,
  currency
}) {
  if (
    !active ||
    !payload?.length
  ) {
    return null;
  }

  const point =
    payload[0]?.payload || {};

  return (
    <div className="chart-tooltip">
      <strong>
        {point.category ||
          "Category"}
      </strong>

      <span>
        {money(
          point.amount,
          currency
        )}
      </span>

      <small>
        {Number(
          point.percentage || 0
        ).toFixed(1)}
        % of tracked spend
      </small>
    </div>
  );
}

/* =========================================================
   HISTOGRAM TOOLTIP
========================================================= */

function HistogramTooltip({
  active,
  payload,
  label
}) {
  if (
    !active ||
    !payload?.length
  ) {
    return null;
  }

  const count =
    Number(
      payload[0]?.value || 0
    );

  return (
    <div className="chart-tooltip">
      <strong>
        {label}
      </strong>

      <span>
        {count} expense
        {count === 1
          ? ""
          : "s"}
      </span>
    </div>
  );
}

/* =========================================================
   BUILD HISTOGRAM

   IMPORTANT:
   Uses baseTotal rather than filtering
   by original receipt currency.
========================================================= */

function buildHistogram(
  expenses,
  baseCurrency
) {
  const values =
    expenses
      .map((expense) => {
        const baseTotal =
          Number(
            expense.baseTotal
          );

        if (
          Number.isFinite(
            baseTotal
          ) &&
          baseTotal > 0
        ) {
          return baseTotal;
        }

        const total =
          Number(
            expense.total || 0
          );

        return Number.isFinite(
          total
        )
          ? total
          : 0;
      })
      .filter(
        (value) =>
          value > 0
      );

  if (!values.length) {
    return [];
  }

  const min =
    Math.min(...values);

  const max =
    Math.max(...values);

  if (min === max) {
    return [
      {
        range:
          money(
            min,
            baseCurrency,
            0
          ),
        count:
          values.length
      }
    ];
  }

  const binCount =
    Math.min(
      6,
      Math.max(
        3,
        Math.ceil(
          Math.sqrt(
            values.length
          )
        )
      )
    );

  const binSize =
    (max - min) /
    binCount;

  const bins =
    Array.from(
      {
        length:
          binCount
      },
      (_, index) => ({
        start:
          min +
          index *
            binSize,

        end:
          index ===
          binCount - 1
            ? max
            : min +
              (index + 1) *
                binSize,

        count: 0
      })
    );

  values.forEach(
    (value) => {
      let index =
        Math.floor(
          (value - min) /
            binSize
        );

      if (
        index >=
        binCount
      ) {
        index =
          binCount - 1;
      }

      bins[index].count +=
        1;
    }
  );

  return bins.map(
    (bin) => ({
      range:
        `${money(
          bin.start,
          baseCurrency,
          0
        )}–${money(
          bin.end,
          baseCurrency,
          0
        )}`,

      count:
        bin.count
    })
  );
}

/* =========================================================
   LEGEND
========================================================= */

function Legend({
  data,
  currency
}) {
  return (
    <div className="chart-legend">
      {data.map(
        (
          item,
          index
        ) => (
          <div
            className="legend-item"
            key={
              item.category
            }
          >
            <span
              className="legend-color"
              style={{
                background:
                  CHART_PALETTE[
                    index %
                      CHART_PALETTE.length
                  ]
              }}
            />

            <div>
              <strong>
                {
                  item.category
                }
              </strong>

              <span>
                {money(
                  item.amount,
                  currency
                )}
              </span>
            </div>

            <small>
              {Number(
                item.percentage ||
                  0
              ).toFixed(0)}
              %
            </small>
          </div>
        )
      )}
    </div>
  );
}

/* =========================================================
   COMPONENT
========================================================= */

export default function AnalyticsPanel({
  data = [],
  expenses = [],
  baseCurrency = "BDT",

  /*
    New props from App.jsx
  */

  convertedCurrencyCount = 0,
  unconvertedCount = 0
}) {
  const [
    chartType,
    setChartType
  ] =
    useState("bar");

  /* =======================================================
     CATEGORY DATA

     Backend already returns category totals
     using baseTotal.
  ======================================================= */

  const chartData =
    useMemo(() => {
      const normalized =
        data
          .map(
            (item) => ({
              category:
                item.category ||
                "Other",

              amount:
                Number(
                  item.amount ||
                    0
                ),

              count:
                Number(
                  item.count ||
                    0
                )
            })
          )
          .filter(
            (item) =>
              Number.isFinite(
                item.amount
              ) &&
              item.amount >
                0
          )
          .sort(
            (a, b) =>
              b.amount -
              a.amount
          );

      const total =
        normalized.reduce(
          (
            sum,
            item
          ) =>
            sum +
            item.amount,

          0
        );

      return normalized.map(
        (item) => ({
          ...item,

          percentage:
            total > 0
              ? (item.amount /
                  total) *
                100
              : 0
        })
      );
    }, [data]);

  /* =======================================================
     HISTOGRAM DATA
  ======================================================= */

  const histogramData =
    useMemo(
      () =>
        buildHistogram(
          expenses,
          baseCurrency
        ),

      [
        expenses,
        baseCurrency
      ]
    );

  /* =======================================================
     TOTAL
  ======================================================= */

  const total =
    useMemo(
      () =>
        chartData.reduce(
          (
            sum,
            item
          ) =>
            sum +
            item.amount,

          0
        ),

      [chartData]
    );

  const options = [
    {
      id: "bar",
      label: "Bar",
      icon:
        BarChart3
    },

    {
      id: "pie",
      label: "Pie",
      icon:
        ChartPie
    },

    {
      id: "donut",
      label:
        "Donut",
      icon:
        CircleDot
    },

    {
      id:
        "histogram",

      label:
        "Histogram",

      icon:
        ChartNoAxesColumnIncreasing
    }
  ];

  const hasData =
    chartType ===
    "histogram"
      ? histogramData.length >
        0
      : chartData.length >
        0;

  const normalizedExpenseCount =
    expenses.filter(
      (expense) =>
        getNormalizedAmount(
          expense,
          baseCurrency
        ) > 0
    ).length;

  return (
    <section className="panel analytics-card">
      {/* =========================
          HEADER
      ========================= */}

      <div className="analytics-header">
        <div>
          <span className="eyebrow">
            Analytics
          </span>

          <h2>
            Spending insights
          </h2>

          <p className="section-copy">
            Compare categories and expense
            distribution normalized to{" "}
            {baseCurrency}.
          </p>
        </div>

        <div className="section-icon">
          <BarChart3
            size={22}
          />
        </div>
      </div>

      {/* =========================
          CHART SWITCHER
      ========================= */}

      <div
        className="chart-switcher"
        aria-label="Chart type"
      >
        {options.map(
          ({
            id,
            label,
            icon: Icon
          }) => (
            <button
              key={id}
              type="button"
              className={`chart-switch ${
                chartType === id
                  ? "active"
                  : ""
              }`}
              onClick={() =>
                setChartType(
                  id
                )
              }
            >
              <Icon
                size={17}
              />

              <span>
                {label}
              </span>
            </button>
          )
        )}
      </div>

      {/* =========================
          FX INFORMATION
      ========================= */}

      {convertedCurrencyCount >
        0 && (
        <p className="currency-note currency-note-success">
          {convertedCurrencyCount} foreign-currency{" "}
          {convertedCurrencyCount ===
          1
            ? "expense has"
            : "expenses have"}{" "}
          been converted to{" "}
          {baseCurrency} for analytics.
        </p>
      )}

      {unconvertedCount >
        0 && (
        <p className="currency-note">
          {unconvertedCount} old expense
          {unconvertedCount ===
          1
            ? ""
            : "s"}{" "}
          still need currency normalization.
          Run the FX backfill command.
        </p>
      )}

      {/* =========================
          EMPTY
      ========================= */}

      {!hasData ? (
        <div className="chart-empty">
          {chartType ===
          "histogram" ? (
            <ChartNoAxesColumnIncreasing
              size={30}
            />
          ) : (
            <TrendingUp
              size={30}
            />
          )}

          <strong>
            No chart data yet
          </strong>

          <span>
            Upload a receipt to generate
            analytics in{" "}
            {baseCurrency}.
          </span>
        </div>
      ) : (
        <>
          {/* =========================
              SUMMARY
          ========================= */}

          <div className="chart-summary">
            <div>
              <span>
                {chartType ===
                "histogram"
                  ? "Tracked expenses"
                  : `Tracked spend (${baseCurrency})`}
              </span>

              <strong>
                {chartType ===
                "histogram"
                  ? normalizedExpenseCount
                  : money(
                      total,
                      baseCurrency
                    )}
              </strong>
            </div>

            <span className="chart-badge">
              {chartType ===
              "histogram"
                ? `${histogramData.length} ranges`
                : `${chartData.length} categories`}
            </span>
          </div>

          {/* =========================
              CHART
          ========================= */}

          <div className="real-chart">
            {/* -------------------------
                BAR
            ------------------------- */}

            {chartType ===
              "bar" && (
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={chartData.slice(
                    0,
                    10
                  )}
                  margin={{
                    top: 8,
                    right: 8,
                    left: -8,
                    bottom: 4
                  }}
                >
                  <CartesianGrid
                    vertical={
                      false
                    }
                    stroke="#edf1ed"
                  />

                  <XAxis
                    dataKey="category"
                    tick={{
                      fontSize: 12,
                      fill:
                        "#667067"
                    }}
                    axisLine={{
                      stroke:
                        "#e2e8e3"
                    }}
                    tickLine={
                      false
                    }
                    interval={0}
                  />

                  <YAxis
                    tick={{
                      fontSize: 12,
                      fill:
                        "#667067"
                    }}
                    axisLine={
                      false
                    }
                    tickLine={
                      false
                    }
                    width={54}
                    tickFormatter={(
                      value
                    ) =>
                      value >=
                      1000
                        ? `${(
                            value /
                            1000
                          ).toFixed(
                            value >=
                              10000
                              ? 0
                              : 1
                          )}k`
                        : value
                    }
                  />

                  <Tooltip
                    content={
                      <SpendingTooltip
                        currency={
                          baseCurrency
                        }
                      />
                    }
                    cursor={{
                      fill:
                        "rgba(31,157,85,.06)"
                    }}
                  />

                  <Bar
                    dataKey="amount"
                    radius={[
                      8,
                      8,
                      3,
                      3
                    ]}
                    maxBarSize={
                      48
                    }
                    animationDuration={
                      650
                    }
                  >
                    {chartData
                      .slice(
                        0,
                        10
                      )
                      .map(
                        (
                          item,
                          index
                        ) => (
                          <Cell
                            key={
                              item.category
                            }
                            fill={
                              CHART_PALETTE[
                                index %
                                  CHART_PALETTE.length
                              ]
                            }
                          />
                        )
                      )}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}

            {/* -------------------------
                PIE
            ------------------------- */}

            {chartType ===
              "pie" && (
              <div className="pie-layout">
                <div className="pie-chart-wrap">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <PieChart>
                      <Pie
                        data={
                          chartData
                        }
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        outerRadius="82%"
                        paddingAngle={
                          2
                        }
                        stroke="#fff"
                        strokeWidth={
                          3
                        }
                      >
                        {chartData.map(
                          (
                            item,
                            index
                          ) => (
                            <Cell
                              key={
                                item.category
                              }
                              fill={
                                CHART_PALETTE[
                                  index %
                                    CHART_PALETTE.length
                                ]
                              }
                            />
                          )
                        )}
                      </Pie>

                      <Tooltip
                        content={
                          <PieTooltip
                            currency={
                              baseCurrency
                            }
                          />
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <Legend
                  data={
                    chartData
                  }
                  currency={
                    baseCurrency
                  }
                />
              </div>
            )}

            {/* -------------------------
                DONUT
            ------------------------- */}

            {chartType ===
              "donut" && (
              <div className="pie-layout">
                <div className="pie-chart-wrap donut-container">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <PieChart>
                      <Pie
                        data={
                          chartData
                        }
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius="56%"
                        outerRadius="82%"
                        paddingAngle={
                          3
                        }
                        stroke="#fff"
                        strokeWidth={
                          3
                        }
                      >
                        {chartData.map(
                          (
                            item,
                            index
                          ) => (
                            <Cell
                              key={
                                item.category
                              }
                              fill={
                                CHART_PALETTE[
                                  index %
                                    CHART_PALETTE.length
                                ]
                              }
                            />
                          )
                        )}
                      </Pie>

                      <Tooltip
                        content={
                          <PieTooltip
                            currency={
                              baseCurrency
                            }
                          />
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="donut-center">
                    <span>
                      Total
                    </span>

                    <strong>
                      {money(
                        total,
                        baseCurrency,
                        0
                      )}
                    </strong>
                  </div>
                </div>

                <Legend
                  data={
                    chartData
                  }
                  currency={
                    baseCurrency
                  }
                />
              </div>
            )}

            {/* -------------------------
                HISTOGRAM
            ------------------------- */}

            {chartType ===
              "histogram" && (
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={
                    histogramData
                  }
                  margin={{
                    top: 8,
                    right: 8,
                    left: -12,
                    bottom: 26
                  }}
                >
                  <CartesianGrid
                    vertical={
                      false
                    }
                    stroke="#edf1ed"
                  />

                  <XAxis
                    dataKey="range"
                    tick={{
                      fontSize: 11,
                      fill:
                        "#667067"
                    }}
                    axisLine={{
                      stroke:
                        "#e2e8e3"
                    }}
                    tickLine={
                      false
                    }
                    interval={0}
                    angle={-10}
                    textAnchor="end"
                    height={58}
                  />

                  <YAxis
                    allowDecimals={
                      false
                    }
                    tick={{
                      fontSize: 12,
                      fill:
                        "#667067"
                    }}
                    axisLine={
                      false
                    }
                    tickLine={
                      false
                    }
                    width={42}
                  />

                  <Tooltip
                    content={
                      <HistogramTooltip />
                    }
                  />

                  <Bar
                    dataKey="count"
                    fill="#1f9d55"
                    radius={[
                      8,
                      8,
                      2,
                      2
                    ]}
                    maxBarSize={
                      52
                    }
                    animationDuration={
                      650
                    }
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      )}
    </section>
  );
}