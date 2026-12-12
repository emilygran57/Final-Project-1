// Healthy Ecosystems - sample product data, the HE Score and the saved shopping list.
// The product numbers are rough sample values for this demo, not measured data:
// co2PerKg uses typical kg CO2e per kg of food (Our World in Data averages),
// nutriGrade is the product's Nutri-Score letter (A best to E worst),
// localFit says how readily the product is sourced locally (1 = typical).
// The scoring method is documented in docs/he-score.md.

const PRODUCTS = [
  { id: "apples", name: "Apples", category: "Produce", image: "assets/apples.png", price: 4.99, weightKg: 1.4, co2PerKg: 0.4, nutriGrade: "A", localFit: 1.2 },
  { id: "banana", name: "Bananas", category: "Produce", image: "assets/banana.png", price: 1.49, weightKg: 1.0, co2PerKg: 0.9, nutriGrade: "A", localFit: 0.4 },
  { id: "spinach", name: "Spinach", category: "Produce", emoji: "🥬", price: 3.49, weightKg: 0.3, co2PerKg: 0.5, nutriGrade: "A", localFit: 1.2 },
  { id: "wheat-bread", name: "Wheat Bread", category: "Pantry", image: "assets/wheat-bread.png", price: 3.29, weightKg: 0.6, co2PerKg: 1.6, nutriGrade: "B", localFit: 1.0 },
  { id: "greek-yogurt", name: "Greek Yogurt", category: "Dairy", image: "assets/greek-yogurt.png", price: 5.49, weightKg: 0.9, co2PerKg: 2.5, nutriGrade: "A", localFit: 1.1 },
  { id: "milk", name: "Milk", category: "Dairy", emoji: "🥛", price: 3.99, weightKg: 3.8, co2PerKg: 3.2, nutriGrade: "B", localFit: 1.1 },
  { id: "eggs", name: "Eggs", category: "Dairy", image: "assets/fried-egg.png", price: 3.79, weightKg: 0.7, co2PerKg: 4.7, nutriGrade: "A", localFit: 1.1 },
  { id: "steak", name: "Steak", category: "Meat", image: "assets/steak.png", price: 12.99, weightKg: 0.45, co2PerKg: 99.5, nutriGrade: "C", localFit: 0.9 },
  { id: "rotisserie-chicken", name: "Rotisserie Chicken", category: "Meat", image: "assets/rotisserie-chicken.png", price: 7.99, weightKg: 1.2, co2PerKg: 9.9, nutriGrade: "B", localFit: 0.9 },
  { id: "potato-chips", name: "Potato Chips", category: "Snacks", image: "assets/chips.png", price: 4.29, weightKg: 0.28, co2PerKg: 2.5, nutriGrade: "D", localFit: 0.6 },
  { id: "doritos", name: "Doritos", category: "Snacks", emoji: "🌽", price: 4.99, weightKg: 0.28, co2PerKg: 2.5, nutriGrade: "E", localFit: 0.6 }
];

const STORES = [
  { id: "meijer", name: "Meijer", localShare: 0.3, priceFactor: 1.0, travel: 1.0 },
  { id: "kroger", name: "Kroger", localShare: 0.15, priceFactor: 1.0, travel: 1.0 },
  { id: "whole-foods", name: "Whole Foods", localShare: 0.2, priceFactor: 1.2, travel: 1.0 },
  { id: "aldi", name: "Aldi", localShare: 0.1, priceFactor: 0.85, travel: 1.0 },
  { id: "farmers-market", name: "Farmers Market", localShare: 0.8, priceFactor: 1.1, travel: 0.9 }
];

const WEEKLY_BUDGET = 100;
const LIST_KEY = "he-shopping-list";

const SAMPLE_LIST = [
  { id: "apples", store: "meijer" },
  { id: "eggs", store: "meijer" },
  { id: "steak", store: "kroger" },
  { id: "banana", store: "meijer" },
  { id: "rotisserie-chicken", store: "meijer" },
  { id: "potato-chips", store: "meijer" }
];

// Sample players for the Profile leaderboard (made-up people for the demo)
const LEADERBOARD = [
  { name: "Maya R.", points: 310, ecosystem: 82 },
  { name: "Jordan T.", points: 240, ecosystem: 78 },
  { name: "Priya S.", points: 150, ecosystem: 71 },
  { name: "Leo M.", points: 140, ecosystem: 66 },
  { name: "Sam K.", points: 110, ecosystem: 63 },
  { name: "Ava L.", points: 85, ecosystem: 58 },
  { name: "Noah B.", points: 70, ecosystem: 52 }
];

