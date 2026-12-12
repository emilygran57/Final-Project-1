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

// split: where each dollar spent at the store goes (sample estimates)
const STORES = [
  { id: "meijer", name: "Meijer", split: { local: 0.45, national: 0.3, international: 0.25 }, priceFactor: 1.0, travel: 1.0 },
  { id: "kroger", name: "Kroger", split: { local: 0.15, national: 0.7, international: 0.15 }, priceFactor: 1.0, travel: 1.0 },
  { id: "whole-foods", name: "Whole Foods", split: { local: 0.2, national: 0.65, international: 0.15 }, priceFactor: 1.2, travel: 1.0 },
  { id: "aldi", name: "Aldi", split: { local: 0.1, national: 0.5, international: 0.4 }, priceFactor: 0.85, travel: 1.0 },
  { id: "farmers-market", name: "Farmers Market", split: { local: 0.9, national: 0.05, international: 0.05 }, priceFactor: 1.1, travel: 0.9 }
];

// Local multiplier: how much of each dollar keeps circulating in the community
// (Civic Economics studies: about 48% for local independents, 14% for chains)
const RECIRCULATION = { local: 0.48, national: 0.14, international: 0 };

const WEEKLY_BUDGET = 100;
const BUDGET_KEY = "he-weekly-budget";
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

// Where a dollar spent on this product at this store goes. Products that are
// easier to source locally (localFit above 1) shift more of it to local businesses.
function spendSplit(product, store) {
  const local = Math.min(1, store.split.local * product.localFit);
  const others = store.split.national + store.split.international;
  const rest = 1 - local;
  return {
    local: local,
    national: others ? rest * store.split.national / others : 0,
    international: others ? rest * store.split.international / others : 0
  };
}

// Share of each dollar that stays in the local economy
function staysLocalRate(split) {
  return split.local * RECIRCULATION.local + split.national * RECIRCULATION.national +
    split.international * RECIRCULATION.international;
}

function environmentScore(co2PerKg) {
  const range = Math.log(HE_SCORE.co2Worst / HE_SCORE.co2Best);
  return clamp(100 * (1 - Math.log(co2PerKg / HE_SCORE.co2Best) / range), 0, 100);
}

// Scores for one product bought at one store
function scoreProduct(product, store) {
  const co2PerKg = product.co2PerKg * store.travel;
  const price = product.price * store.priceFactor;
  const split = spendSplit(product, store);
  const localShare = staysLocalRate(split);
  // Local points compare against the best case: every dollar spent at local businesses
  const localPoints = Math.min(100, localShare / RECIRCULATION.local * 100);
  const environment = environmentScore(co2PerKg);
  const health = HE_SCORE.nutriPoints[product.nutriGrade];
  const w = HE_SCORE.weights;
  const ecosystem = w.environment * environment + w.health * health + w.local * localPoints;

  return {
    emissions: product.weightKg * co2PerKg,
    price: price,
    localDollars: price * localShare,
    localShare: localShare,
    localPoints: Math.round(localPoints),
    split: split,
    environment: Math.round(environment),
    health: health,
    ecosystem: Math.round(ecosystem)
  };
}

// "good" / "okay" / "bad" ratings used for the colored tags
function rateEmissions(kg) { return kg < 1 ? "good" : kg < 5 ? "okay" : "bad"; }
function rateLocal(share) { const points = share / RECIRCULATION.local; return points >= 0.6 ? "good" : points >= 0.35 ? "okay" : "bad"; }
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

// ---------- Weekly budget ----------
function getBudget() {
  try {
    const saved = Number(localStorage.getItem(BUDGET_KEY));
    if (saved > 0) return saved;
  } catch (e) { /* storage unavailable: use the default */ }
  return WEEKLY_BUDGET;
}

function setBudget(amount) {
  try { localStorage.setItem(BUDGET_KEY, String(amount)); } catch (e) { /* ignore */ }
}

// What each planner goal rewards, for one product at one store
const PLAN_GOALS = {
  balanced: { label: "Balanced", value: function (s) { return s.ecosystem; } },
  health: { label: "Healthiest", value: function (s) { return s.health; } },
  local: { label: "Most local", value: function (s) { return s.localPoints; } },
  // Lowest cost buys a smaller basket of cheaper items and keeps the rest as savings
  savings: { label: "Lowest cost", maxEach: 2, value: function (s) { return Math.max(0, 100 - s.price * 10); } }
};

// The food groups a week's basket should cover, in the order they are filled
const PLAN_GROUPS = ["Produce", "Dairy", "Pantry", "Meat"];
const PLAN_MAX_EACH = 3;

