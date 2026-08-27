import crypto from "crypto";
import express from "express";
import multer from "multer";

import Expense, {
  CATEGORY_VALUES
} from "../models/Expense.js";

import {
  categorizeExpense
} from "../services/categorizer.js";

import {
  convertToBaseCurrency
} from "../services/currencyConverter.js";

import {
  extractTextFromReceipt
} from "../services/receiptOCR.js";

import {
  parseReceipt
} from "../services/receiptParser.js";

const router =
  express.Router();

/* =========================================
   MULTER
========================================= */

const upload = multer({
  storage:
    multer.memoryStorage(),

  limits: {
    fileSize:
      8 *
      1024 *
      1024,

    files: 1,

    fields: 5
  },

  fileFilter: (
    req,
    file,
    callback
  ) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (
      !allowedTypes.includes(
        file.mimetype
      )
    ) {
      const error =
        new Error(
          "Only JPG, PNG and WEBP receipt images are allowed"
        );

      error.statusCode =
        400;

      return callback(
        error
      );
    }

    callback(null, true);
  }
});

/* =========================================
   HELPERS
========================================= */

function createReceiptHash(
  buffer
) {
  return crypto
    .createHash("sha256")
    .update(buffer)
    .digest("hex");
}

function safeText(
  value,
  fallback = ""
) {
  if (value == null) {
    return fallback;
  }

  return String(value)
    .trim();
}

function getBaseCurrency() {
  return safeText(
    process.env
      .BASE_CURRENCY,
    "BDT"
  ).toUpperCase();
}

async function normalizeExpenseAmount(
  total,
  currency
) {
  try {
    return await convertToBaseCurrency(
      total,
      currency,
      getBaseCurrency()
    );
  } catch (error) {
    const wrapped =
      new Error(
        `Could not convert ${currency} to ${getBaseCurrency()}: ${error.message}`
      );

    wrapped.statusCode =
      502;

    throw wrapped;
  }
}

/* =========================================
   ANALYZE RECEIPT
========================================= */

router.post(
  "/analyze",

  upload.single(
    "receipt"
  ),

  async (
    req,
    res,
    next
  ) => {
    try {
      if (!req.file) {
        return res
          .status(400)
          .json({
            message:
              "Receipt image is required"
          });
      }

      /* -----------------------------
         DUPLICATE CHECK
      ----------------------------- */

      const receiptHash =
        createReceiptHash(
          req.file.buffer
        );

      const existingExpense =
        await Expense
          .findOne({
            receiptHash
          })
          .lean();

      if (
        existingExpense
      ) {
        return res
          .status(409)
          .json({
            message:
              "This exact receipt image has already been added.",

            duplicate: true,

            expense:
              existingExpense
          });
      }

      console.log(
        `📄 OCR: ${
          req.file
            .originalname
        } (${Math.round(
          req.file.size /
            1024
        )} KB)`
      );

      /* -----------------------------
         OCR
      ----------------------------- */

      const {
        text: rawText,
        confidence:
          ocrConfidence
      } =
        await extractTextFromReceipt(
          req.file
        );

      if (
        !rawText?.trim()
      ) {
        return res
          .status(422)
          .json({
            message:
              "Could not read text from this receipt. Try a clearer, well-lit image."
          });
      }

      /* -----------------------------
         PARSE
      ----------------------------- */

      const parsed =
        parseReceipt(
          rawText
        );

      const total =
        Number(
          parsed.total ||
            0
        );

      if (
        !Number.isFinite(
          total
        ) ||
        total <= 0
      ) {
        return res
          .status(422)
          .json({
            message:
              "Receipt text was detected, but the total amount could not be identified."
          });
      }

      const currency =
        safeText(
          parsed.currency,
          "BDT"
        ).toUpperCase();

      /* -----------------------------
         FX CONVERSION
      ----------------------------- */

      const fx =
        await normalizeExpenseAmount(
          total,
          currency
        );

      /* -----------------------------
         CATEGORY
      ----------------------------- */

      const category =
        categorizeExpense(
          `${
            parsed.merchant ||
            ""
          }\n${rawText}`
        );

      /* -----------------------------
         SAVE
      ----------------------------- */

      const expense =
        await Expense.create({
          merchant:
            safeText(
              parsed.merchant,
              "Unknown Merchant"
            ),

          date:
            parsed.date ||
            new Date(),

          items:
            Array.isArray(
              parsed.items
            )
              ? parsed.items
              : [],

          subtotal:
            Number(
              parsed.subtotal ||
                0
            ),

          tax:
            Number(
              parsed.tax ||
                0
            ),

          /*
            ORIGINAL receipt value
          */

          total,

          currency,

          /*
            NORMALIZED dashboard value
          */

          baseCurrency:
            fx.baseCurrency,

          baseTotal:
            fx.baseTotal,

          fxRate:
            fx.fxRate,

          fxDate:
            fx.fxDate,

          fxSource:
            fx.fxSource,

          category,

          receiptHash,

          ocrConfidence:
            Number.isFinite(
              Number(
                ocrConfidence
              )
            )
              ? Math.max(
                  0,
                  Math.min(
                    100,
                    Number(
                      ocrConfidence
                    )
                  )
                )
              : undefined,

          notes: ""
        });

      console.log(
        `✅ Saved: ${
          expense.merchant
        } | ${
          expense.total
        } ${
          expense.currency
        } → ${
          expense.baseTotal
        } ${
          expense.baseCurrency
        } | ${
          expense.category
        }`
      );

      return res
        .status(201)
        .json(expense);
    } catch (error) {
      next(error);
    }
  }
);

