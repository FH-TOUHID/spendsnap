import { useMemo } from "react";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import {
  Activity
} from "lucide-react";

import {
  money
} from "../lib/format.js";

function normalizedAmount(expense) {
  /*
    Prefer converted base currency value.
  */

  const baseTotal =
    Number(expense?.baseTotal);

  if (
    Number.isFinite(baseTotal) &&
    baseTotal > 0
  ) {
    return baseTotal;
  }

  /*
    Fallback for old database records.
  */

  const total =
    Number(expense?.total || 0);

  if (
    Number.isFinite(total) &&
    total > 0
  ) {
    return total;
  }

  return 0;
}

function buildDailySeries(
  expenses,
  days = 14
) {
  const today =
    new Date();

  today.setHours(
    0,
    0,
    0,
    0
  );

  const buckets =
    new Map();

  /*
    Create last 14 day buckets
  */

  for (
    let i = days - 1;
    i >= 0;
    i -= 1
  ) {
    const date =
      new Date(today);

    date.setDate(
      date.getDate() - i
    );

    const key =
      [
        date.getFullYear(),
        String(
          date.getMonth() + 1
        ).padStart(2, "0"),
        String(
          date.getDate()
        ).padStart(2, "0")
      ].join("-");

    buckets.set(
      key,
      {
        key,

        label:
          date.toLocaleDateString(
            undefined,
            {
              day: "2-digit",
              month: "short"
            }
          ),

        total: 0,

        count: 0
      }
    );
  }

  /*
    Put expenses into buckets
  */

  for (
    const expense of expenses
  ) {
    const dateValue =
      expense.createdAt ||
      expense.date;

    if (!dateValue) {
      continue;
    }

    const addedDate =
      new Date(dateValue);

    if (
      Number.isNaN(
        addedDate.getTime()
      )
    ) {
      continue;
    }

    const key =
      [
        addedDate.getFullYear(),
        String(
          addedDate.getMonth() + 1
        ).padStart(2, "0"),
        String(
          addedDate.getDate()
        ).padStart(2, "0")
      ].join("-");

    if (
      !buckets.has(key)
    ) {
      continue;
    }

    const amount =
      normalizedAmount(
        expense
      );

    buckets.get(
      key
    ).total += amount;

    buckets.get(
      key
    ).count += 1;
  }

  return Array.from(
    buckets.values()
  );
}

function TrendTooltip({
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
    payload[0]?.payload;

  return (
    <div className="chart-tooltip">
      <strong>
        {label}
      </strong>

      <span>
        {money(
          payload[0].value,
          currency
        )}
      </span>

      {point?.count > 0 && (
        <small>
          {point.count} expense
          {point.count === 1
            ? ""
            : "s"}
        </small>
      )}
    </div>
  );
}

export default function TrendChart({
  expenses = [],
  baseCurrency = "BDT"
}) {
  const series =
    useMemo(
      () =>
        buildDailySeries(
          expenses,
          14
        ),
      [expenses]
    );

  const hasSpend =
    series.some(
      (point) =>
        point.total > 0
    );

  return (
    <section className="panel trend-panel">
      <div className="section-heading compact">
        <div>
          <span className="eyebrow">
            Trend
          </span>

          <h2>
            Added spend · last 14 days
          </h2>

          <p className="section-copy">
            Spending activity from receipts
            added during the last 14 days.
          </p>
        </div>

        <div className="section-icon">
          <Activity size={21} />
        </div>
      </div>

      {!hasSpend ? (
        <div className="trend-empty">
          <Activity size={26} />

          <strong>
            No spending activity yet
          </strong>

          <span>
            Upload a receipt and your
            spending trend will appear here.
          </span>
        </div>
      ) : (
        <div className="trend-chart-wrap">
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <AreaChart
              data={series}
              margin={{
                top: 10,
                right: 10,
                left: -14,
                bottom: 0
              }}
            >
              <defs>
                <linearGradient
                  id="trendFill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#1f9d55"
                    stopOpacity={0.35}
                  />

                  <stop
                    offset="100%"
                    stopColor="#1f9d55"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                vertical={false}
                stroke="#edf1ed"
              />

              <XAxis
                dataKey="label"
                tick={{
                  fontSize: 11,
                  fill: "#667067"
                }}
                axisLine={{
                  stroke: "#e2e8e3"
                }}
                tickLine={false}
                interval={1}
              />

              <YAxis
                tick={{
                  fontSize: 12,
                  fill: "#667067"
                }}
                axisLine={false}
                tickLine={false}
                width={50}
                tickFormatter={(
                  value
                ) =>
                  value >= 1000
                    ? `${(
                        value / 1000
                      ).toFixed(1)}k`
                    : value
                }
              />

              <Tooltip
                content={
                  <TrendTooltip
                    currency={
                      baseCurrency
                    }
                  />
                }
              />

              <Area
                type="monotone"
                dataKey="total"
                stroke="#1f9d55"
                strokeWidth={3}
                fill="url(#trendFill)"
                dot={{
                  r: 3
                }}
                activeDot={{
                  r: 5
                }}
                animationDuration={700}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}