// Points: 5 for every 10 ecosystem-score points of each item on your list
function listPoints(summary) {
  return summary.rows.reduce(function (total, row) { return total + Math.round(row.score.ecosystem / 10) * 5; }, 0);
}

function findProduct(id) {
  return PRODUCTS.find(function (p) { return p.id === id; });
}

function findStore(id) {
  return STORES.find(function (s) { return s.id === id; }) || STORES[0];
}

// ---------- HE Score v1 ----------
// Ecosystems Score = 45% Environment + 35% Health + 20% Local economy, each 0-100.
const HE_SCORE = {
  weights: { environment: 0.45, health: 0.35, local: 0.2 },
  // Environment: log scale of kg CO2e per kg of food, from 0.3 (scores 100) to 60 (scores 0)
  co2Best: 0.3,
  co2Worst: 60,
  // Health: Nutri-Score letter to points
  nutriPoints: { A: 90, B: 75, C: 55, D: 35, E: 15 }
};

function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }

function environmentScore(co2PerKg) {
  const range = Math.log(HE_SCORE.co2Worst / HE_SCORE.co2Best);
  return clamp(100 * (1 - Math.log(co2PerKg / HE_SCORE.co2Best) / range), 0, 100);
}

// Scores for one product bought at one store
function scoreProduct(product, store) {
  const co2PerKg = product.co2PerKg * store.travel;
  const price = product.price * store.priceFactor;
  const localShare = Math.min(1, store.localShare * product.localFit);
  const environment = environmentScore(co2PerKg);
  const health = HE_SCORE.nutriPoints[product.nutriGrade];
  const w = HE_SCORE.weights;
  const ecosystem = w.environment * environment + w.health * health + w.local * localShare * 100;

  return {
    emissions: product.weightKg * co2PerKg,
    price: price,
    localDollars: price * localShare,
    localShare: localShare,
    environment: Math.round(environment),
    health: health,
    ecosystem: Math.round(ecosystem)
  };
}

// "good" / "okay" / "bad" ratings used for the colored tags
function rateEmissions(kg) { return kg < 1 ? "good" : kg < 5 ? "okay" : "bad"; }
function rateLocal(share) { return share >= 0.5 ? "good" : share >= 0.25 ? "okay" : "bad"; }
function rateScore(score) { return score >= 75 ? "good" : score >= 50 ? "okay" : "bad"; }

const RATING_WORDS = {
  emissions: { good: "low", okay: "medium", bad: "high" },
  local: { good: "high", okay: "medium", bad: "low" },
  score: { good: "great", okay: "medium", bad: "low" }
};

// ---------- Shopping list (saved in this browser) ----------
function loadList() {
  try {
    const saved = JSON.parse(localStorage.getItem(LIST_KEY));
    if (Array.isArray(saved)) return saved.filter(function (item) { return findProduct(item.id); });
  } catch (e) { /* storage unavailable: fall back to the sample list */ }
  return SAMPLE_LIST.map(function (item, i) { return { id: item.id, store: item.store, added: i }; });
}

function saveList(list) {
  try { localStorage.setItem(LIST_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
}

function addToList(productId, storeId) {
  const list = loadList();
  list.push({ id: productId, store: storeId, added: Date.now() });
  saveList(list);
  return list;
}

function removeFromList(index) {
  const list = loadList();
  list.splice(index, 1);
  saveList(list);
  return list;
}

function resetList() {
  try { localStorage.removeItem(LIST_KEY); } catch (e) { /* ignore */ }
  return loadList();
}

// Totals for a whole list
function summarizeList(list) {
  const rows = list.map(function (item, index) {
    const product = findProduct(item.id);
    const store = findStore(item.store);
    return { index: index, item: item, product: product, store: store, score: scoreProduct(product, store) };
  });

  const sum = function (key) {
    return rows.reduce(function (total, row) { return total + row.score[key]; }, 0);
  };
  const spent = sum("price");
  // List scores are averages weighted by what you spend on each item
  const weighted = function (key) {
    if (!spent) return 0;
    return Math.round(rows.reduce(function (total, row) { return total + row.score[key] * row.score.price; }, 0) / spent);
  };

  return {
    rows: rows,
    emissions: sum("emissions"),
    localDollars: sum("localDollars"),
    localShare: spent ? sum("localDollars") / spent : 0,
    health: weighted("health"),
    ecosystem: weighted("ecosystem"),
    spent: spent
  };
}

function money(value) {
  return "$" + value.toFixed(2);
}
