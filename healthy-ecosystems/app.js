// Healthy Ecosystems - page behavior. Each page sets <body data-page="...">.

function $(selector, root) { return (root || document).querySelector(selector); }
function $all(selector, root) { return Array.from((root || document).querySelectorAll(selector)); }

function param(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function productImage(product, className) {
  if (product.image) {
    return '<img class="' + className + '" src="' + product.image + '" alt="' + escapeHTML(product.name) + '">';
  }
  return '<span class="' + className + ' emoji-photo" role="img" aria-label="' + escapeHTML(product.name) + '">' + product.emoji + "</span>";
}

function fillSelect(select, items, selectedId) {
  select.innerHTML = items.map(function (item) {
    return '<option value="' + item.id + '"' + (item.id === selectedId ? " selected" : "") + ">" + escapeHTML(item.name) + "</option>";
  }).join("");
}

function setTag(el, rating, word) {
  el.className = el.className.replace(/\b(good|okay|bad)\b/g, "").trim() + " " + rating;
  el.textContent = word;
}

// Semicircle gauge drawn as SVG so it can show any score.
// The arc fills to the score and turns green, yellow or red; the number counts up or down.
const GAUGE_COLORS = { good: "#9ad339", okay: "#f1d84b", bad: "#ff7d6c" };

function renderGauge(el, score) {
  if (!el.querySelector("svg")) {
    el.innerHTML = '<svg viewBox="0 0 140 92" width="140" height="92" aria-hidden="true">' +
      '<path d="M12 70 A58 58 0 0 1 128 70" pathLength="100" fill="none" stroke="#d9d9d9" stroke-width="14" stroke-linecap="round"/>' +
      '<path class="fill" d="M12 70 A58 58 0 0 1 128 70" pathLength="100" fill="none" stroke-width="14" stroke-linecap="round" stroke-dasharray="0 100"/>' +
      '<text x="12" y="90" text-anchor="middle">0</text><text x="128" y="90" text-anchor="middle">100</text>' +
      "</svg><span>0</span>";
    el.querySelector(".fill").getBoundingClientRect(); // let the first fill animate from 0
  }
  const fill = el.querySelector(".fill");
  fill.setAttribute("stroke-dasharray", score + " 100");
  fill.setAttribute("stroke", GAUGE_COLORS[rateScore(score)]);
  el.setAttribute("aria-label", "Health score " + score + " out of 100");

  const number = el.querySelector("span");
  const from = Number(number.textContent) || 0;
  const start = performance.now();
  cancelAnimationFrame(el.countFrame);
  (function step(now) {
    const t = Math.min(1, (now - start) / 800);
    number.textContent = Math.round(from + (score - from) * (1 - Math.pow(1 - t, 3)));
    if (t < 1) el.countFrame = requestAnimationFrame(step);
  })(start);
}

let toastTimer;
function toast(message) {
  let el = $(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2200);
}

// Rows for the Top Items / Recent Purchases cards
function itemRows(rows) {
  if (!rows.length) return '<li class="empty">Your list is empty. <a href="search.html">Find products</a></li>';
  return rows.map(function (row) {
    return '<li><a href="product.html?id=' + row.product.id + "&store=" + row.store.id + '">' +
      productImage(row.product, "food") +
      "<span>" + escapeHTML(row.product.name) + "</span>" +
      '<span class="pill ' + rateScore(row.score.ecosystem) + '">' + row.score.ecosystem + "</span>" +
      '<img class="arrow" src="assets/arrow-forward.svg" alt=""></a></li>';
  }).join("");
}

function topAndRecent(summary) {
  const top = summary.rows.slice().sort(function (a, b) { return b.score.ecosystem - a.score.ecosystem; }).slice(0, 3);
  const recent = summary.rows.slice().sort(function (a, b) { return b.item.added - a.item.added; }).slice(0, 3);
  return { top: top, recent: recent };
}

// Product cards used on Home, Search and the product page
function productCard(product, storeId) {
  const score = scoreProduct(product, findStore(storeId));
  return '<div class="product-card">' +
    '<a href="product.html?id=' + product.id + '">' + productImage(product, "photo") + "</a>" +
    "<h3>" + escapeHTML(product.name) + "</h3>" +
    '<p class="category">' + product.category + ': <span class="score ' + rateScore(score.ecosystem) + '">' + score.ecosystem + "</span></p>" +
    '<div class="card-actions">' +
    '<a class="explore-link" href="product.html?id=' + product.id + '">Explore Impact <img src="assets/arrow-right.svg" alt=""></a>' +
    '<button class="add-button" type="button" data-add="' + product.id + '">+ Add</button>' +
    "</div></div>";
}

function wireAddButtons(root, storeId) {
  $all("[data-add]", root).forEach(function (button) {
    button.addEventListener("click", function () {
      const product = findProduct(button.dataset.add);
      const store = typeof storeId === "function" ? storeId() : storeId;
      addToList(product.id, store);
      toast(product.name + " added to your list");
    });
  });
}

// Fill the four impact cards (Home calculator and product page)
function renderImpactCards(product, store) {
  const s = scoreProduct(product, store);
  const emissionsRating = rateEmissions(s.emissions);
  const localRating = rateLocal(s.localShare);
  const healthRating = rateScore(s.health);

  $("#emissions-value").textContent = s.emissions.toFixed(2) + " kg";
  setTag($("#emissions-tag"), emissionsRating, RATING_WORDS.emissions[emissionsRating]);
  $("#local-value").textContent = money(s.localDollars);
  setTag($("#local-tag"), localRating, RATING_WORDS.local[localRating]);
  renderGauge($("#health-gauge"), s.health);
  setTag($("#health-tag"), healthRating, RATING_WORDS.score[healthRating]);
  $("#eco-value").innerHTML = s.ecosystem + "/<small>100</small>";
  setTag($("#eco-tag"), rateScore(s.ecosystem), RATING_WORDS.score[rateScore(s.ecosystem)]);
  return s;
}

// Home hero: cycle through the slogans after "app."
function rotateSlogans() {
  const slogans = $all(".slogans .mission");
  let current = 0;
  setInterval(function () {
    const leaving = slogans[current];
    current = (current + 1) % slogans.length;
    leaving.classList.add("leaving");
    leaving.classList.remove("active");
    slogans[current].classList.add("active");
    setTimeout(function () { leaving.classList.remove("leaving"); }, 500);
  }, 3000);
}

// Home: reveal the "How Healthy Ecosystems Works" steps one after another on scroll
function revealSteps() {
  const section = $(".steps-line");
  if (!section || !("IntersectionObserver" in window)) return;
  section.classList.add("reveal-ready");
  const observer = new IntersectionObserver(function (entries) {
    if (entries[0].isIntersecting) {
      section.classList.add("revealed");
      observer.disconnect();
    }
  }, { threshold: 0.35 });
  observer.observe(section);
}

// Profile: rank you against the sample players by points
// Leaderboard players with you ranked in by points (ties go to the other player)
function rankedPlayers(points, ecosystem) {
  const you = { name: "John Doe", points: points, ecosystem: ecosystem, you: true };
  return LEADERBOARD.concat([you]).sort(function (a, b) {
    return b.points - a.points || (a.you ? 1 : b.you ? -1 : 0);
  });
}

function leaderboardRows(players, offset) {
  return players.map(function (player, i) {
    const rank = i + 1 + (offset || 0);
    const initials = player.name.split(" ").map(function (part) { return part[0]; }).join("");
    return '<li class="' + (player.you ? "you" : "") + (rank <= 3 ? " top" + rank : "") + '">' +
      '<span class="rank">' + rank + "</span>" +
      (player.you
        ? '<img class="player-photo" src="assets/profile-photo.png" alt="">'
        : '<span class="player-photo">' + escapeHTML(initials) + "</span>") +
      '<span class="player-name">' + escapeHTML(player.name) + (player.you ? " <small>(you)</small>" : "") + "</span>" +
      '<span class="pill ' + rateScore(player.ecosystem) + '" title="Ecosystems Score">' + player.ecosystem + "</span>" +
      '<span class="player-points">' + player.points + " pts</span>" +
      "</li>";
  }).join("");
}

// Profile: rank you against the sample players by points
function renderLeaderboard(points, ecosystem) {
  const players = rankedPlayers(points, ecosystem);
  const rank = players.findIndex(function (p) { return p.you; }) + 1;
  const ahead = players[rank - 2];

  $("#pf-rank").textContent = "Leaderboard #" + rank;
  $("#pf-next").textContent = ahead
    ? (ahead.points - points + 1) + (ahead.points - points + 1 === 1 ? " point" : " points") + " to pass " + ahead.name
    : "You're in first place!";
  $("#pf-leaderboard").innerHTML = leaderboardRows(players);
}

// Home calculator: show a photo of the chosen product, fading it in on each change
function showImpactPhoto(product) {
  const frame = $("#impact-photo");
  if (frame.dataset.product === product.id) return;
  frame.dataset.product = product.id;
  frame.innerHTML = productImage(product, "impact-image");
  frame.classList.remove("fade-in");
  void frame.offsetWidth;
  frame.classList.add("fade-in");
}

// ---------- Pages ----------
const pages = {
  home: function () {
    rotateSlogans();
    revealSteps();
    const productSelect = $("#product");
    const storeSelect = $("#store");
    fillSelect(productSelect, PRODUCTS, "potato-chips");
    fillSelect(storeSelect, STORES, "meijer");

    function calculate() {
      const product = findProduct(productSelect.value);
      renderImpactCards(product, findStore(storeSelect.value));
      showImpactPhoto(product);
      $("#details-link").href = "product.html?id=" + product.id + "&store=" + storeSelect.value;
    }

    $("#calculate").addEventListener("click", function () {
      calculate();
      $(".stat-cards").classList.remove("flash");
      void $(".stat-cards").offsetWidth;
      $(".stat-cards").classList.add("flash");
    });
    productSelect.addEventListener("change", calculate);
    storeSelect.addEventListener("change", calculate);
    calculate();

    const featured = ["apples", "wheat-bread", "greek-yogurt"].map(findProduct);
    $("#featured").innerHTML = featured.map(function (p) { return productCard(p, "meijer"); }).join("");
    wireAddButtons($("#featured"), "meijer");
  },

  demo: function () {
    const summary = summarizeList(loadList());
    const lists = topAndRecent(summary);
    const budget = getBudget();
    const left = budget - summary.spent;

    $("#eco-big").innerHTML = summary.ecosystem + "/<small>100</small>";
    $("#eco-bar").style.width = summary.ecosystem + "%";

    $("#d-emissions").textContent = summary.emissions.toFixed(1) + " kg";
    const er = rateEmissions(summary.emissions / Math.max(1, summary.rows.length));
    $("#d-emissions-note").className = "note " + er;
    $("#d-emissions-note span").textContent = RATING_WORDS.emissions[er] + " impact per item";

    $("#d-local").textContent = money(summary.localDollars);
    $("#d-local-note span").textContent = Math.round(summary.localShare * 100) + "% stays local";

    renderGauge($("#d-health"), summary.health);
    const hr = rateScore(summary.health);
    setTag($("#d-health-level"), hr, RATING_WORDS.score[hr]);

    $("#d-budget").innerHTML = "$" + Math.round(summary.spent) + "/<small>" + budget + "</small>";
    $("#d-budget-note").textContent = left >= 0 ? money(left) + " left to spend" : money(-left) + " over budget";
    $("#d-budget-bar").style.width = Math.min(100, (summary.spent / budget) * 100) + "%";
    $("#d-budget-bar").classList.toggle("over", left < 0);

    $("#top-items").innerHTML = itemRows(lists.top);
    $("#recent-items").innerHTML = itemRows(lists.recent);
    wireSearchBox();
  },

  search: function () {
    const box = $("#search");
    const results = $("#results");
    const count = $("#result-count");

    function render() {
      const q = box.value.trim().toLowerCase();
      const matches = PRODUCTS.filter(function (p) {
        return !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) ||
          (q.endsWith("s") && p.name.toLowerCase().includes(q.slice(0, -1)));
      });
      count.textContent = matches.length ? matches.length + " product" + (matches.length === 1 ? "" : "s") : "";
      results.innerHTML = matches.length
        ? matches.map(function (p) { return productCard(p, "meijer"); }).join("")
        : '<p class="no-results">No products match “' + escapeHTML(box.value) + '”. Try one of the suggestions above.</p>';
      wireAddButtons(results, "meijer");
    }

    box.value = param("q") || "";
    box.addEventListener("input", render);
    $all(".chips button").forEach(function (chip) {
      chip.addEventListener("click", function () { box.value = chip.textContent; render(); });
    });
    render();
  },

  product: function () {
    const product = findProduct(param("id")) || PRODUCTS[0];
    const storeSelect = $("#store");
    fillSelect(storeSelect, STORES, findStore(param("store")).id);
    document.title = product.name + " | Healthy Ecosystems";

    $("#p-image").innerHTML = productImage(product, "hero-photo");
    $("#p-name").textContent = product.name;
    $("#p-category").textContent = product.category;
    $("#compare-link").href = "compare.html?a=" + product.id;

    function render() {
      const store = findStore(storeSelect.value);
      const s = renderImpactCards(product, store);
      $("#p-price").textContent = money(s.price) + " at " + store.name;

      // Swaps: other products in the same category, or anything, that score higher
      const better = PRODUCTS.filter(function (p) { return p.id !== product.id; })
        .map(function (p) { return { p: p, s: scoreProduct(p, store) }; })
        .filter(function (x) { return x.s.ecosystem > s.ecosystem; })
        .sort(function (a, b) {
          return (b.p.category === product.category) - (a.p.category === product.category) || b.s.ecosystem - a.s.ecosystem;
        })
        .slice(0, 3);
      $("#swaps").innerHTML = better.length
        ? better.map(function (x) { return productCard(x.p, store.id); }).join("")
        : '<p class="no-results">This is already one of the best choices at ' + store.name + ".</p>";
      wireAddButtons($("#swaps"), store.id);
    }

    storeSelect.addEventListener("change", render);
    $("#add").addEventListener("click", function () {
      addToList(product.id, storeSelect.value);
      toast(product.name + " added to your list");
    });
    render();
  },

  compare: function () {
    const a = $("#compare-a");
    const b = $("#compare-b");
    const storeSelect = $("#store");
    fillSelect(a, PRODUCTS, findProduct(param("a")) ? param("a") : "potato-chips");
    fillSelect(b, PRODUCTS, findProduct(param("b")) ? param("b") : "apples");
    fillSelect(storeSelect, STORES, "meijer");

    const rows = [
      { label: "Ecosystems Score", key: "ecosystem", better: "high", show: function (s) { return s.ecosystem + "/100"; } },
      { label: "Emissions", key: "emissions", better: "low", show: function (s) { return s.emissions.toFixed(2) + " kg"; } },
      { label: "Health Score", key: "health", better: "high", show: function (s) { return s.health + "/100"; } },
      { label: "Local Dollars", key: "localDollars", better: "high", show: function (s) { return money(s.localDollars); } },
      { label: "Price", key: "price", better: "low", show: function (s) { return money(s.price); } }
    ];

    function side(product, s, other) {
      return '<div class="compare-side">' + productImage(product, "photo") +
        "<h3>" + escapeHTML(product.name) + "</h3>" +
        rows.map(function (r) {
          const wins = r.better === "high" ? s[r.key] > other[r.key] : s[r.key] < other[r.key];
          return '<div class="compare-row' + (wins ? " wins" : "") + '"><span>' + r.label + "</span><strong>" + r.show(s) + "</strong></div>";
        }).join("") +
        '<button class="button" type="button" data-add="' + product.id + '">Add to list</button></div>';
    }

    function render() {
      const store = findStore(storeSelect.value);
      const pa = findProduct(a.value);
      const pb = findProduct(b.value);
      const sa = scoreProduct(pa, store);
      const sb = scoreProduct(pb, store);
      $("#comparison").innerHTML = side(pa, sa, sb) + side(pb, sb, sa);
      const winner = sa.ecosystem === sb.ecosystem ? null : sa.ecosystem > sb.ecosystem ? pa : pb;
      $("#verdict").textContent = winner
        ? winner.name + " is the better choice for the ecosystem at " + store.name + "."
        : "These two score the same at " + store.name + ".";
      wireAddButtons($("#comparison"), store.id);
    }

    [a, b, storeSelect].forEach(function (el) { el.addEventListener("change", render); });
    render();
  },

  list: function () {
    function render() {
      const summary = summarizeList(loadList());
      $("#list-rows").innerHTML = summary.rows.length
        ? summary.rows.map(function (row) {
          return "<tr>" +
            '<td><a class="list-product" href="product.html?id=' + row.product.id + "&store=" + row.store.id + '">' + productImage(row.product, "food") + escapeHTML(row.product.name) + "</a></td>" +
            "<td>" + row.store.name + "</td>" +
            "<td>" + money(row.score.price) + "</td>" +
            "<td>" + row.score.emissions.toFixed(2) + " kg</td>" +
            '<td><span class="pill ' + rateScore(row.score.ecosystem) + '">' + row.score.ecosystem + "</span></td>" +
            '<td><button class="remove" type="button" data-remove="' + row.index + '" aria-label="Remove ' + escapeHTML(row.product.name) + '">✕</button></td>' +
            "</tr>";
        }).join("")
        : '<tr><td colspan="6" class="empty">Your list is empty. <a href="search.html">Find products to add</a>.</td></tr>';

      $("#list-total").textContent = money(summary.spent);
      $("#list-emissions").textContent = summary.emissions.toFixed(1) + " kg";
      $("#list-score").textContent = summary.ecosystem + "/100";

      $all("[data-remove]").forEach(function (button) {
        button.addEventListener("click", function () {
          removeFromList(Number(button.dataset.remove));
          render();
        });
      });
    }

    $("#clear-list").addEventListener("click", function () { saveList([]); render(); });
    $("#reset-list").addEventListener("click", function () { resetList(); render(); });
    render();
  },

  profile: function () {
    const summary = summarizeList(loadList());
    const lists = topAndRecent(summary);
    const points = listPoints(summary);

    $("#pf-eco").textContent = summary.ecosystem;
    $("#pf-points").textContent = points;
    $("#pf-health").textContent = summary.health;
    $("#pf-top").innerHTML = itemRows(lists.top);
    $("#pf-recent").innerHTML = itemRows(lists.recent);
    renderLeaderboard(points, summary.ecosystem);
  },

  budget: function () {
    const budgetInput = $("#budget");
    const storeSelect = $("#store");
    let goal = "balanced";
    let plan;

    budgetInput.value = getBudget();
    fillSelect(storeSelect, STORES, "meijer");
    $("#goals").innerHTML = Object.keys(PLAN_GOALS).map(function (id) {
      return '<button type="button" data-goal="' + id + '" aria-pressed="' + (id === goal) + '">' + PLAN_GOALS[id].label + "</button>";
    }).join("");

    function render() {
      const budget = Math.max(0, Number(budgetInput.value) || 0);
      if (budget >= 10) setBudget(budget);
      plan = planBasket(budget, storeSelect.value, goal);

      $("#pl-spent").textContent = money(plan.spent);
      $("#pl-left").textContent = money(plan.left);
      $("#pl-day").textContent = money(plan.spent / 7);
      $("#pl-score").innerHTML = plan.items.length
        ? '<span class="pill ' + rateScore(plan.ecosystem) + '">' + plan.ecosystem + "</span>" : "–";
      $("#pl-bar").style.width = budget ? Math.min(100, (plan.spent / budget) * 100) + "%" : "0";
      $("#pl-groups").textContent = plan.items.length
        ? plan.count + " items covering " + plan.groups.join(", ").toLowerCase() +
          (plan.groups.length < PLAN_GROUPS.length ? " (not enough budget for every food group)" : "")
        : "Enter a weekly budget of at least $" + Math.ceil(Math.min.apply(null, PRODUCTS.map(function (p) { return p.price; }))) + " to build a plan.";

      $("#pl-items").innerHTML = plan.items.map(function (i) {
        return "<tr>" +
          '<td><a class="list-product" href="product.html?id=' + i.product.id + "&store=" + plan.store.id + '">' + productImage(i.product, "food") + escapeHTML(i.product.name) + "</a></td>" +
          "<td>" + i.qty + "</td><td>" + money(i.score.price) + "</td><td>" + money(i.cost) + "</td>" +
          '<td><span class="pill ' + rateScore(i.score.ecosystem) + '">' + i.score.ecosystem + "</span></td></tr>";
      }).join("") || '<tr><td colspan="5" class="empty">Nothing fits this budget yet.</td></tr>';

      const costs = STORES.map(function (st) { return { store: st, cost: basketCostAt(plan.items, st.id) }; })
        .sort(function (a, b) { return a.cost - b.cost; });
      const here = basketCostAt(plan.items, plan.store.id);
      $("#pl-stores").innerHTML = plan.items.length ? costs.map(function (c, i) {
        const diff = c.cost - here;
        return '<li class="' + (c.store.id === plan.store.id ? "current" : "") + '">' +
          '<span class="store-name">' + (i === 0 ? '<span class="pill good">Cheapest</span> ' : "") + c.store.name + "</span>" +
          '<span class="store-cost">' + money(c.cost) + "</span>" +
          '<span class="store-diff">' + (c.store.id === plan.store.id ? "your pick" : (Math.abs(diff) < 0.005 ? "same price" : diff < 0 ? "save " + money(-diff) : money(diff) + " more")) + "</span></li>";
      }).join("") : "";

      const tips = [];
      if (plan.items.length && costs[0].store.id !== plan.store.id) {
        tips.push("Shopping at <strong>" + costs[0].store.name + "</strong> would save " + money(here - costs[0].cost) + " on this same basket.");
      }
      if (plan.left >= 1) {
        tips.push("You have <strong>" + money(plan.left) + "</strong> left over. Keep it for next week, or spend it on more produce rather than low-scoring extras.");
      }
      budgetSwaps(summarizeList(loadList())).forEach(function (sw) {
        tips.push("On your list: swap <strong>" + escapeHTML(sw.from.product.name) + "</strong> for <strong>" + escapeHTML(sw.to.product.name) +
          "</strong> to save " + money(sw.saves) + " with a score of " + sw.to.score.ecosystem + " instead of " + sw.from.score.ecosystem + ".");
      });
      const bestValue = plan.items.slice().sort(function (a, b) {
        return b.score.ecosystem / b.score.price - a.score.ecosystem / a.score.price;
      }).slice(0, 3).map(function (i) { return escapeHTML(i.product.name.toLowerCase()); });
      if (bestValue.length) {
        const named = bestValue.join(", ");
        tips.push("<strong>" + named.charAt(0).toUpperCase() + named.slice(1) + "</strong> give the most score for each dollar in this basket. Build meals around them first.");
      }
      $("#pl-tips").innerHTML = tips.map(function (t) { return "<li>" + t + "</li>"; }).join("");
    }

    budgetInput.addEventListener("input", render);
    storeSelect.addEventListener("change", render);
    $all("[data-goal]").forEach(function (button) {
      button.addEventListener("click", function () {
        goal = button.dataset.goal;
        $all("[data-goal]").forEach(function (b) { b.setAttribute("aria-pressed", String(b === button)); });
        render();
      });
    });
    $("#planner").addEventListener("submit", function (event) { event.preventDefault(); });
    $("#add-plan").addEventListener("click", function () {
      plan.items.forEach(function (i) {
        for (let n = 0; n < i.qty; n++) addToList(i.product.id, plan.store.id);
      });
      toast(plan.count + " items added to your list");
    });
    render();
  },

  local: function () {
    const summary = summarizeList(loadList());
    const storeSelect = $("#store");
    const households = $("#households");
    const COLORS = { Meat: "#FF7D6C", Dairy: "#F1D84B", Produce: "#9AD339", Pantry: "#E8B38A", Snacks: "#B1B1B1" };
    let source = "list";
    let result;

    // Emissions donut, drawn with SVG circles whose dashes are each category's share
    const groups = emissionsByCategory(summary);
    const totalKg = groups.reduce(function (t, g) { return t + g.kg; }, 0);
    if (totalKg > 0) {
      let offset = 0;
      $("#donut").innerHTML = '<svg viewBox="0 0 42 42" width="220" height="220" role="img" aria-label="Emissions by food group">' +
        '<circle cx="21" cy="21" r="15.9155" fill="none" stroke="#eae9e2" stroke-width="7"/>' +
        groups.map(function (g) {
          const pct = g.kg / totalKg * 100;
          const arc = '<circle cx="21" cy="21" r="15.9155" fill="none" stroke="' + COLORS[g.category] + '" stroke-width="7" stroke-dasharray="' +
            pct.toFixed(2) + " " + (100 - pct).toFixed(2) + '" stroke-dashoffset="' + (25 - offset).toFixed(2) + '"/>';
          offset += pct;
          return arc;
        }).join("") +
        '<text x="21" y="20.5" text-anchor="middle" class="donut-total">' + totalKg.toFixed(1) + '</text>' +
        '<text x="21" y="25.5" text-anchor="middle" class="donut-unit">kg CO₂e</text></svg>';
      $("#donut-legend").innerHTML = groups.map(function (g) {
        return '<li><span class="swatch" style="background:' + COLORS[g.category] + '"></span>' + g.category +
          '<strong>' + g.kg.toFixed(1) + " kg</strong><span>" + Math.round(g.kg / totalKg * 100) + "%</span></li>";
      }).join("");
      $("#donut-tip").textContent = groups[0].category + " makes up " + Math.round(groups[0].kg / totalKg * 100) +
        "% of your list's emissions. Swapping there makes the biggest difference.";
    } else {
      $("#donut").innerHTML = "";
      $("#donut-tip").innerHTML = 'Your list is empty. <a href="search.html">Add products</a> to see your emissions.';
    }

    fillSelect(storeSelect, STORES, "meijer");

    function render() {
      result = source === "list"
        ? localDollarForList(summary)
        : localDollarForAmount(Math.max(0, Number($("#amount").value) || 0), storeSelect.value);
      const spent = result.spent || 0;
      const pct = function (v) { return spent ? Math.round(v / spent * 100) : 0; };

      $("#stays").textContent = money(result.stays);
      $("#split-bar").innerHTML = ["local", "national", "international"].map(function (k) {
        return '<div class="seg ' + k + '" style="width:' + (spent ? result[k] / spent * 100 : 0) + '%"></div>';
      }).join("");
      $("#split-list").innerHTML =
        '<li class="local"><b>' + pct(result.local) + "%</b> Local businesses <span>" + money(result.local) + "</span></li>" +
        '<li class="national"><b>' + pct(result.national) + "%</b> National chains <span>" + money(result.national) + "</span></li>" +
        '<li class="international"><b>' + pct(result.international) + "%</b> International <span>" + money(result.international) + "</span></li>";
      $("#per-dollar").innerHTML = spent
        ? '<b class="green">$1.00</b> spent, <b class="green">' + money(result.stays / spent) + "</b> stays in your local economy"
        : "Nothing to calculate yet.";
      $("#list-source").innerHTML = source === "list"
        ? (summary.rows.length ? "Based on the " + summary.rows.length + " items (" + money(summary.spent) + ") on <a href=\"list.html\">your list</a>, at the stores you chose." : 'Your list is empty. <a href="search.html">Add products</a> or calculate an amount instead.')
        : "";

      const n = Math.max(1, Math.round(Number(households.value) || 1));
      $("#neighbor-result").innerHTML = "<strong>" + money(result.stays * n) + "</strong> would stay in your community every week, about <strong>" +
        money(result.stays * n * 52) + "</strong> a year, if " + n + " households spent like this.";

      const best = STORES.map(function (st) { return { store: st, stays: localDollarForAmount(100, st.id).stays }; })
        .sort(function (a, b) { return b.stays - a.stays; });
      $("#store-compare").textContent = "Per $100 spent: " + best.map(function (b) { return b.store.name + " " + money(b.stays); }).join(" · ") + " stays local.";
    }

    $all("[data-source]").forEach(function (button) {
      button.addEventListener("click", function () {
        source = button.dataset.source;
        $all("[data-source]").forEach(function (b) { b.setAttribute("aria-pressed", String(b === button)); });
        $("#local-form").hidden = source !== "amount";
        render();
      });
    });
    $("#local-form").addEventListener("submit", function (event) { event.preventDefault(); render(); });
    storeSelect.addEventListener("change", render);
    households.addEventListener("input", render);
    render();
  },

  // Features: live previews of each demo screen, built from the visitor's own list
  features: function () {
    const summary = summarizeList(loadList());
    const lists = topAndRecent(summary);
    const meijer = findStore("meijer");
    const tile = function (label, value) { return "<div><span>" + label + "</span><strong>" + value + "</strong></div>"; };

    $("#pv-dashboard").innerHTML =
      '<div class="pv-score"><span>Ecosystems Score</span><b>' + summary.ecosystem + "/<small>100</small></b>" +
      '<div class="slide-bar"><div style="width:' + summary.ecosystem + '%"></div></div>' +
      '<img src="assets/leaf-plant.svg" alt=""></div>' +
      '<div class="pv-tiles">' +
      tile('<img src="assets/icon-emissions.svg" alt=""> Emissions', summary.emissions.toFixed(1) + " kg") +
      tile('<img src="assets/icon-local.svg" alt=""> Local dollars', money(summary.localDollars)) +
      '<div><span><img src="assets/icon-health.svg" alt=""> Health Score</span><div class="gauge" id="pv-gauge"></div></div>' +
      tile('<img src="assets/icon-budget.svg" alt=""> Weekly budget', "$" + Math.round(summary.spent) + " / " + getBudget()) +
      "</div>";
    renderGauge($("#pv-gauge"), summary.health);

    $("#pv-search").innerHTML =
      '<div class="search-field"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l5.5 5.5"/></svg><span class="pv-placeholder">Apples</span></div>' +
      '<div class="chips"><button type="button" tabindex="-1">Milk</button><button type="button" tabindex="-1">Bread</button><button type="button" tabindex="-1">Eggs</button><button type="button" tabindex="-1">Apples</button></div>' +
      '<div class="product-cards results">' + productCard(findProduct("apples"), "meijer") + productCard(findProduct("spinach"), "meijer") + "</div>";

    const a = findProduct("potato-chips"), b = findProduct("apples");
    const sa = scoreProduct(a, meijer), sb = scoreProduct(b, meijer);
    const rows = [["Ecosystems Score", "ecosystem", "high", function (x) { return x.ecosystem; }],
      ["Emissions", "emissions", "low", function (x) { return x.emissions.toFixed(2) + " kg"; }],
      ["Health Score", "health", "high", function (x) { return x.health; }],
      ["Price", "price", "low", function (x) { return money(x.price); }]];
    const side = function (p, s, o) {
      return '<div class="compare-side">' + productImage(p, "photo") + "<h3>" + escapeHTML(p.name) + "</h3>" +
        rows.map(function (r) {
          const wins = r[2] === "high" ? s[r[1]] > o[r[1]] : s[r[1]] < o[r[1]];
          return '<div class="compare-row' + (wins ? " wins" : "") + '"><span>' + r[0] + "</span><strong>" + r[3](s) + "</strong></div>";
        }).join("") + "</div>";
    };
    $("#pv-compare").innerHTML = '<div class="comparison">' + side(a, sa, sb) + side(b, sb, sa) + "</div>";

    $("#pv-list").innerHTML = '<div class="pv-list-totals">' +
      tile("Total", money(summary.spent)) + tile("Items", summary.rows.length) + tile("Score", summary.ecosystem + "/100") +
      '</div><div class="item-list"><h3>Recent Purchases</h3><ul>' + itemRows(lists.recent) + "</ul></div>";

    const plan = planBasket(getBudget(), "meijer", "balanced");
    $("#pv-budget").innerHTML = '<p class="pv-caption">Weekly budget <b>' + money(getBudget()) + "</b> at Meijer, Balanced</p>" +
      '<div class="pv-tiles">' + tile("Spent", money(plan.spent)) + tile("Left over", money(plan.left)) +
      tile("Per day", money(plan.spent / 7)) + tile("Basket score", '<span class="pill ' + rateScore(plan.ecosystem) + '">' + plan.ecosystem + "</span>") + "</div>" +
      '<div class="plan-bar"><div style="width:' + Math.min(100, plan.spent / getBudget() * 100) + '%"></div></div>' +
      '<p class="pv-caption">' + plan.count + " items covering " + plan.groups.join(", ").toLowerCase() + "</p>";

    const local = localDollarForList(summary);
    const spent = local.spent || 1;
    $("#pv-local").innerHTML = '<p class="stays-amount">' + money(local.stays) + '</p><p class="stays-label">Stays in your local community</p>' +
      '<div class="split-bar">' + ["local", "national", "international"].map(function (k) {
        return '<div class="seg ' + k + '" style="width:' + (local[k] / spent * 100) + '%"></div>';
      }).join("") + "</div>" +
      '<p class="per-dollar"><b class="green">$1.00</b> spent, <b class="green">' + money(local.stays / spent) + "</b> stays local</p>";

    const players = rankedPlayers(listPoints(summary), summary.ecosystem);
    const me = players.findIndex(function (p) { return p.you; });
    const start = Math.max(0, Math.min(me - 1, players.length - 4));
    $("#pv-profile").innerHTML = '<div class="pv-profile-head"><img src="assets/profile-photo.png" alt=""><div><b>John Doe</b><span>Leaderboard #' + (me + 1) + "</span></div></div>" +
      '<div class="leaderboard"><ol>' + leaderboardRows(players.slice(start, start + 4), start) + "</ol></div>";

    const apples = scoreProduct(findProduct("apples"), meijer);
    $("#pv-scan").innerHTML = '<div class="pv-phone"><div class="pv-viewfinder"><img src="assets/nav-scan.svg" alt=""><span>Point your camera at a barcode</span></div>' +
      '<div class="pv-scan-result">' + productImage(findProduct("apples"), "food") + "<div><b>Apples</b><span>Produce · Meijer</span></div>" +
      '<span class="pill ' + rateScore(apples.ecosystem) + '">' + apples.ecosystem + "</span></div></div>";
  },

  scan: function () {
    wireSearchBox();
  }
};

// The search box on dashboard pages sends you to the Search page
function wireSearchBox() {
  const box = $("#search");
  if (!box) return;
  box.closest("form").addEventListener("submit", function (event) {
    event.preventDefault();
    window.location.href = "search.html?q=" + encodeURIComponent(box.value);
  });
  $all(".chips button").forEach(function (chip) {
    chip.addEventListener("click", function () {
      window.location.href = "search.html?q=" + encodeURIComponent(chip.textContent);
    });
  });
}

const page = pages[document.body.dataset.page];
if (page) page();
