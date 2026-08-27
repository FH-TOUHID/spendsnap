import mongoose from "mongoose";

const CATEGORY_VALUES = [
  "Food & Dining",
  "Groceries",
  "Transport",
  "Shopping",
  "Bills & Utilities",
  "Health",
  "Entertainment",
  "Education",
  "Travel",
  "Other"
];

const itemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    quantity: {
      type: Number,
      default: 1,
      min: 0
    },

    unitPrice: {
      type: Number,
      default: 0,
      min: 0
    },

    amount: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    _id: false
  }
);

const expenseSchema = new mongoose.Schema(
  {
    merchant: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160
    },

    /*
      Actual transaction date printed
      on the receipt.
    */
    date: {
      type: Date,
      required: true,
      default: Date.now
    },

    items: {
      type: [itemSchema],
      default: []
    },

    subtotal: {
      type: Number,
      default: 0,
      min: 0
    },

    tax: {
      type: Number,
      default: 0,
      min: 0
    },

    /*
      Original receipt amount.

      Example:
      $25 receipt
      total = 25
      currency = USD
    */
    total: {
      type: Number,
      required: true,
      min: 0.01
    },

    /*
      Original receipt currency.
    */
    currency: {
      type: String,
      default: "BDT",
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3
    },

    /*
      Currency used by dashboard analytics.

      Example:
      baseCurrency = BDT
    */
    baseCurrency: {
      type: String,
      default: "BDT",
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3
    },

    /*
      Converted dashboard amount.

      Example:
      total = 25 USD
      baseTotal = 3050 BDT
    */
    baseTotal: {
      type: Number,
      min: 0,
      default: null
    },

    /*
      Exchange rate used:
      baseTotal = total * fxRate
    */
    fxRate: {
      type: Number,
      min: 0,
      default: null
    },

    /*
      FX rate date.
      Example: "2026-08-27"
    */
    fxDate: {
      type: String,
      default: ""
    },

    fxSource: {
      type: String,
      default: ""
    },

    category: {
      type: String,
      enum: CATEGORY_VALUES,
      default: "Other"
    },

    /*
      SHA-256 exact image hash.
      Prevents uploading exactly the
      same receipt image twice.
    */
    receiptHash: {
      type: String,
      trim: true
    },

    ocrConfidence: {
      type: Number,
      min: 0,
      max: 100,
      default: null
    },

    notes: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000
    }
  },
  {
    timestamps: true
  }
);

/* ========================================
   INDEXES
======================================== */

expenseSchema.index({
  createdAt: -1
});

expenseSchema.index({
  date: -1
});

expenseSchema.index({
  category: 1,
  createdAt: -1
});

expenseSchema.index({
  currency: 1,
  createdAt: -1
});

/*
  Duplicate receipt protection.

  sparse means documents without a
  receiptHash are still allowed.
*/
expenseSchema.index(
  {
    receiptHash: 1
  },
  {
    unique: true,
    sparse: true
  }
);

export {
  CATEGORY_VALUES
};

export default mongoose.model(
  "Expense",
  expenseSchema
);