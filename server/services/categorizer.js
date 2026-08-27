const categoryRules = {
  "Food & Dining": {
    strong: [
      "restaurant",
      "cafe",
      "coffee",
      "latte",
      "macchiato",
      "espresso",
      "cappuccino",
      "pizza",
      "burger",
      "biryani",
      "schnitzel",
      "schweinschnitzel",
      "chasspatzli",
      "chässpätzli",
      "dining",
      "food court",
      "waiter",
      "served by",
      "table",
      "tisch"
    ],
    medium: [
      "bar",
      "bakery",
      "meal",
      "chicken",
      "beef",
      "mutton",
      "fish",
      "tea",
      "juice",
      "food"
    ]
  },

  Groceries: {
    strong: [
      "grocery",
      "groceries",
      "supermarket",
      "super market",
      "supershop",
      "super shop",
      "shwapno",
      "agora",
      "meena bazar",
      "meena bazaar",
      "unimart",
      "prince bazar",
      "daily shopping"
    ],
    medium: [
      "rice",
      "milk",
      "bread",
      "egg",
      "eggs",
      "vegetable",
      "vegetables",
      "fruit",
      "fruits",
      "oil",
      "flour",
      "sugar",
      "salt",
      "onion",
      "potato",
      "detergent",
      "soap"
    ]
  },

  Transport: {
    strong: [
      "uber",
      "pathao",
      "ride fare",
      "bus ticket",
      "train ticket",
      "metro rail",
      "parking",
      "toll"
    ],
    medium: ["fuel", "petrol", "diesel", "cng", "transport"]
  },

  Shopping: {
    strong: [
      "fashion",
      "clothing",
      "electronics",
      "shopping mall",
      "department store",
      "aarong",
      "daraz",
      "star tech"
    ],
    medium: [
      "shirt",
      "tshirt",
      "t-shirt",
      "shoe",
      "shoes",
      "mobile",
      "computer",
      "laptop",
      "accessory"
    ]
  },

  "Bills & Utilities": {
    strong: [
      "electricity bill",
      "gas bill",
      "water bill",
      "internet bill",
      "mobile bill",
      "broadband",
      "utility bill",
      "desco",
      "dpdc",
      "wasa"
    ],
    medium: ["electricity", "internet", "wifi", "utility"]
  },

  Health: {
    strong: [
      "pharmacy",
      "hospital",
      "diagnostic",
      "clinic",
      "medical center",
      "medicine",
      "lazz pharma"
    ],
    medium: [
      "doctor",
      "health",
      "tablet",
      "capsule",
      "prescription"
    ]
  },

  Entertainment: {
    strong: [
      "cinema",
      "movie ticket",
      "theatre",
      "concert",
      "netflix",
      "spotify"
    ],
    medium: ["gaming", "game", "entertainment"]
  },

  Education: {
    strong: [
      "university",
      "college",
      "school fee",
      "tuition fee",
      "course fee",
      "academy"
    ],
    medium: ["book", "education", "stationery", "course"]
  },

  Travel: {
    strong: [
      "airline",
      "airways",
      "flight",
      "boarding pass",
      "room charge",
      "room no",
      "room number",
      "check in",
      "check-in",
      "check out",
      "check-out",
      "hotel booking",
      "hotel reservation",
      "resort booking"
    ],
    medium: ["resort", "travel", "tour", "booking"],
    weak: ["hotel", "berghotel"]
  }
};

function normalizeText(text = "") {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s&./-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsKeyword(text, keyword) {
  const normalizedKeyword = normalizeText(keyword);

  if (!normalizedKeyword) return false;

  const escaped = normalizedKeyword.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

  const regex = new RegExp(
    `(^|\\s)${escaped}(?=\\s|$|[.,:/-])`,
    "i"
  );

  return regex.test(text);
}

function scoreKeywords(normalizedText, keywords = [], weight) {
  let score = 0;
  const matched = [];

  for (const keyword of keywords) {
    if (containsKeyword(normalizedText, keyword)) {
      score += weight;
      matched.push(keyword);
    }
  }

  return {
    score,
    matched
  };
}

export function getCategoryScores(text = "") {
  const normalizedText = normalizeText(text);

  if (!normalizedText) return [];

  return Object.entries(categoryRules)
    .map(([category, rules]) => {
      const strong = scoreKeywords(normalizedText, rules.strong, 5);
      const medium = scoreKeywords(normalizedText, rules.medium, 2);
      const weak = scoreKeywords(normalizedText, rules.weak, 1);

      return {
        category,
        score: strong.score + medium.score + weak.score,
        strongMatches: strong.matched,
        mediumMatches: medium.matched,
        weakMatches: weak.matched
      };
    })
    .sort((a, b) => b.score - a.score);
}

export function categorizeExpense(text = "") {
  const results = getCategoryScores(text);

  if (!results.length || results[0].score <= 0) {
    return "Other";
  }

  const food = results.find(
    (item) => item.category === "Food & Dining"
  );
  const travel = results.find((item) => item.category === "Travel");

  /*
    A hotel can issue a restaurant receipt. Clear dining evidence should
    beat the weak word "hotel" unless there is strong room/booking evidence.
  */
  if (
    food?.strongMatches?.length > 0 &&
    !travel?.strongMatches?.length
  ) {
    return "Food & Dining";
  }

  /*
    Known grocery/supermarket evidence is intentionally strong so a receipt
    containing food product names is not mistaken for restaurant dining.
  */
  const groceries = results.find(
    (item) => item.category === "Groceries"
  );

  if (
    groceries?.strongMatches?.length > 0 &&
    groceries.score >= (food?.score || 0)
  ) {
    return "Groceries";
  }

  return results[0].category;
}
