const FX_API =
  "https://api.frankfurter.dev/v2/rate";

const CACHE_TTL_MS =
  60 * 60 * 1000;

const RATE_CACHE =
  new Map();

function normalizeCurrency(
  value,
  fallback = "BDT"
) {
  const code = String(
    value || fallback
  )
    .trim()
    .toUpperCase();

  if (!/^[A-Z]{3}$/.test(code)) {
    throw new Error(
      `Unsupported currency code: ${
        code || "unknown"
      }`
    );
  }

  return code;
}

function roundMoney(value) {
  return (
    Math.round(
      (Number(value) +
        Number.EPSILON) *
        100
    ) / 100
  );
}

async function fetchRate(
  from,
  to
) {
  const cacheKey =
    `${from}:${to}`;

  const cached =
    RATE_CACHE.get(
      cacheKey
    );

  if (
    cached &&
    cached.expiresAt >
      Date.now()
  ) {
    return cached;
  }

  const controller =
    new AbortController();

  const timeout =
    setTimeout(
      () =>
        controller.abort(),
      6000
    );

  try {
    const response =
      await fetch(
        `${FX_API}/${encodeURIComponent(
          from
        )}/${encodeURIComponent(
          to
        )}`,
        {
          headers: {
            Accept:
              "application/json"
          },

          signal:
            controller.signal
        }
      );

    const payload =
      await response
        .json()
        .catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        payload?.message ||
          `FX service returned ${response.status}`
      );
    }

    const rate =
      Number(
        payload?.rate
      );

    if (
      !Number.isFinite(rate) ||
      rate <= 0
    ) {
      throw new Error(
        "FX service returned an invalid exchange rate"
      );
    }

    const result = {
      rate,

      date:
        payload?.date ||
        new Date()
          .toISOString()
          .slice(0, 10),

      source:
        "frankfurter",

      expiresAt:
        Date.now() +
        CACHE_TTL_MS
    };

    RATE_CACHE.set(
      cacheKey,
      result
    );

    return result;
  } catch (error) {
    if (
      error?.name ===
      "AbortError"
    ) {
      throw new Error(
        "Currency conversion service timed out"
      );
    }

    throw error;
  } finally {
    clearTimeout(
      timeout
    );
  }
}

export async function convertToBaseCurrency(
  amount,
  fromCurrency,
  baseCurrency =
    process.env
      .BASE_CURRENCY ||
    "BDT"
) {
  const numericAmount =
    Number(amount);

  if (
    !Number.isFinite(
      numericAmount
    ) ||
    numericAmount < 0
  ) {
    throw new Error(
      "Cannot convert an invalid amount"
    );
  }

  const from =
    normalizeCurrency(
      fromCurrency
    );

  const to =
    normalizeCurrency(
      baseCurrency
    );

  /*
    Already BDT
  */

  if (from === to) {
    return {
      baseCurrency: to,

      baseTotal:
        roundMoney(
          numericAmount
        ),

      fxRate: 1,

      fxDate:
        new Date()
          .toISOString()
          .slice(0, 10),

      fxSource:
        "identity"
    };
  }

  const {
    rate,
    date,
    source
  } = await fetchRate(
    from,
    to
  );

  return {
    baseCurrency: to,

    baseTotal:
      roundMoney(
        numericAmount *
          rate
      ),

    fxRate:
      rate,

    fxDate:
      date,

    fxSource:
      source
  };
}