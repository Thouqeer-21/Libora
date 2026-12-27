/* ==========================================================
   LIBORA - MY SUBMISSIONS
   - Verified backend endpoints:
     - GET    /api/books/my   (BookController.java)
     - PUT    /api/books/{id} (BookController.java; resets status to PENDING for non-ADMIN)
     - DELETE /api/books/{id} (BookController.java; returns 204 No Content)
   - Verified Book fields used: id, title, author, description,
     category, resourceUrl, status, reviewNote, createdAt (Book.java)
   ========================================================== */

(function () {
  "use strict";

  /**
   * Isolated API configuration.
   * Verified in repository:
   * - GET    /api/books/my   -> JSON array of Book entities ordered by id DESC
   * - PUT    /api/books/{id} -> JSON Book object (updated); resets status to PENDING for non-ADMIN
   * - DELETE /api/books/{id} -> 204 No Content
   */
  const API_CONFIG = Object.freeze({
    submissionsEndpoint: "/api/books/my",
    booksEndpoint: "/api/books",
    allowedStatuses: Object.freeze(["all", "pending", "approved", "rejected"]),
  });

  const STATUS_META = Object.freeze({
    pending: Object.freeze({
      label: "Pending",
      pillClass: "ms-pill-pending",
      cardClass: "is-pending",
    }),
    approved: Object.freeze({
      label: "Approved",
      pillClass: "ms-pill-approved",
      cardClass: "is-approved",
    }),
    rejected: Object.freeze({
      label: "Rejected",
      pillClass: "ms-pill-rejected",
      cardClass: "is-rejected",
    }),
    unknown: Object.freeze({
      label: "Unknown",
      pillClass: "ms-pill-neutral",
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

  /**
   * Normalizes a raw Book object returned by GET /api/books/my.
   * Only verified Book.java fields are mapped; missing values stay empty/null
   * rather than being fabricated.
   *
   * Verified fields (Book.java):
   *   id, title, author, description, category, resourceUrl,
   *   status, reviewNote, createdAt
   */
  function normalizeSubmission(raw) {
    const source = raw && typeof raw === "object" ? raw : {};
    const statusKey = normalizeStatus(source.status);
    const rawStatusText = readTrimmedString(source.status);

    return {
      id: source.id !== undefined && source.id !== null ? source.id : null,
      title: readTrimmedString(source.title),
      author: readTrimmedString(source.author),
      description: readTrimmedString(source.description),
      category: readTrimmedString(source.category),
      resourceUrl: readTrimmedString(source.resourceUrl),
      statusKey: statusKey,
      statusLabel:
        statusKey !== "unknown"
          ? STATUS_META[statusKey].label
          : rawStatusText || "Unknown",
      reviewNote: readTrimmedString(source.reviewNote),
      createdAt:
        source.createdAt !== undefined && source.createdAt !== null
          ? source.createdAt
          : null,
    };
  }

  /**
   * Formats Book.createdAt safely.
   * - Spring Boot default Jackson serializes LocalDateTime as an ISO-8601 string.
   * - Defensive fallback also handles numeric arrays [y, m, d, h, min, s] in case
   *   timestamp serialization format changes.
   */
  function formatSubmissionDate(rawDate) {
    if (rawDate === null || rawDate === undefined || rawDate === "") {
      return "—";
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
    } else {
      return "—";
    }

    if (!parsed || Number.isNaN(parsed.getTime())) {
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

  function filterSubmissions(submissions, query, statusFilter) {
    const normalizedQuery = readTrimmedString(query).toLowerCase();
    const normalizedFilter = normalizeStatusFilter(statusFilter);

    return submissions.filter(function (item) {
      const matchesStatus =
        normalizedFilter === "all" || item.statusKey === normalizedFilter;
      if (!matchesStatus) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const titleMatch = item.title.toLowerCase().includes(normalizedQuery);
      const authorMatch = item.author.toLowerCase().includes(normalizedQuery);
      return titleMatch || authorMatch;
    });
  }

  function normalizeStatusFilter(rawFilter) {
    const cleaned = readTrimmedString(rawFilter).toLowerCase();
    if (API_CONFIG.allowedStatuses.indexOf(cleaned) !== -1) {
      return cleaned;
    }
    return "all";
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
      return "Authentication required. Please log in to view your submissions.";
    }
    if (response && response.status === 403) {
      return "You do not have permission to view these submissions.";
    }
    if (response && typeof response.status === "number") {
      return "Unable to load submissions (HTTP " + response.status + ").";
    }
    return "Unable to load submissions right now. Please try again.";
  }

  function createHttpError(response, data) {
    const error = new Error(extractErrorMessage(response, data));
    error.status =
      response && typeof response.status === "number" ? response.status : null;
    return error;
  }

  function createMySubmissionsController(doc, fetchImpl) {
    const dom = {
      filterForm: doc.getElementById("submissionsFilterForm"),
      searchInput: doc.getElementById("submissionSearchInput"),
      filterButtons: Array.prototype.slice.call(
        doc.querySelectorAll(".ms-filter-btn[data-status]"),
      ),
      resultsCount: doc.getElementById("submissionsCount"),
      loadingState: doc.getElementById("submissionsLoadingState"),
      emptyState: doc.getElementById("submissionsEmptyState"),
      emptyMessage: doc.getElementById("submissionsEmptyMessage"),
      errorState: doc.getElementById("submissionsErrorState"),
      errorMessage: doc.getElementById("submissionsErrorMessage"),
      loginLink: doc.getElementById("submissionsLoginLink"),
      retryBtn: doc.getElementById("retrySubmissionsBtn"),
      actionStatus: doc.getElementById("submissionsActionStatus"),
      listHeading: doc.getElementById("submissionsListHeading"),
      submissionsList: doc.getElementById("submissionsList"),
      editModal: doc.getElementById("editSubmissionModal"),
      editForm: doc.getElementById("editSubmissionForm"),
      editTitle: doc.getElementById("editSubmissionTitle"),
      editAuthor: doc.getElementById("editSubmissionAuthor"),
      editCategory: doc.getElementById("editSubmissionCategory"),
      editResourceUrl: doc.getElementById("editSubmissionResourceUrl"),
      editDescription: doc.getElementById("editSubmissionDescription"),
      editTitleError: doc.getElementById("editSubmissionTitleError"),
      editAuthorError: doc.getElementById("editSubmissionAuthorError"),
      editCategoryError: doc.getElementById("editSubmissionCategoryError"),
      editResourceUrlError: doc.getElementById("editSubmissionResourceUrlError"),
      editModalStatus: doc.getElementById("editModalStatus"),
      closeEditModalBtn: doc.getElementById("closeEditModalBtn"),
      cancelEditModalBtn: doc.getElementById("cancelEditModalBtn"),
      saveEditModalBtn: doc.getElementById("saveEditModalBtn"),
      deleteModal: doc.getElementById("deleteSubmissionModal"),
      deleteTarget: doc.getElementById("deleteSubmissionTarget"),
      deleteModalStatus: doc.getElementById("deleteModalStatus"),
      closeDeleteModalBtn: doc.getElementById("closeDeleteModalBtn"),
      cancelDeleteModalBtn: doc.getElementById("cancelDeleteModalBtn"),
      confirmDeleteModalBtn: doc.getElementById("confirmDeleteModalBtn"),
    };

    const state = {
      submissions: [],
      searchQuery: "",
      statusFilter: "all",
      isFetching: false,
      hasLoaded: false,
      isSaving: false,
      isDeleting: false,
      activeEditSubmission: null,
      activeDeleteSubmission: null,
      lastFocusedTrigger: null,
    };

    let cardIndex = 0;

    function buildBookUrl(id) {
      return API_CONFIG.booksEndpoint + "/" + encodeURIComponent(String(id));
    }

    function showActionStatus(message, type) {
      if (!dom.actionStatus) {
        return;
      }
      dom.actionStatus.textContent = message;
      dom.actionStatus.className =
        "ms-action-status " + (type === "error" ? "is-error" : "is-success");
      dom.actionStatus.setAttribute(
        "role",
        type === "error" ? "alert" : "status",
      );
      dom.actionStatus.hidden = false;
    }

    function hideActionStatus() {
      if (!dom.actionStatus) {
        return;
      }
      dom.actionStatus.hidden = true;
      dom.actionStatus.textContent = "";
      dom.actionStatus.className = "ms-action-status";
    }

    function showModalStatus(element, message, type) {
      if (!element) {
        return;
      }
      element.textContent = message;
      element.className =
        "ms-modal-status" +
        (type === "error"
          ? " is-error"
          : type === "success"
            ? " is-success"
            : "");
      element.setAttribute("role", type === "error" ? "alert" : "status");
      element.hidden = false;
    }

    function hideModalStatus(element) {
      if (!element) {
        return;
      }
      element.hidden = true;
      element.textContent = "";
      element.className = "ms-modal-status";
    }

    function clearEditFieldErrors() {
      const pairs = [
        [dom.editTitle, dom.editTitleError],
        [dom.editAuthor, dom.editAuthorError],
        [dom.editCategory, dom.editCategoryError],
        [dom.editResourceUrl, dom.editResourceUrlError],
      ];
      pairs.forEach(function (pair) {
        if (pair[0]) {
          pair[0].classList.remove("ms-input-invalid");
          pair[0].removeAttribute("aria-invalid");
        }
        if (pair[1]) {
          pair[1].textContent = "";
        }
      });
    }

    function setFieldError(inputEl, errorEl, message) {
      if (inputEl) {
        inputEl.classList.add("ms-input-invalid");
        inputEl.setAttribute("aria-invalid", "true");
      }
      if (errorEl) {
        errorEl.textContent = message;
      }
    }

    function ensureCategoryOption(categoryValue) {
      if (!dom.editCategory || !categoryValue) {
        return;
      }
      const existing = Array.prototype.some.call(
        dom.editCategory.options,
        function (opt) {
          return opt.value === categoryValue;
        },
      );
      if (!existing) {
        const option = doc.createElement("option");
        option.value = categoryValue;
        option.textContent = categoryValue;
        dom.editCategory.appendChild(option);
      }
    }

    function setBodyModalOpen(isOpen) {
      if (doc && doc.body && doc.body.classList) {
        doc.body.classList.toggle("modal-open", isOpen);
      }
    }

    function resetModalsOnInit() {
      if (dom.editModal) {
        dom.editModal.hidden = true;
      }
      if (dom.deleteModal) {
        dom.deleteModal.hidden = true;
      }
      hideModalStatus(dom.editModalStatus);
      hideModalStatus(dom.deleteModalStatus);
      clearEditFieldErrors();
      if (dom.cancelEditModalBtn) {
        dom.cancelEditModalBtn.disabled = false;
      }
      if (dom.saveEditModalBtn) {
        dom.saveEditModalBtn.disabled = false;
      }
      if (dom.cancelDeleteModalBtn) {
        dom.cancelDeleteModalBtn.disabled = false;
      }
      if (dom.confirmDeleteModalBtn) {
        dom.confirmDeleteModalBtn.disabled = false;
      }
      setBodyModalOpen(false);
    }

    function restoreFocus(fallbackEl) {
      const target = state.lastFocusedTrigger;
      state.lastFocusedTrigger = null;
      if (
        target &&
        doc.body &&
        typeof doc.body.contains === "function" &&
        doc.body.contains(target) &&
        !target.disabled &&
        typeof target.focus === "function"
      ) {
        target.focus();
        return;
      }
      if (fallbackEl && typeof fallbackEl.focus === "function") {
        fallbackEl.focus();
      }
    }

    function setEditBusy(busy) {
      state.isSaving = busy;
      if (dom.saveEditModalBtn) {
        dom.saveEditModalBtn.disabled = busy;
        dom.saveEditModalBtn.textContent = busy ? "Saving..." : "Save Changes";
      }
      if (dom.cancelEditModalBtn) {
        dom.cancelEditModalBtn.disabled = busy;
      }
      if (dom.closeEditModalBtn) {
        dom.closeEditModalBtn.disabled = busy;
      }
      if (dom.editTitle) {
        dom.editTitle.disabled = busy;
      }
      if (dom.editAuthor) {
        dom.editAuthor.disabled = busy;
      }
      if (dom.editCategory) {
        dom.editCategory.disabled = busy;
      }
      if (dom.editResourceUrl) {
        dom.editResourceUrl.disabled = busy;
      }
      if (dom.editDescription) {
        dom.editDescription.disabled = busy;
      }
    }

    function setDeleteBusy(busy) {
      state.isDeleting = busy;
      if (dom.confirmDeleteModalBtn) {
        dom.confirmDeleteModalBtn.disabled = busy;
        dom.confirmDeleteModalBtn.textContent = busy
          ? "Deleting..."
          : "Delete Submission";
      }
      if (dom.cancelDeleteModalBtn) {
        dom.cancelDeleteModalBtn.disabled = busy;
      }
      if (dom.closeDeleteModalBtn) {
        dom.closeDeleteModalBtn.disabled = busy;
      }
    }

    function openEditModal(submission, triggerEl) {
      if (!dom.editModal || submission.id === null || state.isSaving || state.isDeleting) {
        return;
      }
      state.activeEditSubmission = submission;
      state.lastFocusedTrigger = triggerEl || doc.activeElement;

      clearEditFieldErrors();
      hideModalStatus(dom.editModalStatus);
      setEditBusy(false);

      if (dom.editTitle) {
        dom.editTitle.value = submission.title || "";
      }
      if (dom.editAuthor) {
        dom.editAuthor.value = submission.author || "";
      }
      if (dom.editCategory) {
        ensureCategoryOption(submission.category);
        dom.editCategory.value = submission.category || "";
      }
      if (dom.editResourceUrl) {
        dom.editResourceUrl.value = submission.resourceUrl || "";
      }
      if (dom.editDescription) {
        dom.editDescription.value = submission.description || "";
      }

      dom.editModal.hidden = false;
      setBodyModalOpen(true);
      if (dom.editTitle && typeof dom.editTitle.focus === "function") {
        dom.editTitle.focus();
      }
    }

    function closeEditModal(skipFocusRestore) {
      if (state.isSaving || !dom.editModal) {
        return;
      }
      dom.editModal.hidden = true;
      setBodyModalOpen(false);
      state.activeEditSubmission = null;
      clearEditFieldErrors();
      hideModalStatus(dom.editModalStatus);
      if (!skipFocusRestore) {
        restoreFocus(dom.listHeading);
      } else {
        state.lastFocusedTrigger = null;
      }
    }

    function openDeleteModal(submission, triggerEl) {
      if (!dom.deleteModal || submission.id === null || state.isSaving || state.isDeleting) {
        return;
      }
      state.activeDeleteSubmission = submission;
      state.lastFocusedTrigger = triggerEl || doc.activeElement;

      hideModalStatus(dom.deleteModalStatus);
      setDeleteBusy(false);

      if (dom.deleteTarget) {
        dom.deleteTarget.textContent = submission.title || "this submission";
      }

      dom.deleteModal.hidden = false;
      setBodyModalOpen(true);
      if (
        dom.cancelDeleteModalBtn &&
        typeof dom.cancelDeleteModalBtn.focus === "function"
      ) {
        dom.cancelDeleteModalBtn.focus();
      }
    }

    function closeDeleteModal(skipFocusRestore) {
      if (state.isDeleting || !dom.deleteModal) {
        return;
      }
      dom.deleteModal.hidden = true;
      setBodyModalOpen(false);
      state.activeDeleteSubmission = null;
      hideModalStatus(dom.deleteModalStatus);
      if (!skipFocusRestore) {
        restoreFocus(dom.listHeading);
      } else {
        state.lastFocusedTrigger = null;
      }
    }

    function validateEditPayload() {
      clearEditFieldErrors();

      const payload = {
        title: dom.editTitle ? readTrimmedString(dom.editTitle.value) : "",
        author: dom.editAuthor ? readTrimmedString(dom.editAuthor.value) : "",
        category: dom.editCategory
          ? readTrimmedString(dom.editCategory.value)
          : "",
        resourceUrl: dom.editResourceUrl
          ? readTrimmedString(dom.editResourceUrl.value)
          : "",
        description: dom.editDescription
          ? readTrimmedString(dom.editDescription.value)
          : "",
      };

      let firstInvalid = null;

      if (!payload.title) {
        setFieldError(dom.editTitle, dom.editTitleError, "Book title is required.");
        firstInvalid = firstInvalid || dom.editTitle;
      }
      if (!payload.author) {
        setFieldError(dom.editAuthor, dom.editAuthorError, "Author name is required.");
        firstInvalid = firstInvalid || dom.editAuthor;
      }
      if (!payload.category) {
        setFieldError(dom.editCategory, dom.editCategoryError, "Category is required.");
        firstInvalid = firstInvalid || dom.editCategory;
      }
      if (!payload.resourceUrl) {
        setFieldError(
          dom.editResourceUrl,
          dom.editResourceUrlError,
          "Resource URL is required.",
        );
        firstInvalid = firstInvalid || dom.editResourceUrl;
      } else if (!/^(https?:\/\/|\/)/i.test(payload.resourceUrl)) {
        setFieldError(
          dom.editResourceUrl,
          dom.editResourceUrlError,
          "Enter a valid http(s) URL or a local /uploads/ path.",
        );
        firstInvalid = firstInvalid || dom.editResourceUrl;
      }

      if (firstInvalid) {
        if (typeof firstInvalid.focus === "function") {
          firstInvalid.focus();
        }
        return null;
      }

      return payload;
    }

    async function handleEditSubmit(event) {
      if (event && typeof event.preventDefault === "function") {
        event.preventDefault();
      }
      if (state.isSaving || !state.activeEditSubmission) {
        return;
      }

      const payload = validateEditPayload();
      if (!payload) {
        return;
      }

      const targetId = state.activeEditSubmission.id;
      setEditBusy(true);
      showModalStatus(dom.editModalStatus, "Saving changes...", "loading");

      try {
        if (typeof fetchImpl !== "function") {
          throw new Error("Fetch API is unavailable in this browser.");
        }

        const response = await fetchImpl(buildBookUrl(targetId), {
          method: "PUT",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        });

        const data = await parseJsonSafe(response);
        if (!response || !response.ok) {
          throw createHttpError(response, data);
        }

        const updated = normalizeSubmission(data);
        setEditBusy(false);
        closeEditModal(true);

        showActionStatus(
          'Updated "' +
            (updated.title || payload.title) +
            '". Review status is now ' +
            updated.statusLabel +
            ".",
          "success",
        );

        await loadSubmissions({ preserveActionStatus: true });
      } catch (error) {
        setEditBusy(false);
        showModalStatus(
          dom.editModalStatus,
          error && typeof error.message === "string" && error.message.trim()
            ? error.message.trim()
            : "Failed to save changes. Please try again.",
          "error",
        );
      }
    }

    async function handleConfirmDelete() {
      if (state.isDeleting || !state.activeDeleteSubmission) {
        return;
      }

      const target = state.activeDeleteSubmission;
      setDeleteBusy(true);
      showModalStatus(dom.deleteModalStatus, "Deleting submission...", "loading");

      try {
        if (typeof fetchImpl !== "function") {
          throw new Error("Fetch API is unavailable in this browser.");
        }

        const response = await fetchImpl(buildBookUrl(target.id), {
          method: "DELETE",
          credentials: "same-origin",
          headers: {
            Accept: "application/json",
          },
        });

        const data = response && response.status === 204
          ? null
          : await parseJsonSafe(response);

        if (!response || !response.ok) {
          throw createHttpError(response, data);
        }

        setDeleteBusy(false);
        closeDeleteModal(true);

        showActionStatus(
          'Deleted "' + (target.title || "submission") + '" successfully.',
          "success",
        );

        await loadSubmissions({ preserveActionStatus: true });
        if (dom.resultsCount && typeof dom.resultsCount.focus === "function") {
          dom.resultsCount.focus();
        }
      } catch (error) {
        setDeleteBusy(false);
        showModalStatus(
          dom.deleteModalStatus,
          error && typeof error.message === "string" && error.message.trim()
            ? error.message.trim()
            : "Failed to delete submission. Please try again.",
          "error",
        );
      }
    }

    function setActiveStatusButton(activeStatus) {
      dom.filterButtons.forEach(function (button) {
        const btnStatus = normalizeStatusFilter(button.getAttribute("data-status"));
        const isActive = btnStatus === activeStatus;
        button.classList.toggle("is-active", isActive);
        button.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
    }

    function setVisibleView(view, options) {
      const isAuthError = Boolean(
        view === "error" && options && options.isAuthError,
      );

      if (dom.loadingState) {
        dom.loadingState.hidden = view !== "loading";
      }
      if (dom.emptyState) {
        dom.emptyState.hidden = view !== "empty";
      }
      if (dom.errorState) {
        dom.errorState.hidden = view !== "error";
      }
      if (dom.submissionsList) {
        dom.submissionsList.hidden = view !== "list";
      }
      if (dom.loginLink) {
        dom.loginLink.hidden = !isAuthError;
      }
      if (dom.retryBtn) {
        const showRetry = view === "error" && !isAuthError;
        dom.retryBtn.disabled = !showRetry;
        dom.retryBtn.hidden = !showRetry;
      }
    }

    function updateResultsCount(filteredCount, totalCount) {
      if (!dom.resultsCount) {
        return;
      }

      if (!state.hasLoaded) {
        dom.resultsCount.setAttribute("data-placeholder", "true");
        dom.resultsCount.textContent = state.isFetching
          ? "Loading submissions..."
          : "Showing — submissions";
        return;
      }

      dom.resultsCount.removeAttribute("data-placeholder");
      const noun = totalCount === 1 ? "submission" : "submissions";
      const hasActiveFilter =
        Boolean(readTrimmedString(state.searchQuery)) ||
        state.statusFilter !== "all";

      if (hasActiveFilter && filteredCount !== totalCount) {
        dom.resultsCount.textContent =
          "Showing " + filteredCount + " of " + totalCount + " " + noun;
        return;
      }

      dom.resultsCount.textContent = "Showing " + filteredCount + " " + noun;
    }

    function createMetaItem(label, value) {
      const item = doc.createElement("div");
      item.className = "ms-meta-item";

      const dt = doc.createElement("dt");
      dt.textContent = label;

      const dd = doc.createElement("dd");
      dd.textContent = value || "—";

      item.appendChild(dt);
      item.appendChild(dd);
      return item;
    }

    function createActionButton(
      label,
      className,
      action,
      controlsId,
      hintId,
      disabled,
      onClick,
    ) {
      const button = doc.createElement("button");
      button.type = "button";
      button.className = className;
      button.setAttribute("data-action", action);
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-controls", controlsId);
      button.setAttribute("aria-describedby", hintId);
      button.disabled = Boolean(disabled);
      button.textContent = label;
      if (!disabled && typeof onClick === "function") {
        button.addEventListener("click", function () {
          onClick(button);
        });
      }
      return button;
    }

    function buildSubmissionItem(submission) {
      cardIndex += 1;
      const suffix =
        submission.id !== null
          ? String(submission.id) + "-" + String(cardIndex)
          : "row-" + String(cardIndex);
      const statusMeta = STATUS_META[submission.statusKey] || STATUS_META.unknown;

      const li = doc.createElement("li");
      li.className = "ms-submission-item";
      if (submission.id !== null) {
        li.setAttribute("data-submission-id", String(submission.id));
      }

      const article = doc.createElement("article");
      article.className = statusMeta.cardClass
        ? "ms-submission-card " + statusMeta.cardClass
        : "ms-submission-card";

      const titleId = "submissionTitle-" + suffix;
      article.setAttribute("aria-labelledby", titleId);

      // Card Top: Title + Status Pill
      const cardTop = doc.createElement("div");
      cardTop.className = "ms-card-top";

      const titleGroup = doc.createElement("div");
      titleGroup.className = "ms-card-title-group";

      const cardLabel = doc.createElement("p");
      cardLabel.className = "ms-card-label";
      cardLabel.textContent = "Title";

      const heading = doc.createElement("h3");
      heading.id = titleId;
      heading.className = "ms-submission-title";
      heading.textContent = submission.title || "Untitled Resource";

      titleGroup.appendChild(cardLabel);
      titleGroup.appendChild(heading);

      const statusPill = doc.createElement("span");
      statusPill.className = "ms-status-pill " + statusMeta.pillClass;
      statusPill.textContent = submission.statusLabel;

      cardTop.appendChild(titleGroup);
      cardTop.appendChild(statusPill);
      article.appendChild(cardTop);

      // Metadata Grid: Author, Category, Status, Submission Date
      const metaGrid = doc.createElement("dl");
      metaGrid.className = "ms-meta-grid";
      metaGrid.appendChild(createMetaItem("Author", submission.author || "—"));
      metaGrid.appendChild(createMetaItem("Category", submission.category || "—"));
      metaGrid.appendChild(createMetaItem("Status", submission.statusLabel));
      metaGrid.appendChild(
        createMetaItem("Submission Date", formatSubmissionDate(submission.createdAt)),
      );
      article.appendChild(metaGrid);

      // Rejection Feedback (reviewNote): shown when rejected or when a note exists
      if (submission.statusKey === "rejected" || submission.reviewNote) {
        const noteSection = doc.createElement("section");
        noteSection.className = "ms-review-note";
        noteSection.setAttribute("data-field", "reviewNote");

        const noteHeadingId = "reviewNoteHeading-" + suffix;
        noteSection.setAttribute("aria-labelledby", noteHeadingId);

        const noteHeader = doc.createElement("div");
        noteHeader.className = "ms-review-note-header";

        const noteHeading = doc.createElement("h4");
        noteHeading.id = noteHeadingId;
        noteHeading.textContent = "Rejection Feedback";

        noteHeader.appendChild(noteHeading);
        noteSection.appendChild(noteHeader);

        const noteText = doc.createElement("p");
        noteText.className = "ms-review-note-text";
        noteText.textContent =
          submission.reviewNote || "No rejection note was provided.";

        noteSection.appendChild(noteText);
        article.appendChild(noteSection);
      }

      // Card Footer: Edit/Delete actions
      const footer = doc.createElement("div");
      footer.className = "ms-card-footer";

      const hintId = "cardActionsHint-" + suffix;
      const hint = doc.createElement("p");
      hint.id = hintId;
      hint.className = "ms-actions-hint";
      hint.textContent =
        submission.id !== null
          ? "Editing resets review status to Pending."
          : "Actions unavailable for this record.";

      const actions = doc.createElement("div");
      actions.className = "ms-card-actions";
      actions.appendChild(
        createActionButton(
          "Edit",
          "ms-btn ms-btn-secondary ms-btn-sm",
          "edit",
          "editSubmissionModal",
          hintId,
          submission.id === null,
          function (button) {
            openEditModal(submission, button);
          },
        ),
      );
      actions.appendChild(
        createActionButton(
          "Delete",
          "ms-btn ms-btn-danger-outline ms-btn-sm",
          "delete",
          "deleteSubmissionModal",
          hintId,
          submission.id === null,
          function (button) {
            openDeleteModal(submission, button);
          },
        ),
      );

      footer.appendChild(hint);
      footer.appendChild(actions);
      article.appendChild(footer);

      li.appendChild(article);
      return li;
    }

    function renderSubmissions() {
      if (!state.hasLoaded || !dom.submissionsList) {
        return;
      }

      const totalCount = state.submissions.length;
      const filtered = filterSubmissions(
        state.submissions,
        state.searchQuery,
        state.statusFilter,
      );

      updateResultsCount(filtered.length, totalCount);
      clearElement(dom.submissionsList);

      if (filtered.length === 0) {
        if (dom.emptyMessage) {
          dom.emptyMessage.textContent =
            totalCount === 0
              ? "You have not submitted any resources yet. Upload a new resource to track its review status here."
              : "No submissions match your current search or status filter. Try adjusting your search or selecting a different status.";
        }
        setVisibleView("empty");
        return;
      }

      const fragment = doc.createDocumentFragment();
      filtered.forEach(function (submission) {
        fragment.appendChild(buildSubmissionItem(submission));
      });
      dom.submissionsList.appendChild(fragment);
      setVisibleView("list");
    }

    async function loadSubmissions(options) {
      if (state.isFetching) {
        return false;
      }

      if (!options || !options.preserveActionStatus) {
        hideActionStatus();
      }

      state.isFetching = true;
      state.hasLoaded = false;
      updateResultsCount(0, 0);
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
            "Unexpected response format while loading submissions.",
          );
        }

        state.submissions = data.map(normalizeSubmission);
        state.hasLoaded = true;
        renderSubmissions();
        return true;
      } catch (error) {
        state.hasLoaded = false;
        const isAuthError = Boolean(error && error.status === 401);
        if (dom.errorMessage) {
          dom.errorMessage.textContent =
            error && typeof error.message === "string" && error.message.trim()
              ? error.message.trim()
              : "Unable to load submissions right now. Please try again.";
        }
        setVisibleView("error", { isAuthError: isAuthError });
        return false;
      } finally {
        state.isFetching = false;
        updateResultsCount(
          state.hasLoaded
            ? filterSubmissions(
                state.submissions,
                state.searchQuery,
                state.statusFilter,
              ).length
            : 0,
          state.submissions.length,
        );
      }
    }

    function bindEvents() {
      if (dom.filterForm) {
        dom.filterForm.addEventListener("submit", function (event) {
          event.preventDefault();
          if (dom.searchInput) {
            state.searchQuery = dom.searchInput.value || "";
          }
          renderSubmissions();
        });
      }

      if (dom.searchInput) {
        dom.searchInput.addEventListener("input", function () {
          state.searchQuery = dom.searchInput.value || "";
          renderSubmissions();
        });
      }

      dom.filterButtons.forEach(function (button) {
        button.addEventListener("click", function () {
          const nextStatus = normalizeStatusFilter(
            button.getAttribute("data-status"),
          );
          state.statusFilter = nextStatus;
          setActiveStatusButton(nextStatus);
          renderSubmissions();
        });
      });

      if (dom.retryBtn) {
        dom.retryBtn.addEventListener("click", function () {
          loadSubmissions();
        });
      }

      if (dom.editForm) {
        dom.editForm.addEventListener("submit", handleEditSubmit);
      }
      if (dom.closeEditModalBtn) {
        dom.closeEditModalBtn.addEventListener("click", function () {
          closeEditModal(false);
        });
      }
      if (dom.cancelEditModalBtn) {
        dom.cancelEditModalBtn.addEventListener("click", function () {
          closeEditModal(false);
        });
      }
      if (dom.editModal) {
        dom.editModal.addEventListener("click", function (event) {
          if (event.target === dom.editModal) {
            closeEditModal(false);
          }
        });
      }

      if (dom.closeDeleteModalBtn) {
        dom.closeDeleteModalBtn.addEventListener("click", function () {
          closeDeleteModal(false);
        });
      }
      if (dom.cancelDeleteModalBtn) {
        dom.cancelDeleteModalBtn.addEventListener("click", function () {
          closeDeleteModal(false);
        });
      }
      if (dom.confirmDeleteModalBtn) {
        dom.confirmDeleteModalBtn.addEventListener("click", handleConfirmDelete);
      }
      if (dom.deleteModal) {
        dom.deleteModal.addEventListener("click", function (event) {
          if (event.target === dom.deleteModal) {
            closeDeleteModal(false);
          }
        });
      }

      if (doc && typeof doc.addEventListener === "function") {
        doc.addEventListener("keydown", function (event) {
          if (event.key !== "Escape") {
            return;
          }
          if (dom.editModal && !dom.editModal.hidden) {
            closeEditModal(false);
          } else if (dom.deleteModal && !dom.deleteModal.hidden) {
            closeDeleteModal(false);
          }
        });
      }
    }

    function init() {
      resetModalsOnInit();
      setActiveStatusButton(state.statusFilter);
      bindEvents();
      return loadSubmissions();
    }

    return {
      init: init,
      loadSubmissions: loadSubmissions,
      renderSubmissions: renderSubmissions,
      getState: function () {
        return {
          submissions: state.submissions.slice(),
          searchQuery: state.searchQuery,
          statusFilter: state.statusFilter,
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
      filterSubmissions: filterSubmissions,
      createMySubmissionsController: createMySubmissionsController,
    };
    return;
  }

  function startBrowserApp() {
    if (
      typeof document === "undefined" ||
      !document.getElementById("submissionsList")
    ) {
      return;
    }
    const fetchFn =
      typeof window !== "undefined" && typeof window.fetch === "function"
        ? window.fetch.bind(window)
        : typeof fetch === "function"
          ? fetch
          : null;
    const controller = createMySubmissionsController(document, fetchFn);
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
