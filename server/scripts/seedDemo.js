import "dotenv/config";
import mongoose from "mongoose";
import Expense from "../models/Expense.js";

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

const demoExpenses = [
  { merchant: "Shwapno", category: "Groceries", total: 1840, currency: "BDT", date: daysAgo(0), items: [{ name: "Groceries", quantity: 1, amount: 1840, unitPrice: 1840 }] },
  { merchant: "Star Tech", category: "Shopping", total: 5200, currency: "BDT", date: daysAgo(1), items: [{ name: "Electronics", quantity: 1, amount: 5200, unitPrice: 5200 }] },
  { merchant: "Khana's", category: "Food & Dining", total: 640, currency: "BDT", date: daysAgo(1), items: [{ name: "Meal", quantity: 1, amount: 640, unitPrice: 640 }] },
  { merchant: "Pathao", category: "Transport", total: 180, currency: "BDT", date: daysAgo(2), items: [{ name: "Ride", quantity: 1, amount: 180, unitPrice: 180 }] },
  { merchant: "Aarong", category: "Shopping", total: 2350, currency: "BDT", date: daysAgo(4), items: [{ name: "Clothing", quantity: 1, amount: 2350, unitPrice: 2350 }] },
  { merchant: "Foodpanda", category: "Food & Dining", total: 590, currency: "BDT", date: daysAgo(5), items: [{ name: "Food order", quantity: 1, amount: 590, unitPrice: 590 }] },
  { merchant: "Daraz", category: "Shopping", total: 1120, currency: "BDT", date: daysAgo(7), items: [{ name: "Online purchase", quantity: 1, amount: 1120, unitPrice: 1120 }] },
  { merchant: "Meena Bazar", category: "Groceries", total: 2760, currency: "BDT", date: daysAgo(9), items: [{ name: "Groceries", quantity: 1, amount: 2760, unitPrice: 2760 }] }
];

if (!process.env.MONGO_URI) {
  throw new Error("MONGO_URI is missing in server/.env");
}

await mongoose.connect(process.env.MONGO_URI);

const existing = await Expense.countDocuments();

if (existing > 0) {
  console.log(`ℹ️ Demo seed skipped: collection already has ${existing} expense(s).`);
} else {
  await Expense.insertMany(demoExpenses);
  console.log(`✅ Inserted ${demoExpenses.length} demo expenses.`);
}

await mongoose.disconnect();
