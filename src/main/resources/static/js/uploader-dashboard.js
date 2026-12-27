/* ==========================================================
   LIBORA - UPLOADER DASHBOARD (Read-Only API Client)
   - Isolated strictly to .uploader-dashboard-page
   - Endpoint: GET /api/books/my (authenticated session)
     (BookController.java:94-99, SecurityConfig.java:113)
   - Book fields used: id, title, author, category, status,
     reviewNote, createdAt (Book.java:17-36)
   - Safe DOM rendering only (no innerHTML / outerHTML).
   - No edit, delete, approval, or upload operations.
   ========================================================== */

(function () {
  "use strict";

  const API_CONFIG = Object.freeze({
    submissionsEndpoint: "/api/books/my",
    recentLimit: 5,
  });

  const STATUS_META = Object.freeze({
    pending: Object.freeze({
      label: "PENDING",
      pillClass: "uploader-pill-pending",
      cardClass: "uploader-summary-pending",
    }),
    approved: Object.freeze({
      label: "APPROVED",
      pillClass: "uploader-pill-approved",
      cardClass: "uploader-summary-approved",
    }),
    rejected: Object.freeze({
      label: "REJECTED",
      pillClass: "uploader-pill-rejected",
      cardClass: "uploader-summary-rejected",
    }),
    unknown: Object.freeze({
      label: "UNKNOWN",
      pillClass: "uploader-pill-neutral",
      cardClass: "",
    }),
  });

  function readTrimmedString(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function normalizeStatus(rawStatus) {
    const cleaned = readTrimmedString(rawStatus).toLowerCase();
    if (cleaned === "pending" || cleaned === "approved" || cleaned === "rejected") {
      return cleaned;
    }
    return "unknown";
  }

  function normalizeSubmission(raw) {
    const source = raw && typeof raw === "object" ? raw : {};
    const statusKey = normalizeStatus(source.status);
    const rawStatusText = readTrimmedString(source.status);

    return {
      id: source.id !== undefined && source.id !== null ? source.id : null,
      title: readTrimmedString(source.title),
      author: readTrimmedString(source.author),
      category: readTrimmedString(source.category),
      statusKey: statusKey,
      statusLabel:
        statusKey !== "unknown"
          ? STATUS_META[statusKey].label
          : rawStatusText
            ? rawStatusText.toUpperCase()
            : STATUS_META.unknown.label,
      reviewNote: readTrimmedString(source.reviewNote),
      createdAt:
        source.createdAt !== undefined && source.createdAt !== null
          ? source.createdAt
          : null,
    };
  }

  function parseTimestamp(rawDate) {
    if (rawDate === null || rawDate === undefined || rawDate === "") {
      return null;
    }

    let parsed = null;
    if (Array.isArray(rawDate) && rawDate.length >= 3) {
      const year = Number(rawDate[0]);
      const month = Number(rawDate[1]);
      const day = Number(rawDate[2]);
      const hour = rawDate.length >= 4 ? Number(rawDate[3]) : 0;
      const minute = rawDate.length >= 5 ? Number(rawDate[4]) : 0;
      const second = rawDate.length >= 6 ? Number(rawDate[5]) : 0;
      if (
        Number.isFinite(year) &&
        Number.isFinite(month) &&
        Number.isFinite(day)
      ) {
        parsed = new Date(year, month - 1, day, hour || 0, minute || 0, second || 0);
      }
    } else if (typeof rawDate === "string" || typeof rawDate === "number") {
      parsed = new Date(rawDate);
    }

    if (!parsed || Number.isNaN(parsed.getTime())) {
      return null;
    }
    return parsed;
  }

  function formatSubmissionDate(rawDate) {
    if (rawDate === null || rawDate === undefined || rawDate === "") {
      return "—";
    }
    const parsed = parseTimestamp(rawDate);
    if (!parsed) {
      return typeof rawDate === "string" && rawDate.trim() ? rawDate.trim() : "—";
    }
    return parsed.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function calculateSubmissionCounts(submissions) {
    const counts = {
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
    };

    if (!Array.isArray(submissions)) {
      return counts;
    }

    counts.total = submissions.length;
    submissions.forEach(function (item) {
      if (!item) {
        return;
      }
      if (item.statusKey === "pending") {
        counts.pending += 1;
      } else if (item.statusKey === "approved") {
        counts.approved += 1;
      } else if (item.statusKey === "rejected") {
        counts.rejected += 1;
      }
    });

    return counts;
  }

  function getRecentSubmissions(submissions, limit) {
    const maxItems =
      typeof limit === "number" && limit > 0 ? limit : API_CONFIG.recentLimit;
    if (!Array.isArray(submissions) || submissions.length === 0) {
      return [];
    }

    const indexed = submissions.map(function (item, index) {
      const dateObj = parseTimestamp(item.createdAt);
      const numericId =
        item.id !== null && Number.isFinite(Number(item.id))
          ? Number(item.id)
          : null;
      return {
        item: item,
        index: index,
        time: dateObj ? dateObj.getTime() : null,
        numericId: numericId,
      };
    });

    indexed.sort(function (a, b) {
      if (a.time !== null && b.time !== null && a.time !== b.time) {
        return b.time - a.time;
      }
      if (a.time !== null && b.time === null) {
        return -1;
      }
      if (a.time === null && b.time !== null) {
        return 1;
      }
      if (
        a.numericId !== null &&
        b.numericId !== null &&
        a.numericId !== b.numericId
      ) {
        return b.numericId - a.numericId;
      }
      return a.index - b.index;
    });

    return indexed.slice(0, maxItems).map(function (entry) {
      return entry.item;
    });
  }

  function clearElement(element) {
    if (!element) {
      return;
    }
    if (typeof element.replaceChildren === "function") {
      element.replaceChildren();
      return;
    }
    while (element.firstChild) {
      element.removeChild(element.firstChild);
    }
  }

  async function parseJsonSafe(response) {
    if (!response || typeof response.json !== "function") {
      return null;
    }
    try {
      return await response.json();
    } catch (_error) {
      return null;
    }
  }

  function extractErrorMessage(response, data) {
    if (
      data &&
      typeof data === "object" &&
      typeof data.message === "string" &&
      data.message.trim()
    ) {
      return data.message.trim();
    }

    if (response && response.status === 401) {
      return "Your session has expired. Please log in to view your submissions.";
    }
    if (response && response.status === 403) {
      return "You do not have permission to view these submissions.";
    }
    if (response && typeof response.status === "number") {
      if (response.status >= 500) {
        return "The server encountered an error while loading your submissions (HTTP " + response.status + "). Please try again.";
      }
      return "Unable to load submissions (HTTP " + response.status + ").";
    }
    return "Unable to load your submissions right now. Please check your connection and try again.";
  }

  function createHttpError(response, data) {
    const error = new Error(extractErrorMessage(response, data));
    error.status =
      response && typeof response.status === "number" ? response.status : null;
    return error;
  }

  function createUploaderDashboardController(doc, fetchImpl) {
    const dom = {
      pageRoot:
        typeof doc.querySelector === "function"
          ? doc.querySelector(".uploader-dashboard-page")
          : null,
      totalCount: doc.getElementById("totalUploadsCount"),
      pendingCount: doc.getElementById("pendingUploadsCount"),
      approvedCount: doc.getElementById("approvedUploadsCount"),
      rejectedCount: doc.getElementById("rejectedUploadsCount"),
      loadingState: doc.getElementById("recentSubmissionsLoading"),
    };

    const recentSection = dom.loadingState ? dom.loadingState.parentNode : null;

    const dynamicDom = {
      emptyState: null,
      errorState: null,
      errorMessage: null,
      loginLink: null,
      retryBtn: null,
      listWrap: null,
      listNote: null,
      listEl: null,
    };

    const state = {
      submissions: [],
      isFetching: false,
      hasLoaded: false,
    };

    function setCountPlaceholder(element, ariaLabel) {
      if (!element) {
        return;
      }
      element.textContent = "—";
      element.setAttribute("data-placeholder", "true");
      element.setAttribute("aria-label", ariaLabel);
    }

    function setCountValue(element, count, labelPrefix) {
      if (!element) {
        return;
      }
      element.textContent = String(count);
      element.removeAttribute("data-placeholder");
      element.setAttribute("aria-label", labelPrefix + ": " + String(count));
    }

    function resetCountsToPlaceholder(statusSuffix) {
      const suffix = statusSuffix || "pending";
      setCountPlaceholder(dom.totalCount, "Total Uploads count " + suffix);
      setCountPlaceholder(dom.pendingCount, "Pending count " + suffix);
      setCountPlaceholder(dom.approvedCount, "Approved count " + suffix);
      setCountPlaceholder(dom.rejectedCount, "Rejected count " + suffix);
    }

    function updateSummaryCounts(counts) {
      setCountValue(dom.totalCount, counts.total, "Total Uploads");
      setCountValue(dom.pendingCount, counts.pending, "Pending");
      setCountValue(dom.approvedCount, counts.approved, "Approved");
      setCountValue(dom.rejectedCount, counts.rejected, "Rejected");
    }

    function ensureDynamicContainers() {
      if (!recentSection) {
        return;
      }

      if (!dynamicDom.emptyState) {
        const emptyBox = doc.createElement("div");
        emptyBox.id = "recentSubmissionsEmpty";
        emptyBox.className = "uploader-loading-state";
        emptyBox.setAttribute("role", "status");
        emptyBox.setAttribute("aria-live", "polite");
        emptyBox.hidden = true;

        const emptyTitle = doc.createElement("h3");
        emptyTitle.textContent = "No Submissions Yet";

        const emptyDesc = doc.createElement("p");
        emptyDesc.className = "uploader-state-message";
        emptyDesc.textContent =
          "You have not uploaded any resources yet. Submit your first resource to start tracking review progress.";

        const addLink = doc.createElement("a");
        addLink.href = "/add-resource";
        addLink.className = "uploader-btn uploader-btn-primary";
        addLink.textContent = "Add New Resource";

        emptyBox.appendChild(emptyTitle);
        emptyBox.appendChild(emptyDesc);
        emptyBox.appendChild(addLink);
        recentSection.appendChild(emptyBox);
        dynamicDom.emptyState = emptyBox;
      }

      if (!dynamicDom.errorState) {
        const errorBox = doc.createElement("div");
        errorBox.id = "recentSubmissionsError";
        errorBox.className = "uploader-loading-state uploader-error-state";
        errorBox.setAttribute("role", "alert");
        errorBox.hidden = true;

        const errorTitle = doc.createElement("h3");
        errorTitle.textContent = "Unable to Load Submissions";

        const errorMsg = doc.createElement("p");
        errorMsg.id = "recentSubmissionsErrorMessage";
        errorMsg.className = "uploader-state-message";
        errorMsg.textContent =
          "Something went wrong while loading your submissions.";

        const actionsRow = doc.createElement("div");
        actionsRow.className = "uploader-state-actions";

        const loginLink = doc.createElement("a");
        loginLink.id = "recentSubmissionsLoginLink";
        loginLink.href = "/login";
        loginLink.className = "uploader-btn uploader-btn-primary";
        loginLink.textContent = "Log In";
        loginLink.hidden = true;

        const retryBtn = doc.createElement("button");
        retryBtn.type = "button";
        retryBtn.id = "retryRecentSubmissionsBtn";
        retryBtn.className = "uploader-btn uploader-btn-primary";
        retryBtn.textContent = "Try Again";
        retryBtn.disabled = true;
        retryBtn.hidden = true;
        retryBtn.addEventListener("click", function () {
          loadDashboard();
        });

        actionsRow.appendChild(loginLink);
        actionsRow.appendChild(retryBtn);
        errorBox.appendChild(errorTitle);
        errorBox.appendChild(errorMsg);
        errorBox.appendChild(actionsRow);
        recentSection.appendChild(errorBox);

        dynamicDom.errorState = errorBox;
        dynamicDom.errorMessage = errorMsg;
        dynamicDom.loginLink = loginLink;
        dynamicDom.retryBtn = retryBtn;
      }

      if (!dynamicDom.listWrap) {
        const listWrap = doc.createElement("div");
        listWrap.id = "recentSubmissionsContainer";
        listWrap.hidden = true;

        const listEl = doc.createElement("ul");
        listEl.id = "recentSubmissionsList";
        listEl.className = "uploader-recent-list";
        listEl.setAttribute("aria-label", "Recent submissions");

        const listNote = doc.createElement("p");
        listNote.id = "recentSubmissionsNote";
        listNote.className = "uploader-section-desc uploader-recent-note";
        listNote.hidden = true;

        listWrap.appendChild(listEl);
        listWrap.appendChild(listNote);
        recentSection.appendChild(listWrap);

        dynamicDom.listWrap = listWrap;
        dynamicDom.listEl = listEl;
        dynamicDom.listNote = listNote;
      }
    }

    function setVisibleView(view, options) {
      const isAuthError = Boolean(
        view === "error" && options && options.isAuthError,
      );

      if (dom.loadingState) {
        dom.loadingState.hidden = view !== "loading";
      }
      if (dynamicDom.emptyState) {
        dynamicDom.emptyState.hidden = view !== "empty";
      }
      if (dynamicDom.errorState) {
        dynamicDom.errorState.hidden = view !== "error";
      }
      if (dynamicDom.listWrap) {
        dynamicDom.listWrap.hidden = view !== "list";
      }
      if (dynamicDom.loginLink) {
        dynamicDom.loginLink.hidden = !isAuthError;
      }
      if (dynamicDom.retryBtn) {
        const showRetry = view === "error" && !isAuthError;
        dynamicDom.retryBtn.disabled = !showRetry;
        dynamicDom.retryBtn.hidden = !showRetry;
      }
    }

    function buildRecentItem(submission) {
      const statusMeta = STATUS_META[submission.statusKey] || STATUS_META.unknown;

      const li = doc.createElement("li");
      li.className = statusMeta.cardClass
        ? "uploader-summary-card " + statusMeta.cardClass
        : "uploader-summary-card";
      if (submission.id !== null) {
        li.setAttribute("data-submission-id", String(submission.id));
      }

      const topRow = doc.createElement("div");
      topRow.className = "uploader-summary-top";

      const titleEl = doc.createElement("h3");
      titleEl.className = "uploader-summary-label";
      titleEl.textContent = submission.title || "Untitled Resource";

      const badgeEl = doc.createElement("span");
      badgeEl.className = "uploader-status-pill " + statusMeta.pillClass;
      badgeEl.textContent = submission.statusLabel;

      topRow.appendChild(titleEl);
      topRow.appendChild(badgeEl);
      li.appendChild(topRow);

      const details = [];
      if (submission.author) {
        details.push("Author: " + submission.author);
      }
      if (submission.category) {
        details.push("Category: " + submission.category);
      }
      details.push("Submitted: " + formatSubmissionDate(submission.createdAt));

      const metaEl = doc.createElement("p");
      metaEl.className = "uploader-summary-meta";
      metaEl.textContent = details.join(" • ");
      li.appendChild(metaEl);

      if (submission.statusKey === "rejected" || submission.reviewNote) {
        const noteEl = doc.createElement("p");
        noteEl.className = "uploader-summary-meta uploader-review-feedback";
        noteEl.setAttribute("data-field", "reviewNote");
        noteEl.textContent =
          "Review feedback: " +
          (submission.reviewNote || "No rejection note was provided.");
        li.appendChild(noteEl);
      }

      return li;
    }

    function renderRecentSubmissions() {
      ensureDynamicContainers();
      if (!dynamicDom.listEl) {
        return;
      }

      clearElement(dynamicDom.listEl);

      const total = state.submissions.length;
      if (total === 0) {
        if (dynamicDom.listNote) {
          dynamicDom.listNote.hidden = true;
          dynamicDom.listNote.textContent = "";
        }
        setVisibleView("empty");
        return;
      }

      const recent = getRecentSubmissions(
        state.submissions,
        API_CONFIG.recentLimit,
      );
      const fragment = doc.createDocumentFragment();
      recent.forEach(function (item) {
        fragment.appendChild(buildRecentItem(item));
      });
      dynamicDom.listEl.appendChild(fragment);

      if (dynamicDom.listNote) {
        if (total > recent.length) {
          dynamicDom.listNote.textContent =
            "Showing the " +
            String(recent.length) +
            " most recent of " +
            String(total) +
            " submissions. Open My Submissions to view all.";
          dynamicDom.listNote.hidden = false;
        } else {
          dynamicDom.listNote.textContent = "";
          dynamicDom.listNote.hidden = true;
        }
      }

      setVisibleView("list");
    }

    async function loadDashboard() {
      if (state.isFetching) {
        return false;
      }

      ensureDynamicContainers();
      state.isFetching = true;
      state.hasLoaded = false;
      resetCountsToPlaceholder("pending");
      setVisibleView("loading");

      try {
        if (typeof fetchImpl !== "function") {
          throw new Error("Fetch API is unavailable in this browser.");
        }

        const response = await fetchImpl(API_CONFIG.submissionsEndpoint, {
          method: "GET",
          credentials: "same-origin",
          headers: {
            Accept: "application/json",
          },
        });

        const data = await parseJsonSafe(response);

        if (!response || !response.ok) {
          throw createHttpError(response, data);
        }

        if (!Array.isArray(data)) {
          throw new Error(
            "Unexpected response format while loading your submissions.",
          );
        }

        state.submissions = data.map(normalizeSubmission);
        state.hasLoaded = true;

        const counts = calculateSubmissionCounts(state.submissions);
        updateSummaryCounts(counts);
        renderRecentSubmissions();
        return true;
      } catch (error) {
        state.hasLoaded = false;
        const isAuthError = Boolean(error && error.status === 401);
        resetCountsToPlaceholder("unavailable");
        if (dynamicDom.errorMessage) {
          dynamicDom.errorMessage.textContent =
            error && typeof error.message === "string" && error.message.trim()
              ? error.message.trim()
              : "Unable to load your submissions right now. Please try again.";
        }
        setVisibleView("error", { isAuthError: isAuthError });
        return false;
      } finally {
        state.isFetching = false;
      }
    }

    function init() {
      ensureDynamicContainers();
      return loadDashboard();
    }

    return {
      init: init,
      loadDashboard: loadDashboard,
      getState: function () {
        return {
          submissions: state.submissions.slice(),
          isFetching: state.isFetching,
          hasLoaded: state.hasLoaded,
        };
      },
    };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      API_CONFIG: API_CONFIG,
      normalizeStatus: normalizeStatus,
      normalizeSubmission: normalizeSubmission,
      formatSubmissionDate: formatSubmissionDate,
      calculateSubmissionCounts: calculateSubmissionCounts,
      getRecentSubmissions: getRecentSubmissions,
      createUploaderDashboardController: createUploaderDashboardController,
    };
    return;
  }

  function startBrowserApp() {
    if (typeof document === "undefined") {
      return;
    }
    const isUploaderPage =
      typeof document.querySelector === "function" &&
      Boolean(document.querySelector(".uploader-dashboard-page"));
    if (!isUploaderPage) {
      return;
    }
    const fetchFn =
      typeof window !== "undefined" && typeof window.fetch === "function"
        ? window.fetch.bind(window)
        : typeof fetch === "function"
          ? fetch
          : null;
    const controller = createUploaderDashboardController(document, fetchFn);
    controller.init();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", startBrowserApp);
    } else {
      startBrowserApp();
    }
  }
})();
