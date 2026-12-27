(function () {
  const BOOKS_ALL_API = "/api/books/all";
  const MANAGE_RESOURCES_URL = "/manage-resources";

  const CORE_BRANCHES = [
    {
      name: "Computer Science",
      code: "CS",
      url: "/categories/computer-science",
      description:
        "Programming fundamentals, algorithms, operating systems, databases, and software engineering.",
    },
    {
      name: "Electrical Engineering",
      code: "EE",
      url: "/categories/electrical",
      description:
        "Circuit theory, digital and analog electronics, power systems, and control systems.",
    },
    {
      name: "Mechanical Engineering",
      code: "ME",
      url: "/categories/mechanical",
      description:
        "Engineering mechanics, thermodynamics, fluid mechanics, and machine design.",
    },
    {
      name: "Civil Engineering",
      code: "CE",
      url: "/categories/civil",
      description:
        "Structural analysis, concrete and steel design, geotechnics, and hydrology.",
    },
  ];

  // DOM references
  const totalBooksCount = document.getElementById("totalBooksCount");
  const approvedBooksCount = document.getElementById("approvedBooksCount");
  const pendingBooksCount = document.getElementById("pendingBooksCount");
  const rejectedBooksCount = document.getElementById("rejectedBooksCount");
  const resultsSummary = document.getElementById("resultsSummary");
  const refreshCategoriesBtn = document.getElementById("refreshCategoriesBtn");
  const loadingState = document.getElementById("loadingState");
  const errorState = document.getElementById("errorState");
  const errorMessage = document.getElementById("errorMessage");
  const retryBtn = document.getElementById("retryBtn");
  const emptyNotice = document.getElementById("emptyNotice");
  const branchGrid = document.getElementById("branchGrid");
  const extraCategoriesSection = document.getElementById(
    "extraCategoriesSection",
  );
  const extraCategoriesBody = document.getElementById("extraCategoriesBody");

  function createEmptyCounts() {
    return {
      total: 0,
      approved: 0,
      pending: 0,
      rejected: 0,
    };
  }

  function classifyStatus(rawStatus) {
    if (rawStatus === null || rawStatus === undefined) {
      // Matches BookRepository visibility rule: NULL status is treated as approved.
      return "approved";
    }
    const normalized = String(rawStatus).trim().toUpperCase();
    if (normalized === "" || normalized === "APPROVED") {
      return "approved";
    }
    if (normalized === "PENDING") {
      return "pending";
    }
    if (normalized === "REJECTED") {
      return "rejected";
    }
    return "other";
  }

  function aggregateCounts(books) {
    const totals = createEmptyCounts();
    const branchKeyMap = new Map();
    const branchStats = new Map();
    const extraStats = new Map();

    CORE_BRANCHES.forEach(function (branch) {
      branchKeyMap.set(branch.name.toLowerCase(), branch.name);
      branchStats.set(branch.name, createEmptyCounts());
    });

    books.forEach(function (book) {
      if (!book || typeof book !== "object") {
        return;
      }

      const rawCategory =
        typeof book.category === "string" && book.category.trim()
          ? book.category.trim()
          : "Uncategorized";
      const lookupKey = rawCategory.toLowerCase();
      const statusBucket = classifyStatus(book.status);

      totals.total += 1;
      if (
        statusBucket === "approved" ||
        statusBucket === "pending" ||
        statusBucket === "rejected"
      ) {
        totals[statusBucket] += 1;
      }

      let targetCounts;
      if (branchKeyMap.has(lookupKey)) {
        targetCounts = branchStats.get(branchKeyMap.get(lookupKey));
      } else {
        if (!extraStats.has(rawCategory)) {
          extraStats.set(rawCategory, createEmptyCounts());
        }
        targetCounts = extraStats.get(rawCategory);
      }

      targetCounts.total += 1;
      if (
        statusBucket === "approved" ||
        statusBucket === "pending" ||
        statusBucket === "rejected"
      ) {
        targetCounts[statusBucket] += 1;
      }
    });

    return {
      totals: totals,
      branchStats: branchStats,
      extraStats: extraStats,
    };
  }

  function showLoading() {
    loadingState.hidden = false;
    errorState.hidden = true;
    emptyNotice.hidden = true;
    branchGrid.hidden = true;
    extraCategoriesSection.hidden = true;
    refreshCategoriesBtn.disabled = true;
    resultsSummary.textContent = "Loading category counts...";
  }

  function showError(message) {
    loadingState.hidden = true;
    errorState.hidden = false;
    emptyNotice.hidden = true;
    branchGrid.hidden = true;
    extraCategoriesSection.hidden = true;
    refreshCategoriesBtn.disabled = false;
    errorMessage.textContent = message;
    resultsSummary.textContent = "Unable to load category counts.";
  }

  function createMetricBox(label, value, modifierClass) {
    const box = document.createElement("div");
    box.className = "status-metric " + modifierClass;

    const labelEl = document.createElement("span");
    labelEl.className = "status-metric-label";
    labelEl.textContent = label;

    const valueEl = document.createElement("strong");
    valueEl.className = "status-metric-value";
    valueEl.textContent = String(value);

    box.appendChild(labelEl);
    box.appendChild(valueEl);
    return box;
  }

  function buildBranchCard(branch, counts) {
    const card = document.createElement("article");
    card.className = "branch-card";

    // Top section
    const top = document.createElement("div");
    top.className = "branch-card-top";

    const heading = document.createElement("div");
    heading.className = "branch-heading";

    const code = document.createElement("span");
    code.className = "branch-code";
    code.textContent = branch.code;

    const title = document.createElement("h3");
    title.textContent = branch.name;

    const desc = document.createElement("p");
    desc.className = "branch-desc";
    desc.textContent = branch.description;

    heading.appendChild(code);
    heading.appendChild(title);
    heading.appendChild(desc);

    const totalPill = document.createElement("span");
    totalPill.className = "branch-total-pill";
    totalPill.textContent =
      counts.total + (counts.total === 1 ? " Book" : " Books");

    top.appendChild(heading);
    top.appendChild(totalPill);

    // Status breakdown
    const breakdown = document.createElement("div");
    breakdown.className = "status-breakdown";
    breakdown.appendChild(
      createMetricBox("Approved", counts.approved, "metric-approved"),
    );
    breakdown.appendChild(
      createMetricBox("Pending", counts.pending, "metric-pending"),
    );
    breakdown.appendChild(
      createMetricBox("Rejected", counts.rejected, "metric-rejected"),
    );

    // Action links
    const actions = document.createElement("div");
    actions.className = "branch-card-actions";

    const viewBranchLink = document.createElement("a");
    viewBranchLink.href = branch.url;
    viewBranchLink.className = "btn btn-secondary btn-sm";
    viewBranchLink.textContent = "View Public Page \u2197";

    const manageLink = document.createElement("a");
    manageLink.href = MANAGE_RESOURCES_URL;
    manageLink.className = "btn btn-primary btn-sm";
    manageLink.textContent = "Manage Resources";

    actions.appendChild(viewBranchLink);
    actions.appendChild(manageLink);

    card.appendChild(top);
    card.appendChild(breakdown);
    card.appendChild(actions);
    return card;
  }

  function renderOverview(aggregation) {
    const totals = aggregation.totals;
    const branchStats = aggregation.branchStats;
    const extraStats = aggregation.extraStats;

    loadingState.hidden = true;
    errorState.hidden = true;
    refreshCategoriesBtn.disabled = false;

    totalBooksCount.textContent = String(totals.total);
    approvedBooksCount.textContent = String(totals.approved);
    pendingBooksCount.textContent = String(totals.pending);
    rejectedBooksCount.textContent = String(totals.rejected);

    const extraCount = extraStats.size;
    if (totals.total === 0) {
      resultsSummary.textContent =
        "Showing 4 engineering branches \u2022 0 resources in catalog";
      emptyNotice.hidden = false;
    } else {
      const branchLabel =
        extraCount > 0
          ? "4 core branches + " +
            extraCount +
            " additional " +
            (extraCount === 1 ? "category" : "categories")
          : "4 core engineering branches";
      resultsSummary.textContent =
        "Showing " +
        branchLabel +
        " \u2022 " +
        totals.total +
        (totals.total === 1 ? " resource" : " resources");
      emptyNotice.hidden = true;
    }

    branchGrid.textContent = "";
    const fragment = document.createDocumentFragment();
    CORE_BRANCHES.forEach(function (branch) {
      const counts = branchStats.get(branch.name) || createEmptyCounts();
      fragment.appendChild(buildBranchCard(branch, counts));
    });
    branchGrid.appendChild(fragment);
    branchGrid.hidden = false;

    extraCategoriesBody.textContent = "";
    if (extraCount > 0) {
      extraStats.forEach(function (counts, label) {
        const row = document.createElement("tr");

        const nameCell = document.createElement("td");
        nameCell.textContent = label;

        const totalCell = document.createElement("td");
        totalCell.textContent = String(counts.total);

        const approvedCell = document.createElement("td");
        approvedCell.textContent = String(counts.approved);

        const pendingCell = document.createElement("td");
        pendingCell.textContent = String(counts.pending);

        const rejectedCell = document.createElement("td");
        rejectedCell.textContent = String(counts.rejected);

        const actionCell = document.createElement("td");
        const manageLink = document.createElement("a");
        manageLink.href = MANAGE_RESOURCES_URL;
        manageLink.className = "inline-link";
        manageLink.textContent = "Manage Resources";
        actionCell.appendChild(manageLink);

        row.appendChild(nameCell);
        row.appendChild(totalCell);
        row.appendChild(approvedCell);
        row.appendChild(pendingCell);
        row.appendChild(rejectedCell);
        row.appendChild(actionCell);
        extraCategoriesBody.appendChild(row);
      });
      extraCategoriesSection.hidden = false;
    } else {
      extraCategoriesSection.hidden = true;
    }
  }

  async function readJsonResponse(response) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const msg =
        payload && typeof payload.message === "string" && payload.message.trim()
          ? payload.message.trim()
          : "Request failed with status " + response.status + ".";
      throw new Error(msg);
    }

    return payload;
  }

  async function loadCategories() {
    showLoading();

    try {
      const response = await fetch(BOOKS_ALL_API, {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      const books = await readJsonResponse(response);
      if (!Array.isArray(books)) {
        throw new Error("Unexpected response format from the server.");
      }
      renderOverview(aggregateCounts(books));
    } catch (error) {
      showError(
        error && error.message
          ? error.message
          : "Unable to load category counts right now.",
      );
    }
  }

  refreshCategoriesBtn.addEventListener("click", loadCategories);
  retryBtn.addEventListener("click", loadCategories);

  loadCategories();
})();