/* =========================================
   GET ALL EXPENSES
========================================= */

router.get(
  "/",

  async (
    req,
    res,
    next
  ) => {
    try {
      const expenses =
        await Expense.find()
          .sort({
            createdAt: -1,
            date: -1
          })
          .lean();

      return res.json(
        expenses
      );
    } catch (error) {
      next(error);
    }
  }
);

/* =========================================
   ANALYTICS
========================================= */

router.get("/analytics", async (req, res, next) => {
  try {
    const baseCurrency =
      process.env.BASE_CURRENCY || "BDT";

    const now = new Date();

    const startOfMonth = new Date(
      now.getFullYear(),
      now.getMonth(),
      1
    );

    const startOfNextMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      1
    );

    const [
      totalResult,
      monthlyResult,
      categoryBreakdown,
      receiptCount
    ] = await Promise.all([
      // =====================================
      // TOTAL SPEND
      // baseTotal থাকলে সেটা, না থাকলে total
      // =====================================

      Expense.aggregate([
        {
          $group: {
            _id: null,

            total: {
              $sum: {
                $ifNull: [
                  "$baseTotal",
                  "$total"
                ]
              }
            }
          }
        }
      ]),

      // =====================================
      // THIS MONTH
      // based on createdAt
      // =====================================

      Expense.aggregate([
        {
          $match: {
            createdAt: {
              $gte: startOfMonth,
              $lt: startOfNextMonth
            }
          }
        },

        {
          $group: {
            _id: null,

            total: {
              $sum: {
                $ifNull: [
                  "$baseTotal",
                  "$total"
                ]
              }
            }
          }
        }
      ]),

      // =====================================
      // CATEGORY BREAKDOWN
      // =====================================

      Expense.aggregate([
        {
          $group: {
            _id: {
              $ifNull: [
                "$category",
                "Other"
              ]
            },

            amount: {
              $sum: {
                $ifNull: [
                  "$baseTotal",
                  "$total"
                ]
              }
            },

            count: {
              $sum: 1
            }
          }
        },

        {
          $sort: {
            amount: -1
          }
        },

        {
          $project: {
            _id: 0,

            category: "$_id",

            amount: 1,

            count: 1
          }
        }
      ]),

      Expense.countDocuments()
    ]);

    const totalSpend =
      Number(
        totalResult[0]?.total || 0
      );

    const thisMonthSpend =
      Number(
        monthlyResult[0]?.total || 0
      );

    const topCategory =
      categoryBreakdown[0]?.category ||
      "—";

    const unconvertedCount =
      await Expense.countDocuments({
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

    const convertedCurrencyCount =
      await Expense.countDocuments({
        baseTotal: {
          $type: "number"
        },
        currency: {
          $ne: baseCurrency
        }
      });

    return res.json({
      totalSpend,
      thisMonthSpend,
      receiptCount,
      topCategory,
      categoryBreakdown,

      baseCurrency,

      convertedCurrencyCount,
      unconvertedCount
    });
  } catch (error) {
    next(error);
  }
});

/* =========================================
   UPDATE EXPENSE
========================================= */

router.patch(
  "/:id",

  async (
    req,
    res,
    next
  ) => {
    try {
      const expense =
        await Expense.findById(
          req.params.id
        );

      if (!expense) {
        return res
          .status(404)
          .json({
            message:
              "Expense not found"
          });
      }

      if (
        req.body
          .merchant !==
        undefined
      ) {
        const merchant =
          safeText(
            req.body
              .merchant
          );

        if (!merchant) {
          return res
            .status(400)
            .json({
              message:
                "Merchant is required"
            });
        }

        expense.merchant =
          merchant;
      }

      if (
        req.body.date !==
        undefined
      ) {
        const date =
          new Date(
            req.body.date
          );

        if (
          Number.isNaN(
            date.getTime()
          )
        ) {
          return res
            .status(400)
            .json({
              message:
                "Invalid receipt date"
            });
        }

        expense.date =
          date;
      }

      let amountChanged =
        false;

      if (
        req.body.total !==
        undefined
      ) {
        const total =
          Number(
            req.body.total
          );

        if (
          !Number.isFinite(
            total
          ) ||
          total <= 0
        ) {
          return res
            .status(400)
            .json({
              message:
                "Total must be a positive number"
            });
        }

        expense.total =
          total;

        amountChanged =
          true;
      }

      if (
        req.body.currency !==
        undefined
      ) {
        const currency =
          safeText(
            req.body.currency
          ).toUpperCase();

        if (
          !/^[A-Z]{3}$/.test(
            currency
          )
        ) {
          return res
            .status(400)
            .json({
              message:
                "Currency must be a 3-letter ISO code"
            });
        }

        expense.currency =
          currency;

        amountChanged =
          true;
      }

      if (
        req.body.category !==
        undefined
      ) {
        if (
          !CATEGORY_VALUES.includes(
            req.body
              .category
          )
        ) {
          return res
            .status(400)
            .json({
              message:
                "Invalid category"
            });
        }

        expense.category =
          req.body.category;
      }

      if (
        req.body.notes !==
        undefined
      ) {
        expense.notes =
          safeText(
            req.body.notes
          ).slice(
            0,
            1000
          );
      }

      /*
        Recalculate BDT if user
        edits total or currency.
      */

      if (
        amountChanged ||
        !Number.isFinite(
          Number(
            expense.baseTotal
          )
        )
      ) {
        const fx =
          await normalizeExpenseAmount(
            expense.total,
            expense.currency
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
      }

      await expense.save();

      return res.json(
        expense
      );
    } catch (error) {
      next(error);
    }
  }
);

/* =========================================
   DELETE
========================================= */

router.delete(
  "/:id",

  async (
    req,
    res,
    next
  ) => {
    try {
      const expense =
        await Expense.findByIdAndDelete(
          req.params.id
        );

      if (!expense) {
        return res
          .status(404)
          .json({
            message:
              "Expense not found"
          });
      }

      return res.json({
        message:
          "Expense deleted successfully",

        deletedId:
          expense._id
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;