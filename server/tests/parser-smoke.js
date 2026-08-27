import assert from "node:assert/strict";
import { categorizeExpense } from "../services/categorizer.js";
import { parseReceipt } from "../services/receiptParser.js";

const grocery = `Shwapno Super Shop
Rice 1,250.00
Milk 120.00
Grand Total BDT 1,370.00
27/08/2026`;

const hotelRestaurant = `Berghotel Grosse Scheidegg
Bar Tisch 7
Latte Macchiato 5.50
Schweinschnitzel 29.50
TOTAL CHF 54.50`;

const parsedGrocery = parseReceipt(grocery);
const parsedHotelRestaurant = parseReceipt(hotelRestaurant);

assert.equal(categorizeExpense(grocery), "Groceries");
assert.equal(categorizeExpense(hotelRestaurant), "Food & Dining");
assert.equal(parsedGrocery.total, 1370);
assert.equal(parsedGrocery.currency, "BDT");
assert.equal(parsedHotelRestaurant.total, 54.5);
assert.equal(parsedHotelRestaurant.currency, "CHF");
assert.equal(parsedHotelRestaurant.items.length, 2);

console.log("✅ Parser/categorizer smoke tests passed");
