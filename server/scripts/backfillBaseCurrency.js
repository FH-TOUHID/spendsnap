import "dotenv/config";

import mongoose from "mongoose";

import Expense from "../models/Expense.js";

import {
  convertToBaseCurrency
} from "../services/currencyConverter.js";

const baseCurrency =
  String(
    process.env
      .BASE_CURRENCY ||
      "BDT"
  ).toUpperCase();

async function run() {
  if (
    !process.env.MONGO_URI
  ) {
    throw new Error(
      "MONGO_URI is missing from server/.env"
    );
  }

  await mongoose.connect(
    process.env.MONGO_URI
  );

  const expenses =
    await Expense.find({
      $or: [
        {
          baseTotal: {
            $exists: false
          }
        },

        {
          baseTotal: null
        }
      ]
    });

  console.log(
    `Found ${expenses.length} expense(s) to normalize to ${baseCurrency}.`
  );

  let updated = 0;
  let failed = 0;

  for (
    const expense of
    expenses
  ) {
    try {
      const fx =
        await convertToBaseCurrency(
          expense.total,
          expense.currency ||
            "BDT",
          baseCurrency
        );

      expense.baseCurrency =
        fx.baseCurrency;

      expense.baseTotal =
        fx.baseTotal;

      expense.fxRate =
        fx.fxRate;

      expense.fxDate =
        fx.fxDate;

      expense.fxSource =
        fx.fxSource;

      await expense.save();

      updated += 1;

      console.log(
        `✅ ${
          expense.merchant
        }: ${
          expense.total
        } ${
          expense.currency
        } → ${
          expense.baseTotal
        } ${
          expense.baseCurrency
        }`
      );
    } catch (error) {
      failed += 1;

      console.error(
        `❌ ${
          expense.merchant
        }: ${
          error.message
        }`
      );
    }
  }

  console.log(
    `Done. Updated: ${updated}. Failed: ${failed}.`
  );

  await mongoose.disconnect();
}

run().catch(
  async (error) => {
    console.error(
      error
    );

    await mongoose
      .disconnect()
      .catch(() => {});

    process.exit(1);
  }
);