(function () {
  const DEFAULT_CATEGORIES = [
    "Computer Science",
    "Electrical Engineering",
    "Mechanical Engineering",
    "Civil Engineering",
  ];

  const API_ENDPOINTS = {
    page: "/api/books/page",
    searchTitle: "/api/books/search/title",
    searchAuthor: "/api/books/search/author",
    filterCategory: "/api/books/filter/category",
    details: "/api/books",
  };

  // Controls DOM references
  const searchForm = document.getElementById("librarySearchForm");
  const searchBySelect = document.getElementById("searchBySelect");
  const searchQueryInput = document.getElementById("searchQueryInput");
  const searchSubmitBtn = document.getElementById("searchSubmitBtn");
  const categoryFilterSelect = document.getElementById("categoryFilterSelect");
  const sortBySelect = document.getElementById("sortBySelect");
  const sortDirectionSelect = document.getElementById("sortDirectionSelect");
  const pageSizeSelect = document.getElementById("pageSizeSelect");
  const resetFiltersBtn = document.getElementById("resetFiltersBtn");

  // Status & catalog DOM references
  const resultsSummary = document.getElementById("resultsSummary");
  const activeModeBadge = document.getElementById("activeModeBadge");
  const loadingState = document.getElementById("loadingState");
  const errorState = document.getElementById("errorState");
  const errorMessage = document.getElementById("errorMessage");
  const retryBtn = document.getElementById("retryBtn");
  const emptyState = document.getElementById("emptyState");
  const emptyStateTitle = document.getElementById("emptyStateTitle");
  const emptyStateMessage = document.getElementById("emptyStateMessage");
  const emptyResetBtn = document.getElementById("emptyResetBtn");
  const catalogSection = document.getElementById("catalogSection");
  const booksGrid = document.getElementById("booksGrid");

  // Pagination DOM references
  const paginationSection = document.getElementById("paginationSection");
  const prevPageBtn = document.getElementById("prevPageBtn");
  const pageNumbers = document.getElementById("pageNumbers");
  const nextPageBtn = document.getElementById("nextPageBtn");
  const pageInfoText = document.getElementById("pageInfoText");

  // Details modal DOM references
  const bookDetailsModal = document.getElementById("bookDetailsModal");
  const detailsModalTitle = document.getElementById("detailsModalTitle");
  const closeDetailsModalBtn = document.getElementById("closeDetailsModalBtn");
  const detailsLoading = document.getElementById("detailsLoading");
  const detailsError = document.getElementById("detailsError");
  const detailsErrorText = document.getElementById("detailsErrorText");
  const detailsRetryBtn = document.getElementById("detailsRetryBtn");
  const detailsContent = document.getElementById("detailsContent");
  const detailsCategory = document.getElementById("detailsCategory");
  const detailsTitle = document.getElementById("detailsTitle");
  const detailsAuthor = document.getElementById("detailsAuthor");
  const detailsDescription = document.getElementById("detailsDescription");
  const detailsMetaList = document.getElementById("detailsMetaList");
  const detailsOpenResourceLink = document.getElementById(
    "detailsOpenResourceLink",
  );
  const detailsUnavailableText = document.getElementById(
    "detailsUnavailableText",
  );
  const modalCloseFooterBtn = document.getElementById("modalCloseFooterBtn");

  const backgroundRegions = [
    document.querySelector(".skip-link"),
    document.querySelector(".library-header"),
    document.getElementById("mainContent"),
  ].filter(Boolean);

  const state = {
    mode: "page", // "page" | "search-title" | "search-author" | "category"
    fetchedBy: "page", // "page" | "search-title" | "search-author" | "category"
    page: 0,
    size: 5,
    sortBy: "title",
    direction: "asc",
    searchBy: "title",
    query: "",
    category: "",
    totalPages: 0,
    totalElements: 0,
    serverTotalPages: 0,
    isPaginatedResponse: true,
    isClientPaginated: false,
    hasCurrentData: false,
    rawItems: [],
    items: [],
  };

  let activeListController = null;
  let activeDetailsController = null;
  let activeDetailsBookId = null;
  let lastFocusedTrigger = null;
  let pendingPaginationFocus = null;

  function updateSearchPlaceholder() {
    searchQueryInput.placeholder =
      searchBySelect.value === "author"
        ? "Search resources by author..."
        : "Search resources by title...";
  }

  function deriveMode() {
    if (state.query) {
      return state.searchBy === "author" ? "search-author" : "search-title";
    }
    if (state.category) {
      return "category";
    }
    return "page";
  }

  function getSafeResourceUrl(rawUrl) {
    if (typeof rawUrl !== "string") {
      return null;
    }

    const trimmed = rawUrl.trim();
    if (
      !trimmed ||
      trimmed.startsWith("//") ||
      trimmed.startsWith("/\\") ||
      trimmed.startsWith("\\\\")
    ) {
      return null;
    }

    try {
      const parsed = new URL(trimmed, window.location.href);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
      }
      return trimmed.startsWith("/") ? trimmed : parsed.href;
    } catch {
      return null;
    }
  }

  function hasNonEmptyText(value) {
    return typeof value === "string" ? value.trim().length > 0 : value != null;
  }

  function formatDisplayText(value, fallback) {
    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed || fallback;
    }
    if (value !== null && value !== undefined) {
      return String(value);
    }
    return fallback;
  }

  function formatDateValue(rawDate) {
    if (!rawDate) {
      return "";
    }

    if (typeof rawDate === "string") {
      const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawDate.trim());
      if (dateOnlyMatch) {
        const year = Number(dateOnlyMatch[1]);
        const month = Number(dateOnlyMatch[2]);
        const day = Number(dateOnlyMatch[3]);
        const localDate = new Date(year, month - 1, day);
        if (
          localDate.getFullYear() === year &&
          localDate.getMonth() === month - 1 &&
          localDate.getDate() === day
        ) {
          return localDate.toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
          });
        }
        return rawDate.trim();
      }
    }

    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) {
      return String(rawDate);
    }
    return parsed.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function syncCategoryOptions(books) {
    if (!Array.isArray(books) || books.length === 0) {
      return;
    }

    const existingValues = new Set(
      Array.prototype.map.call(categoryFilterSelect.options, function (opt) {
        return opt.value;
      }),
    );

    DEFAULT_CATEGORIES.forEach(function (cat) {
      if (!existingValues.has(cat)) {
        const option = document.createElement("option");
        option.value = cat;
        option.textContent = cat;
        categoryFilterSelect.appendChild(option);
        existingValues.add(cat);
      }
    });

    books.forEach(function (book) {
      if (!book || typeof book.category !== "string") {
        return;
      }
      const cat = book.category.trim();
      if (cat && !existingValues.has(cat)) {
        const option = document.createElement("option");
        option.value = cat;
        option.textContent = cat;
        categoryFilterSelect.appendChild(option);
        existingValues.add(cat);
      }
    });
  }

  function normalizeBooksResponse(data, requestedPage, requestedSize) {
    if (Array.isArray(data)) {
      return {
        items: data,
        totalElements: data.length,
        totalPages: data.length > 0 ? 1 : 0,
        number: 0,
        size: data.length || requestedSize,
        first: true,
        last: true,
        isPaginatedResponse: false,
      };
    }

    if (data && Array.isArray(data.content)) {
      const pageMeta =
        data.page && typeof data.page === "object" ? data.page : {};
      const items = data.content;
      const totalElements =
        typeof data.totalElements === "number"
          ? data.totalElements
          : typeof pageMeta.totalElements === "number"
            ? pageMeta.totalElements
            : items.length;
      const totalPages =
        typeof data.totalPages === "number"
          ? data.totalPages
          : typeof pageMeta.totalPages === "number"
            ? pageMeta.totalPages
            : items.length > 0
              ? 1
              : 0;
      const number =
        typeof data.number === "number"
          ? data.number
          : typeof pageMeta.number === "number"
            ? pageMeta.number
            : requestedPage;
      const size =
        typeof data.size === "number"
          ? data.size
          : typeof pageMeta.size === "number"
            ? pageMeta.size
            : requestedSize;

      return {
        items: items,
        totalElements: totalElements,
        totalPages: totalPages,
        number: number,
        size: size,
        first: typeof data.first === "boolean" ? data.first : number <= 0,
        last:
          typeof data.last === "boolean"
            ? data.last
            : totalPages === 0 || number >= totalPages - 1,
        isPaginatedResponse: true,
      };
    }

    throw new Error("Unexpected response format from the server.");
  }

  function filterItemsLocally(items, fetchedBy) {
    let filtered = Array.isArray(items) ? items : [];

    if (state.category && fetchedBy !== "category") {
      const targetCategory = state.category.trim().toLowerCase();
      filtered = filtered.filter(function (book) {
        return (
          book &&
          typeof book.category === "string" &&
          book.category.trim().toLowerCase() === targetCategory
        );
      });
    }

    if (state.query && fetchedBy === "category") {
      const needle = state.query.trim().toLowerCase();
      const field = state.mode === "search-author" ? "author" : "title";
      filtered = filtered.filter(function (book) {
        return (
          book &&
          typeof book[field] === "string" &&
          book[field].toLowerCase().indexOf(needle) !== -1
        );
      });
    }

    return filtered;
  }

  function sortItemsClientSide(items) {
    const field = state.sortBy;
    const multiplier = state.direction === "desc" ? -1 : 1;

    return items.slice().sort(function (a, b) {
      const valA =
        a && a[field] !== undefined && a[field] !== null ? a[field] : "";
      const valB =
        b && b[field] !== undefined && b[field] !== null ? b[field] : "";

      if (typeof valA === "number" && typeof valB === "number") {
        return (valA - valB) * multiplier;
      }

      return (
        String(valA).localeCompare(String(valB), undefined, {
          numeric: true,
          sensitivity: "base",
        }) * multiplier
      );
    });
  }

  function setControlsDisabled(disabled) {
    searchSubmitBtn.disabled = disabled;
    resetFiltersBtn.disabled = disabled;
  }

  function setCatalogBusy(busy) {
    if (catalogSection) {
      catalogSection.setAttribute("aria-busy", busy ? "true" : "false");
    }
  }

  function setModalBusy(busy) {
    bookDetailsModal.setAttribute("aria-busy", busy ? "true" : "false");
  }

  function setBackgroundInert(isInert) {
    backgroundRegions.forEach(function (region) {
      if ("inert" in region) {
        region.inert = isInert;
      }
      if (isInert) {
        region.setAttribute("aria-hidden", "true");
      } else {
        region.removeAttribute("aria-hidden");
      }
    });
  }

  function showLoading() {
    loadingState.hidden = false;
    errorState.hidden = true;
    emptyState.hidden = true;
    booksGrid.innerHTML = "";
    paginationSection.hidden = true;
    resultsSummary.textContent = "Loading resources...";
    setCatalogBusy(true);
    setControlsDisabled(true);
  }

  function showError(message) {
    loadingState.hidden = true;
    errorState.hidden = false;
    emptyState.hidden = true;
    booksGrid.innerHTML = "";
    paginationSection.hidden = true;
    errorMessage.textContent = message;
    resultsSummary.textContent = "Unable to load resources.";
    pendingPaginationFocus = null;
    setCatalogBusy(false);
    setControlsDisabled(false);
  }

  function buildBookCard(book) {
    const card = document.createElement("article");
    card.className = "book-card";

    const body = document.createElement("div");
    body.className = "book-card-body";

    const categoryBadge = document.createElement("span");
    categoryBadge.className = "book-category-badge";
    categoryBadge.textContent = formatDisplayText(
      book && book.category,
      "Uncategorized",
    );

    const titleEl = document.createElement("h2");
    titleEl.className = "book-title";
    titleEl.textContent = formatDisplayText(
      book && book.title,
      "Untitled Resource",
    );

    const authorEl = document.createElement("p");
    authorEl.className = "book-author";
    authorEl.textContent =
      "By " + formatDisplayText(book && book.author, "Unknown Author");

    const descEl = document.createElement("p");
    descEl.className = "book-description";
    descEl.textContent = formatDisplayText(
      book && book.description,
      "No description available for this resource.",
    );

    body.appendChild(categoryBadge);
    body.appendChild(titleEl);
    body.appendChild(authorEl);
    body.appendChild(descEl);

    const actions = document.createElement("div");
    actions.className = "book-card-actions";

    const detailsBtn = document.createElement("button");
    detailsBtn.type = "button";
    detailsBtn.className = "btn btn-secondary";
    detailsBtn.textContent = "View Details";
    if (book && book.id !== undefined && book.id !== null) {
      detailsBtn.addEventListener("click", function (event) {
        openDetailsModal(book.id, event.currentTarget);
      });
    } else {
      detailsBtn.disabled = true;
    }
    actions.appendChild(detailsBtn);

    const safeUrl = getSafeResourceUrl(book && book.resourceUrl);
    if (safeUrl) {
      const openLink = document.createElement("a");
      openLink.href = safeUrl;
      openLink.target = "_blank";
      openLink.rel = "noopener noreferrer";
      openLink.className = "btn btn-primary resource-open-btn";
      openLink.textContent = "Open Resource \u2197";
      actions.appendChild(openLink);
    } else {
      const unavailableBtn = document.createElement("button");
      unavailableBtn.type = "button";
      unavailableBtn.className = "btn btn-disabled";
      unavailableBtn.disabled = true;
      unavailableBtn.textContent = "Unavailable";
      actions.appendChild(unavailableBtn);
    }

    card.appendChild(body);
    card.appendChild(actions);
    return card;
  }

  function updateSummaryAndBadge() {
    const count = state.items.length;
    const total = state.totalElements;
    const hasQuery = Boolean(state.query);
    const hasCategory = Boolean(state.category);
    const rangeSuffix =
      count > 0 && state.totalPages > 1
        ? " (showing " +
          (state.page * state.size + 1) +
          "\u2013" +
          (state.page * state.size + count) +
          ")"
        : "";

    if (hasQuery && hasCategory) {
      const isAuthorMode = state.mode === "search-author";
      const searchLabel = isAuthorMode ? "Author: " : "Title: ";
      const summarySubject = isAuthorMode ? ' by author "' : ' matching title "';
      activeModeBadge.textContent =
        searchLabel + '"' + state.query + '" \u2022 ' + state.category;
      activeModeBadge.hidden = false;
      resultsSummary.textContent =
        "Found " +
        total +
        (total === 1 ? " resource" : " resources") +
        summarySubject +
        state.query +
        '" in ' +
        state.category +
        rangeSuffix;
      return;
    }

    if (state.mode === "search-title") {
      activeModeBadge.textContent = 'Title search: "' + state.query + '"';
      activeModeBadge.hidden = false;
      resultsSummary.textContent =
        "Found " +
        total +
        (total === 1 ? " resource" : " resources") +
        ' matching title "' +
        state.query +
        '"' +
        rangeSuffix;
      return;
    }

    if (state.mode === "search-author") {
      activeModeBadge.textContent = 'Author search: "' + state.query + '"';
      activeModeBadge.hidden = false;
      resultsSummary.textContent =
        "Found " +
        total +
        (total === 1 ? " resource" : " resources") +
        ' by author "' +
        state.query +
        '"' +
        rangeSuffix;
      return;
    }

    if (state.mode === "category") {
      activeModeBadge.textContent = "Category: " + state.category;
      activeModeBadge.hidden = false;
      resultsSummary.textContent =
        "Showing " +
        total +
        (total === 1 ? " resource" : " resources") +
        " in " +
        state.category +
        rangeSuffix;
      return;
    }

    activeModeBadge.hidden = true;
    activeModeBadge.textContent = "";

    if (total === 0) {
      resultsSummary.textContent = "Showing 0 resources";
      return;
    }

    if (count === 0) {
      resultsSummary.textContent =
        "Showing 0 of " + total + (total === 1 ? " resource" : " resources");
      return;
    }

    const startIndex = state.page * state.size + 1;
    const endIndex = startIndex + count - 1;
    resultsSummary.textContent =
      "Showing " +
      startIndex +
      "\u2013" +
      endIndex +
      " of " +
      total +
      (total === 1 ? " resource" : " resources");
  }

  function getVisiblePageNumbers(currentPage, totalPages) {
    if (totalPages <= 7) {
      const allPages = [];
      for (let i = 0; i < totalPages; i += 1) {
        allPages.push(i);
      }
      return allPages;
    }

    const pages = new Set([0, totalPages - 1, currentPage]);
    if (currentPage - 1 >= 0) {
      pages.add(currentPage - 1);
    }
    if (currentPage + 1 < totalPages) {
      pages.add(currentPage + 1);
    }

    const sorted = Array.from(pages).sort(function (a, b) {
      return a - b;
    });

    const result = [];
    sorted.forEach(function (pageNum, idx) {
      if (idx > 0 && pageNum - sorted[idx - 1] > 1) {
        result.push("ellipsis");
      }
      result.push(pageNum);
    });
    return result;
  }

  function navigateToPage(targetPage, focusOrigin) {
    pendingPaginationFocus = focusOrigin || "summary";
    state.page = targetPage;

    if (state.isClientPaginated) {
      renderCatalogFromState();
    } else {
      loadBooks({
        includePaginationParams:
          state.mode !== "page" && state.isPaginatedResponse,
      });
    }
  }

  function restorePaginationFocus() {
    if (!pendingPaginationFocus) {
      return;
    }

    const focusTarget = pendingPaginationFocus;
    pendingPaginationFocus = null;

    if (state.items.length === 0) {
      if (!emptyResetBtn.hidden) {
        emptyResetBtn.focus();
      } else {
        resultsSummary.focus();
      }
      return;
    }

    if (focusTarget === "prev" && !prevPageBtn.disabled) {
      prevPageBtn.focus();
      return;
    }

    if (focusTarget === "next" && !nextPageBtn.disabled) {
      nextPageBtn.focus();
      return;
    }

    resultsSummary.focus();
  }

  function renderPagination(pageInfo) {
    if (
      (!pageInfo.isPaginatedResponse && !pageInfo.isClientPaginated) ||
      pageInfo.totalPages <= 0 ||
      state.items.length === 0
    ) {
      paginationSection.hidden = true;
      return;
    }

    paginationSection.hidden = false;
    const currentPage = pageInfo.number;
    const totalPages = pageInfo.totalPages;

    pageInfoText.textContent =
      "Page " + (currentPage + 1) + " of " + totalPages;

    prevPageBtn.disabled = pageInfo.first || currentPage <= 0;
    nextPageBtn.disabled = pageInfo.last || currentPage >= totalPages - 1;

    pageNumbers.innerHTML = "";
    const tokens = getVisiblePageNumbers(currentPage, totalPages);

    tokens.forEach(function (token) {
      if (token === "ellipsis") {
        const span = document.createElement("span");
        span.className = "page-ellipsis";
        span.textContent = "...";
        span.setAttribute("aria-hidden", "true");
        pageNumbers.appendChild(span);
        return;
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        token === currentPage
          ? "page-number-btn is-active"
          : "page-number-btn";
      btn.textContent = String(token + 1);
      btn.setAttribute("aria-label", "Page " + (token + 1));

      if (token === currentPage) {
        btn.setAttribute("aria-current", "page");
        btn.disabled = true;
      } else {
        btn.addEventListener("click", function () {
          navigateToPage(token, "summary");
        });
      }

      pageNumbers.appendChild(btn);
    });
  }

  function renderCatalog(viewModel) {
    loadingState.hidden = true;
    errorState.hidden = true;
    setCatalogBusy(false);
    setControlsDisabled(false);

    state.items = viewModel.items;
    state.totalPages = viewModel.totalPages;
    state.totalElements = viewModel.totalElements;
    state.page = viewModel.number;
    state.isClientPaginated = Boolean(viewModel.isClientPaginated);

    updateSummaryAndBadge();
    booksGrid.innerHTML = "";

    if (state.items.length === 0) {
      emptyState.hidden = false;
      paginationSection.hidden = true;

      if (state.mode === "page") {
        emptyStateTitle.textContent = "No Resources Available Yet";
        emptyStateMessage.textContent =
          "The student resource library currently has no approved books to display.";
        emptyResetBtn.hidden = true;
      } else {
        emptyStateTitle.textContent = "No Matching Resources Found";
        emptyStateMessage.textContent =
          state.query && state.category
            ? "No books matched both your search query and selected category. Try adjusting your filters or view all resources."
            : "No books matched your current search or category filter. Try a different query or view all resources.";
        emptyResetBtn.hidden = false;
      }
      restorePaginationFocus();
      return;
    }

    emptyState.hidden = true;

    const fragment = document.createDocumentFragment();
    state.items.forEach(function (book) {
      fragment.appendChild(buildBookCard(book));
    });
    booksGrid.appendChild(fragment);

    renderPagination(viewModel);
    restorePaginationFocus();
  }

  function renderCatalogFromState() {
    const canPaginateLocally =
      !state.isPaginatedResponse ||
      (state.mode !== "page" && state.serverTotalPages <= 1);

    if (canPaginateLocally) {
      const filtered = filterItemsLocally(state.rawItems, state.fetchedBy);
      const sorted = sortItemsClientSide(filtered);
      const totalElements = sorted.length;
      const totalPages =
        totalElements > 0 ? Math.ceil(totalElements / state.size) : 0;
      const clampedPage =
        totalPages > 0
          ? Math.min(Math.max(0, state.page), totalPages - 1)
          : 0;
      const start = clampedPage * state.size;
      const pageItems = sorted.slice(start, start + state.size);

      renderCatalog({
        items: pageItems,
        totalElements: totalElements,
        totalPages: totalPages,
        number: clampedPage,
        size: state.size,
        first: clampedPage <= 0,
        last: totalPages === 0 || clampedPage >= totalPages - 1,
        isPaginatedResponse: false,
        isClientPaginated: true,
      });
      return;
    }

    const itemsForPage =
      state.mode === "page"
        ? state.rawItems
        : sortItemsClientSide(filterItemsLocally(state.rawItems, state.fetchedBy));

    renderCatalog({
      items: itemsForPage,
      totalElements: state.totalElements,
      totalPages: state.serverTotalPages,
      number: state.page,
      size: state.size,
      first: state.page <= 0,
      last:
        state.serverTotalPages === 0 ||
        state.page >= state.serverTotalPages - 1,
      isPaginatedResponse: true,
      isClientPaginated: false,
    });
  }

  function buildRequestUrl(targetMode, includePaginationParams) {
    if (targetMode === "search-title") {
      const params = new URLSearchParams({ title: state.query });
      if (includePaginationParams) {
        params.set("page", String(state.page));
        params.set("size", String(state.size));
        params.set("sortBy", state.sortBy);
        params.set("direction", state.direction);
      }
      return API_ENDPOINTS.searchTitle + "?" + params.toString();
    }

    if (targetMode === "search-author") {
      const params = new URLSearchParams({ author: state.query });
      if (includePaginationParams) {
        params.set("page", String(state.page));
        params.set("size", String(state.size));
        params.set("sortBy", state.sortBy);
        params.set("direction", state.direction);
      }
      return API_ENDPOINTS.searchAuthor + "?" + params.toString();
    }

    if (targetMode === "category") {
      const params = new URLSearchParams({ category: state.category });
      if (includePaginationParams) {
        params.set("page", String(state.page));
        params.set("size", String(state.size));
        params.set("sortBy", state.sortBy);
        params.set("direction", state.direction);
      }
      return API_ENDPOINTS.filterCategory + "?" + params.toString();
    }

    const params = new URLSearchParams({
      page: String(state.page),
      size: String(state.size),
      sortBy: state.sortBy,
      direction: state.direction,
    });
    return API_ENDPOINTS.page + "?" + params.toString();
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

  async function fetchNormalizedEndpoint(
    targetMode,
    signal,
    includePaginationParams,
  ) {
    const url = buildRequestUrl(targetMode, includePaginationParams);
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: signal,
    });
    const data = await readJsonResponse(response);
    return normalizeBooksResponse(data, state.page, state.size);
  }

  async function loadBooks(options) {
    if (activeListController) {
      activeListController.abort();
    }

    const includePaginationParams = Boolean(
      options && options.includePaginationParams,
    );

    const controller = new AbortController();
    activeListController = controller;

    showLoading();
    state.hasCurrentData = false;

    let fetchedBy = state.mode;

    try {
      let normalized = await fetchNormalizedEndpoint(
        fetchedBy,
        controller.signal,
        includePaginationParams,
      );
      if (controller !== activeListController) {
        return;
      }

      if (
        state.query &&
        state.category &&
        normalized.isPaginatedResponse &&
        normalized.totalPages > 1
      ) {
        const categoryFallback = await fetchNormalizedEndpoint(
          "category",
          controller.signal,
          false,
        );
        if (controller !== activeListController) {
          return;
        }
        if (
          !categoryFallback.isPaginatedResponse ||
          categoryFallback.totalPages <= 1
        ) {
          normalized = categoryFallback;
          fetchedBy = "category";
        }
      }

      syncCategoryOptions(normalized.items);

      state.fetchedBy = fetchedBy;
      state.rawItems = normalized.items;
      state.isPaginatedResponse = normalized.isPaginatedResponse;
      state.serverTotalPages = normalized.totalPages;
      state.totalElements = normalized.totalElements;
      state.page = normalized.number;
      state.hasCurrentData = true;

      renderCatalogFromState();
    } catch (error) {
      if (error && error.name === "AbortError") {
        return;
      }
      showError(
        error && error.message
          ? error.message
          : "Unable to load library resources right now.",
      );
    } finally {
      if (controller === activeListController) {
        activeListController = null;
      }
    }
  }

  function resetAllFilters() {
    searchBySelect.value = "title";
    searchQueryInput.value = "";
    categoryFilterSelect.value = "";
    sortBySelect.value = "title";
    sortDirectionSelect.value = "asc";
    pageSizeSelect.value = "5";

    state.mode = "page";
    state.fetchedBy = "page";
    state.page = 0;
    state.size = 5;
    state.sortBy = "title";
    state.direction = "asc";
    state.searchBy = "title";
    state.query = "";
    state.category = "";
    pendingPaginationFocus = null;

    updateSearchPlaceholder();
    loadBooks();
  }

  function getFocusableElements(container) {
    const selector =
      'a[href]:not([hidden]), button:not([disabled]):not([hidden]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.prototype.slice
      .call(container.querySelectorAll(selector))
      .filter(function (el) {
        return !el.hidden && el.getClientRects().length > 0;
      });
  }

  function trapModalFocus(event) {
    const dialog = bookDetailsModal.querySelector(".modal-dialog");
    if (!dialog) {
      return;
    }

    const focusables = getFocusableElements(dialog);
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }

    const firstEl = focusables[0];
    const lastEl = focusables[focusables.length - 1];

    if (event.shiftKey) {
      if (
        document.activeElement === firstEl ||
        !dialog.contains(document.activeElement)
      ) {
        event.preventDefault();
        lastEl.focus();
      }
    } else if (
      document.activeElement === lastEl ||
      !dialog.contains(document.activeElement)
    ) {
      event.preventDefault();
      firstEl.focus();
    }
  }

  function renderBookDetails(book) {
    detailsLoading.hidden = true;
    detailsError.hidden = true;
    detailsContent.hidden = false;
    setModalBusy(false);

    const title = formatDisplayText(book && book.title, "Untitled Resource");
    detailsModalTitle.textContent = title;
    detailsCategory.textContent = formatDisplayText(
      book && book.category,
      "Uncategorized",
    );
    detailsTitle.textContent = title;
    detailsAuthor.textContent =
      "By " + formatDisplayText(book && book.author, "Unknown Author");
    detailsDescription.textContent = formatDisplayText(
      book && book.description,
      "No description available for this resource.",
    );

    detailsMetaList.innerHTML = "";
    const metaFields = [];

    if (book && book.id !== undefined && book.id !== null) {
      metaFields.push({ label: "Resource ID", value: String(book.id) });
    }
    if (book && hasNonEmptyText(book.uploadedByName)) {
      metaFields.push({
        label: "Contributed By",
        value: formatDisplayText(book.uploadedByName, ""),
      });
    }
    if (book && hasNonEmptyText(book.createdAt)) {
      metaFields.push({
        label: "Added On",
        value: formatDateValue(book.createdAt),
      });
    }
    if (book && hasNonEmptyText(book.status)) {
      metaFields.push({
        label: "Status",
        value: formatDisplayText(book.status, ""),
      });
    }

    if (metaFields.length > 0) {
      metaFields.forEach(function (item) {
        const wrapper = document.createElement("div");
        wrapper.className = "details-meta-item";

        const dt = document.createElement("dt");
        dt.textContent = item.label;

        const dd = document.createElement("dd");
        dd.textContent = item.value;

        wrapper.appendChild(dt);
        wrapper.appendChild(dd);
        detailsMetaList.appendChild(wrapper);
      });
      detailsMetaList.hidden = false;
    } else {
      detailsMetaList.hidden = true;
    }

    const safeUrl = getSafeResourceUrl(book && book.resourceUrl);
    if (safeUrl) {
      detailsOpenResourceLink.href = safeUrl;
      detailsOpenResourceLink.hidden = false;
      detailsUnavailableText.hidden = true;
    } else {
      detailsOpenResourceLink.href = "#";
      detailsOpenResourceLink.hidden = true;
      detailsUnavailableText.hidden = false;
    }
  }

  async function openDetailsModal(bookId, triggerEl) {
    if (activeDetailsController) {
      activeDetailsController.abort();
    }

    const wasClosed = bookDetailsModal.hidden;
    if (wasClosed) {
      lastFocusedTrigger = triggerEl || document.activeElement;
    }
    activeDetailsBookId = bookId;

    detailsModalTitle.textContent = "Book Overview";
    detailsLoading.hidden = false;
    detailsError.hidden = true;
    detailsContent.hidden = true;
    detailsOpenResourceLink.hidden = true;
    detailsUnavailableText.hidden = true;
    setModalBusy(true);

    if (wasClosed) {
      bookDetailsModal.hidden = false;
      document.body.classList.add("modal-open");
      setBackgroundInert(true);
    }
    closeDetailsModalBtn.focus();

    const controller = new AbortController();
    activeDetailsController = controller;

    const url =
      API_ENDPOINTS.details + "/" + encodeURIComponent(String(bookId));

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
        signal: controller.signal,
      });

      const book = await readJsonResponse(response);
      if (controller !== activeDetailsController) {
        return;
      }

      renderBookDetails(book);
    } catch (error) {
      if (error && error.name === "AbortError") {
        return;
      }
      detailsLoading.hidden = true;
      detailsContent.hidden = true;
      detailsError.hidden = false;
      setModalBusy(false);
      detailsErrorText.textContent =
        error && error.message
          ? error.message
          : "Unable to load resource details.";
      if (detailsRetryBtn) {
        detailsRetryBtn.focus();
      }
    } finally {
      if (controller === activeDetailsController) {
        activeDetailsController = null;
      }
    }
  }

  function closeDetailsModal() {
    if (activeDetailsController) {
      activeDetailsController.abort();
      activeDetailsController = null;
    }

    setModalBusy(false);
    bookDetailsModal.hidden = true;
    document.body.classList.remove("modal-open");
    setBackgroundInert(false);

    if (
      lastFocusedTrigger &&
      document.body.contains(lastFocusedTrigger) &&
      !lastFocusedTrigger.disabled
    ) {
      lastFocusedTrigger.focus();
    } else {
      searchQueryInput.focus();
    }
    lastFocusedTrigger = null;
    activeDetailsBookId = null;
  }

  // Event listeners: search & filters
  searchBySelect.addEventListener("change", function () {
    state.searchBy = searchBySelect.value;
    updateSearchPlaceholder();

    if (state.query) {
      state.mode = deriveMode();
      state.page = 0;
      pendingPaginationFocus = null;
      loadBooks();
    }
  });

  searchForm.addEventListener("submit", function (event) {
    event.preventDefault();
    state.query = searchQueryInput.value.trim();
    state.searchBy = searchBySelect.value;
    state.category = categoryFilterSelect.value;
    state.mode = deriveMode();
    state.page = 0;
    pendingPaginationFocus = null;
    loadBooks();
  });

  searchQueryInput.addEventListener("search", function () {
    if (!searchQueryInput.value.trim() && state.query) {
      state.query = "";
      state.category = categoryFilterSelect.value;
      state.mode = deriveMode();
      state.page = 0;
      pendingPaginationFocus = null;
      loadBooks();
    }
  });

  categoryFilterSelect.addEventListener("change", function () {
    state.category = categoryFilterSelect.value;
    state.query = searchQueryInput.value.trim();
    state.searchBy = searchBySelect.value;
    state.mode = deriveMode();
    state.page = 0;
    pendingPaginationFocus = null;
    loadBooks();
  });

  function handleSortOrSizeChange() {
    state.sortBy = sortBySelect.value;
    state.direction = sortDirectionSelect.value;
    state.size = Number(pageSizeSelect.value) || 5;
    state.page = 0;
    pendingPaginationFocus = null;

    const hasCurrentModeData = state.hasCurrentData;
    const canPaginateLocally =
      hasCurrentModeData &&
      state.mode !== "page" &&
      (!state.isPaginatedResponse || state.serverTotalPages <= 1);

    if (canPaginateLocally) {
      renderCatalogFromState();
    } else {
      loadBooks({
        includePaginationParams:
          hasCurrentModeData &&
          state.mode !== "page" &&
          state.isPaginatedResponse,
      });
    }
  }

  sortBySelect.addEventListener("change", handleSortOrSizeChange);
  sortDirectionSelect.addEventListener("change", handleSortOrSizeChange);
  pageSizeSelect.addEventListener("change", handleSortOrSizeChange);

  resetFiltersBtn.addEventListener("click", resetAllFilters);
  emptyResetBtn.addEventListener("click", resetAllFilters);
  retryBtn.addEventListener("click", function () {
    loadBooks({
      includePaginationParams:
        state.hasCurrentData &&
        state.mode !== "page" &&
        state.isPaginatedResponse,
    });
  });

  // Event listeners: pagination
  prevPageBtn.addEventListener("click", function () {
    if (state.page > 0) {
      navigateToPage(state.page - 1, "prev");
    }
  });

  nextPageBtn.addEventListener("click", function () {
    if (state.page < state.totalPages - 1) {
      navigateToPage(state.page + 1, "next");
    }
  });

  // Event listeners: modal
  if (detailsRetryBtn) {
    detailsRetryBtn.addEventListener("click", function () {
      if (activeDetailsBookId !== null && activeDetailsBookId !== undefined) {
        openDetailsModal(activeDetailsBookId, lastFocusedTrigger);
      }
    });
  }

  closeDetailsModalBtn.addEventListener("click", closeDetailsModal);
  modalCloseFooterBtn.addEventListener("click", closeDetailsModal);
  bookDetailsModal.addEventListener("click", function (event) {
    if (event.target === bookDetailsModal) {
      closeDetailsModal();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (bookDetailsModal.hidden) {
      return;
    }

    if (event.key === "Escape") {
      closeDetailsModal();
      return;
    }

    if (event.key === "Tab") {
      trapModalFocus(event);
    }
  });

  // Initial load: GET /api/books/page?page=0&size=5&sortBy=title&direction=asc
  updateSearchPlaceholder();
  loadBooks();
})();
