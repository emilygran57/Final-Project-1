# Healthy Ecosystems (HE) Score: initial algorithm (v1)

The HE Score rates how a food purchase affects the three parts of a healthy
ecosystem: the **environment**, **community health** and the **local economy**.
Every score is 0–100, and higher is better. The code lives in
`healthy-ecosystems/data.js` (`HE_SCORE` and `scoreProduct`).

## Formula

```
HE Score = 45% × Environment + 35% × Health + 20% × Local economy
```

The weights are in one place (`HE_SCORE.weights`) so the team can tune them.

### 1. Environment (45%)

Based on greenhouse-gas emissions per kilogram of food (kg CO2e/kg), on a log
scale so that both small and large differences matter:

```
Environment = 100 × (1 − ln(co2PerKg / 0.3) / ln(60 / 0.3)), clamped to 0–100
```

| Emissions per kg | Example | Environment |
|---|---|---|
| 0.3 or less | best case | 100 |
| 0.4 | apples | 95 |
| 1.6 | wheat bread | 68 |
| 4.7 | eggs | 48 |
| 9.9 | chicken | 34 |
| 60 or more | beef (99.5) | 0 |

Using emissions **per kg** rather than per package means a big pack is not
punished for being big. The site still shows emissions per purchase
(weight × kg CO2e/kg) on the cards, because that is easier to relate to.

Store effect: buying from a farmers market lowers emissions by 10% for
shorter transport (`store.travel = 0.9`).

### 2. Health (35%)

Based on the product's **Nutri-Score** letter, a widely used front-of-pack
nutrition grade:

| Nutri-Score | A | B | C | D | E |
|---|---|---|---|---|---|
| Health points | 90 | 75 | 55 | 35 | 15 |

### 3. Local economy (20%)

The share of the price that stays in the local economy, from 0% to 100%:

```
Local share = store local share × product local fit (capped at 100%)
Local points = Local share × 100
Local dollars = price × Local share
```

- Store local share: Meijer 30% (a Michigan company), Whole Foods 20%,
  Kroger 15%, Aldi 10%, Farmers Market 80%.
- Product local fit: produce 1.2, dairy and eggs 1.1, bread 1.0, meat 0.9,
  snacks 0.6, bananas 0.4 (imported).

## Ratings

| Score | Rating | Color |
|---|---|---|
| 75–100 | great | green |
| 50–74 | medium | yellow |
| 0–49 | low | red |

## Shopping list and profile

- **List HE Score and Health Score:** the average of the items, weighted by
  what you spend on each, so a $13 steak counts more than a $1.49 banana.
- **Points (leaderboard):** 5 points for every 10 HE Score points of each item
  on your list.

## Results with the current sample data (at Meijer)

| Product | Environment | Health | Local | HE Score |
|---|---|---|---|---|
| Apples | 95 | 90 (A) | 36 | **81** great |
| Spinach | 90 | 90 (A) | 36 | **79** great |
| Bananas | 79 | 90 (A) | 12 | **70** medium |
| Greek Yogurt | 60 | 90 (A) | 33 | **65** medium |
| Wheat Bread | 68 | 75 (B) | 30 | **63** medium |
| Eggs | 48 | 90 (A) | 33 | **60** medium |
| Milk | 55 | 75 (B) | 33 | **58** medium |
| Rotisserie Chicken | 34 | 75 (B) | 27 | **47** low |
| Potato Chips | 60 | 35 (D) | 18 | **43** low |
| Doritos | 60 | 15 (E) | 18 | **36** low |
| Steak | 0 | 55 (C) | 27 | **25** low |

The same apples bought at a farmers market score **94**.

## Data sources and what is still sample data

- **Emissions:** typical values from Our World in Data (Poore & Nemecek, 2018).
  Real products should use per-product data where available.
- **Nutri-Score:** sample grades. Real grades can come from Open Food Facts by
  barcode, which also fits the Scan feature.
- **Local shares and prices:** placeholders. These need real data from
  stores, or survey or partner data.

## Open questions for the team

1. Are the weights (45 / 35 / 20) right, or should health or local count more?
2. Should the local score reward local *sourcing* (where the food is grown),
   local *ownership* (where the money goes), or both?
3. Should packaging, water use or animal welfare be added later?
4. Which data sources can we actually get for Michigan stores?