// Build a sample weekly basket that fits the budget. Each step adds the item
// with the best value for money for the chosen goal, covering every food group
// first and favoring variety over buying more of the same thing.
function planBasket(budget, storeId, goalId) {
  const store = findStore(storeId);
  const goal = PLAN_GOALS[goalId] || PLAN_GOALS.balanced;
  const options = PRODUCTS.map(function (product) {
    const score = scoreProduct(product, store);
    return { product: product, score: score, qty: 0 };
  });
  const maxEach = goal.maxEach || PLAN_MAX_EACH;
  let left = budget;

  function worth(option) {
    // Goal value per dollar, softened so cheap items don't crowd out everything
    return goal.value(option.score) / Math.sqrt(option.score.price) / (1 + option.qty);
  }

  function pick(candidates) {
    const affordable = candidates.filter(function (o) { return o.qty < maxEach && o.score.price <= left; });
    if (!affordable.length) return null;
    return affordable.sort(function (a, b) { return worth(b) - worth(a); })[0];
  }

  PLAN_GROUPS.forEach(function (group) {
    const choice = pick(options.filter(function (o) { return o.product.category === group; }));
    if (choice) { choice.qty += 1; left -= choice.score.price; }
  });

  // Then top up with items that are at least "medium" for the goal; skip snacks.
  // Money that would only go on low-scoring items is left over as savings.
  const worthAdding = options.filter(function (o) {
    return o.product.category !== "Snacks" && goal.value(o.score) >= 50;
  });
  let choice;
  while ((choice = pick(worthAdding))) {
    choice.qty += 1;
    left -= choice.score.price;
  }

  const items = options.filter(function (o) { return o.qty > 0; })
    .map(function (o) { return { product: o.product, score: o.score, qty: o.qty, cost: o.qty * o.score.price }; })
    .sort(function (a, b) { return PLAN_GROUPS.indexOf(a.product.category) - PLAN_GROUPS.indexOf(b.product.category) || b.cost - a.cost; });
  const spent = budget - left;
  const ecosystem = spent ? Math.round(items.reduce(function (t, i) { return t + i.score.ecosystem * i.cost; }, 0) / spent) : 0;
  const groups = PLAN_GROUPS.filter(function (g) { return items.some(function (i) { return i.product.category === g; }); });

  return { store: store, items: items, spent: spent, left: left, ecosystem: ecosystem, groups: groups,
    count: items.reduce(function (t, i) { return t + i.qty; }, 0) };
}

// Cost of the same basket at another store
function basketCostAt(items, storeId) {
  const store = findStore(storeId);
  return items.reduce(function (t, i) { return t + i.qty * i.product.price * store.priceFactor; }, 0);
}

// Cheaper swaps for items on the shopping list: same food group, lower price, score at least as good
function budgetSwaps(summary) {
  const seen = {};
  return summary.rows.map(function (row) {
    if (seen[row.product.id]) return null;
    seen[row.product.id] = true;
    const better = PRODUCTS.filter(function (p) { return p.category === row.product.category && p.id !== row.product.id; })
      .map(function (p) { return { product: p, score: scoreProduct(p, row.store) }; })
      .filter(function (x) { return x.score.price < row.score.price && x.score.ecosystem >= row.score.ecosystem; })
      .sort(function (a, b) { return a.score.price - b.score.price; })[0];
    return better ? { from: row, to: better, saves: row.score.price - better.score.price } : null;
  }).filter(Boolean);
}

// ---------- Local dollar ----------
// Where money spent goes, for either a shopping list or an amount at one store
function localDollarBreakdown(rows) {
  const total = { spent: 0, local: 0, national: 0, international: 0, stays: 0 };
  rows.forEach(function (row) {
    total.spent += row.price;
    total.local += row.price * row.split.local;
    total.national += row.price * row.split.national;
    total.international += row.price * row.split.international;
    total.stays += row.price * staysLocalRate(row.split);
  });
  return total;
}

function localDollarForList(summary) {
  return localDollarBreakdown(summary.rows.map(function (row) {
    return { price: row.score.price, split: row.score.split };
  }));
}

function localDollarForAmount(amount, storeId) {
  return localDollarBreakdown([{ price: amount, split: findStore(storeId).split }]);
}

// Emissions on a list, grouped by food category, largest first
function emissionsByCategory(summary) {
  const byCategory = {};
  summary.rows.forEach(function (row) {
    byCategory[row.product.category] = (byCategory[row.product.category] || 0) + row.score.emissions;
  });
  return Object.keys(byCategory).map(function (c) { return { category: c, kg: byCategory[c] }; })
    .sort(function (a, b) { return b.kg - a.kg; });
}

function money(value) {
  return "$" + value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
