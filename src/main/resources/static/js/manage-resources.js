(function () {
  const BOOKS_API = {
    all: "/api/books/all",
    pending: "/api/books/pending",
    byId: function (id) {
      return "/api/books/" + encodeURIComponent(String(id));
    },
    approve: function (id) {
      return "/api/books/" + encodeURIComponent(String(id)) + "/approve";
    },
    reject: function (id) {
      return "/api/books/" + encodeURIComponent(String(id)) + "/reject";
    },
  };

  // Filter & table DOM references
  const searchInput = document.getElementById("searchInput");
  const branchFilter = document.getElementById("branchFilter");
  const statusFilter = document.getElementById("statusFilter");
  const clearFiltersBtn = document.getElementById("clearFiltersBtn");
  const refreshCatalogBtn = document.getElementById("refreshCatalogBtn");
  const emptyResetBtn = document.getElementById("emptyResetBtn");
  const resultsCount = document.getElementById("resultsCount");
  const actionStatus = document.getElementById("actionStatus");
  const catalogLoadingState = document.getElementById("catalogLoadingState");
  const catalogErrorState = document.getElementById("catalogErrorState");
  const catalogErrorMessage = document.getElementById("catalogErrorMessage");
  const retryCatalogBtn = document.getElementById("retryCatalogBtn");
  const tableWrapper = document.getElementById("tableWrapper");
  const tableBody = document.getElementById("resourceTableBody");
  const emptyState = document.getElementById("emptyState");
  const emptyStateTitle = document.getElementById("emptyStateTitle");
  const emptyStateText = document.getElementById("emptyStateText");

  // Edit modal DOM references
  const editModal = document.getElementById("editModal");
  const editForm = document.getElementById("editResourceForm");
  const editResourceId = document.getElementById("editResourceId");
  const editTitle = document.getElementById("editTitle");
  const editDescription = document.getElementById("editDescription");
  const editBranch = document.getElementById("editBranch");
  const editAuthor = document.getElementById("editAuthor");
  const editUrl = document.getElementById("editUrl");
  const editTitleError = document.getElementById("editTitleError");
  const editBranchError = document.getElementById("editBranchError");
  const editAuthorError = document.getElementById("editAuthorError");
  const editUrlError = document.getElementById("editUrlError");
  const editModalStatus = document.getElementById("editModalStatus");
  const closeEditModalBtn = document.getElementById("closeEditModalBtn");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const saveEditBtn = document.getElementById("saveEditBtn");

  // Delete modal DOM references
  const deleteModal = document.getElementById("deleteModal");
  const deleteResourceTitle = document.getElementById("deleteResourceTitle");
  const deleteModalStatus = document.getElementById("deleteModalStatus");
  const closeDeleteModalBtn = document.getElementById("closeDeleteModalBtn");
  const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");

  // Pending Requests DOM references
  const pendingCountBadge = document.getElementById("pendingCountBadge");
  const refreshPendingBtn = document.getElementById("refreshPendingBtn");
  const pendingStatus = document.getElementById("pendingStatus");
  const pendingLoadingState = document.getElementById("pendingLoadingState");
  const pendingErrorState = document.getElementById("pendingErrorState");
  const pendingErrorMessage = document.getElementById("pendingErrorMessage");
  const retryPendingBtn = document.getElementById("retryPendingBtn");
  const pendingEmptyState = document.getElementById("pendingEmptyState");
  const pendingList = document.getElementById("pendingList");

  let allResources = [];
  let pendingBooks = [];
  const processingPendingIds = new Set();
  let isFetchingCatalog = false;
  let isFetchingPending = false;
  let hasLoadedCatalog = false;
  let isSavingEdit = false;
  let isDeletingResource = false;
  let pendingDeleteId = null;
  let lastFocusedElement = null;

  function normalizeStatus(rawStatus) {
    if (rawStatus === null || rawStatus === undefined) {
      // Matches BookRepository visibility rule: NULL status is treated as approved.
      return "APPROVED";
    }
    const upper = String(rawStatus).trim().toUpperCase();
    if (!upper) {
      return "APPROVED";
    }
    return upper;
  }

  function getStatusBadgeClass(status) {
    if (status === "APPROVED") {
      return "status-badge status-approved";
    }
    if (status === "REJECTED") {
      return "status-badge status-rejected";
    }
    return "status-badge";
  }

  function resolveSafeResourceUrl(rawUrl) {
    if (typeof rawUrl !== "string") {
      return null;
    }

    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.startsWith("//")) {
      return null;
    }

    try {
      const parsed = new URL(trimmed, window.location.origin);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
      }
      return parsed.href;
    } catch {
      return null;
    }
  }

  function isValidResourceUrlInput(rawUrl) {
    if (!rawUrl || rawUrl.startsWith("//")) {
      return false;
    }
    return /^https?:\/\/.+/i.test(rawUrl) || /^\/uploads\/[^\s]+$/.test(rawUrl) || /^\/[^\s]+$/.test(rawUrl);
  }

  function formatUploadDate(rawDate) {
    if (!rawDate) {
      return "—";
    }
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) {
      return String(rawDate);
    }
    return parsed.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function showActionStatus(type, message) {
    if (!message) {
      actionStatus.className = "action-status";
      actionStatus.textContent = "";
      return;
    }
    actionStatus.textContent = message;
    actionStatus.className = "action-status is-visible " + type;
  }

  function showPendingStatus(type, message) {
    if (!message) {
      pendingStatus.className = "action-status pending-status";
      pendingStatus.textContent = "";
      return;
    }
    pendingStatus.textContent = message;
    pendingStatus.className =
      "action-status pending-status is-visible " + type;
  }

  function updatePendingCountBadge(count) {
    pendingCountBadge.textContent = String(count) + " Pending";
  }

  async function parseApiResponse(response) {
    const data =
      response.status === 204
        ? null
        : await response.json().catch(function () {
            return null;
          });

    if (!response.ok) {
      const message =
        data && typeof data.message === "string" && data.message.trim()
          ? data.message.trim()
          : "Request failed with status " + response.status + ".";
      throw new Error(message);
    }

    return data;
  }

  function ensureSelectOption(selectEl, value) {
    if (!selectEl || !value) {
      return;
    }
    const exists = Array.prototype.some.call(selectEl.options, function (opt) {
      return opt.value === value;
    });
    if (!exists) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      selectEl.appendChild(option);
    }
  }

  function syncCategoryFilterOptions(books) {
    books.forEach(function (book) {
      if (book && typeof book.category === "string" && book.category.trim()) {
        ensureSelectOption(branchFilter, book.category.trim());
      }
    });
  }

  function getFilteredResources() {
    const query = searchInput.value.trim().toLowerCase();
    const selectedCategory = branchFilter.value.trim().toLowerCase();
    const selectedStatus = statusFilter.value.trim().toUpperCase();

    return allResources.filter(function (item) {
      const title = typeof item.title === "string" ? item.title.toLowerCase() : "";
      const author = typeof item.author === "string" ? item.author.toLowerCase() : "";
      const category =
        typeof item.category === "string" ? item.category.trim().toLowerCase() : "";
      const status = normalizeStatus(item.status);

      const matchesQuery =
        !query || title.includes(query) || author.includes(query);
      const matchesCategory = !selectedCategory || category === selectedCategory;
      const matchesStatus = !selectedStatus || status === selectedStatus;

      return matchesQuery && matchesCategory && matchesStatus;
    });
  }

  function createActionButton(label, className, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
  }

  function renderResources() {
    if (!hasLoadedCatalog) {
      return;
    }

    const filtered = getFilteredResources();
    const total = allResources.length;

    resultsCount.textContent =
      "Showing " +
      filtered.length +
      " of " +
      total +
      (total === 1 ? " resource" : " resources");

    tableBody.textContent = "";

    if (filtered.length === 0) {
      tableWrapper.hidden = true;
      emptyState.hidden = false;

      if (total === 0) {
        emptyStateTitle.textContent = "No Resources in Catalog";
        emptyStateText.textContent =
          "There are currently no resources saved in the database. Add a resource to populate the catalog.";
        emptyResetBtn.hidden = true;
      } else {
        emptyStateTitle.textContent = "No Matching Resources Found";
        emptyStateText.textContent =
          "No resources match your current search or filter criteria. Try clearing filters or adjusting your search query.";
        emptyResetBtn.hidden = false;
      }
      return;
    }

    tableWrapper.hidden = false;
    emptyState.hidden = true;

    const fragment = document.createDocumentFragment();
    filtered.forEach(function (resource) {
      const row = document.createElement("tr");
      const hasValidId = resource.id !== undefined && resource.id !== null;
      const status = normalizeStatus(resource.status);

      // Title + optional description preview
      const titleCell = document.createElement("td");
      titleCell.className = "resource-title-cell";

      const titleSpan = document.createElement("span");
      titleSpan.className = "resource-title-main";
      titleSpan.textContent =
        typeof resource.title === "string" && resource.title.trim()
          ? resource.title.trim()
          : "Untitled Resource";
      titleCell.appendChild(titleSpan);

      if (typeof resource.description === "string" && resource.description.trim()) {
        const descSpan = document.createElement("span");
        descSpan.className = "resource-desc-preview";
        descSpan.textContent = resource.description.trim();
        titleCell.appendChild(descSpan);
      }

      // Category
      const categoryCell = document.createElement("td");
      if (typeof resource.category === "string" && resource.category.trim()) {
        const badge = document.createElement("span");
        badge.className = "type-badge";
        badge.textContent = resource.category.trim();
        categoryCell.appendChild(badge);
      } else {
        categoryCell.textContent = "—";
      }

      // Author
      const authorCell = document.createElement("td");
      authorCell.textContent =
        typeof resource.author === "string" && resource.author.trim()
          ? resource.author.trim()
          : "—";

      // Status
      const statusCell = document.createElement("td");
      const statusBadge = document.createElement("span");
      statusBadge.className = getStatusBadgeClass(status);
      statusBadge.textContent = status;
      statusCell.appendChild(statusBadge);

      // Uploaded By (+ upload date preview)
      const uploaderCell = document.createElement("td");
      const uploaderName = document.createElement("span");
      uploaderName.className = "resource-title-main";
      uploaderName.textContent =
        typeof resource.uploadedByName === "string" && resource.uploadedByName.trim()
          ? resource.uploadedByName.trim()
          : "—";
      uploaderCell.appendChild(uploaderName);

      if (resource.createdAt) {
        const dateSpan = document.createElement("span");
        dateSpan.className = "resource-desc-preview";
        dateSpan.textContent = formatUploadDate(resource.createdAt);
        uploaderCell.appendChild(dateSpan);
      }

      // Actions
      const actionsCell = document.createElement("td");
      const actionsWrap = document.createElement("div");
      actionsWrap.className = "row-actions";

      const editBtn = createActionButton(
        "Edit",
        "btn btn-sm btn-edit",
        function (event) {
          openEditModal(resource.id, event.currentTarget);
        },
      );
      editBtn.disabled = !hasValidId;
      if (hasValidId) {
        editBtn.setAttribute("data-edit-id", String(resource.id));
      }

      const deleteBtn = createActionButton(
        "Delete",
        "btn btn-sm btn-delete",
        function (event) {
          openDeleteModal(resource.id, event.currentTarget);
        },
      );
      deleteBtn.disabled = !hasValidId;
      if (hasValidId) {
        deleteBtn.setAttribute("data-delete-id", String(resource.id));
      }

      actionsWrap.appendChild(editBtn);
      actionsWrap.appendChild(deleteBtn);
      actionsCell.appendChild(actionsWrap);

      row.appendChild(titleCell);
      row.appendChild(categoryCell);
      row.appendChild(authorCell);
      row.appendChild(statusCell);
      row.appendChild(uploaderCell);
      row.appendChild(actionsCell);

      fragment.appendChild(row);
    });

    tableBody.appendChild(fragment);
  }

  async function fetchAllResources(options) {
    const opts = options || {};
    if (isFetchingCatalog) {
      return;
    }

    isFetchingCatalog = true;
    refreshCatalogBtn.disabled = true;

    if (!opts.preserveStatus) {
      showActionStatus("", "");
    }

    if (!opts.silentLoading) {
      catalogLoadingState.hidden = false;
      catalogErrorState.hidden = true;
      emptyState.hidden = true;
      tableWrapper.hidden = true;
      resultsCount.textContent = "Loading resources...";
    }

    try {
      const response = await fetch(BOOKS_API.all, {
        method: "GET",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
        },
      });

      const data = await parseApiResponse(response);
      if (!Array.isArray(data)) {
        throw new Error("Unexpected response format while loading resources.");
      }

      allResources = data;
      hasLoadedCatalog = true;
      syncCategoryFilterOptions(allResources);
      catalogLoadingState.hidden = true;
      catalogErrorState.hidden = true;
      renderResources();
    } catch (error) {
      catalogLoadingState.hidden = true;
      if (opts.silentLoading) {
        showActionStatus(
          "status-error",
          (opts.successPrefix ? opts.successPrefix + " However, refreshing the table failed: " : "") +
            (error && error.message ? error.message : "Unable to refresh resources."),
        );
      } else {
        hasLoadedCatalog = false;
        tableWrapper.hidden = true;
        emptyState.hidden = true;
        catalogErrorState.hidden = false;
        resultsCount.textContent = "Unable to load resources.";
        catalogErrorMessage.textContent =
          error && error.message
            ? error.message
            : "Unable to load resources right now.";
      }
    } finally {
      isFetchingCatalog = false;
      refreshCatalogBtn.disabled = false;
    }
  }

  function setEditFieldError(inputEl, errorEl, message) {
    errorEl.textContent = message;
    if (message) {
      inputEl.classList.add("input-invalid");
      inputEl.setAttribute("aria-invalid", "true");
    } else {
      inputEl.classList.remove("input-invalid");
      inputEl.removeAttribute("aria-invalid");
    }
  }

  function clearEditValidation() {
    setEditFieldError(editTitle, editTitleError, "");
    setEditFieldError(editBranch, editBranchError, "");
    setEditFieldError(editAuthor, editAuthorError, "");
    setEditFieldError(editUrl, editUrlError, "");
    editModalStatus.className = "modal-status";
    editModalStatus.textContent = "";
  }

  function setEditBusy(busy) {
    isSavingEdit = busy;
    saveEditBtn.disabled = busy;
    saveEditBtn.textContent = busy ? "Saving..." : "Save Changes";
    cancelEditBtn.disabled = busy;
    closeEditModalBtn.disabled = busy;
    editTitle.disabled = busy;
    editDescription.disabled = busy;
    editBranch.disabled = busy;
    editAuthor.disabled = busy;
    editUrl.disabled = busy;
  }

  function setDeleteBusy(busy) {
    isDeletingResource = busy;
    confirmDeleteBtn.disabled = busy;
    confirmDeleteBtn.textContent = busy ? "Deleting..." : "Delete Resource";
    cancelDeleteBtn.disabled = busy;
    closeDeleteModalBtn.disabled = busy;
  }

  function syncBodyScrollLock() {
    const isAnyModalOpen = !editModal.hidden || !deleteModal.hidden;
    document.body.classList.toggle("modal-open", isAnyModalOpen);
  }

  function restoreTriggerFocus(fallbackEl) {
    const target = lastFocusedElement;
    lastFocusedElement = null;

    if (target && document.body.contains(target) && !target.disabled) {
      target.focus();
      return;
    }

    if (fallbackEl && document.body.contains(fallbackEl) && !fallbackEl.hidden) {
      fallbackEl.focus();
      return;
    }

    searchInput.focus();
  }

  function getFocusableElements(container) {
    const selector =
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.prototype.slice
      .call(container.querySelectorAll(selector))
      .filter(function (el) {
        return !el.hidden && el.getClientRects().length > 0;
      });
  }

  function trapModalFocus(modalBackdrop, event) {
    const dialog = modalBackdrop.querySelector(".modal-dialog");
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

  function openEditModal(resourceId, triggerEl) {
    const resource = allResources.find(function (item) {
      return item.id === resourceId;
    });
    if (!resource || isSavingEdit || isDeletingResource) {
      return;
    }

    lastFocusedElement = triggerEl || document.activeElement;
    clearEditValidation();
    setEditBusy(false);

    editResourceId.value = String(resource.id);
    editTitle.value = typeof resource.title === "string" ? resource.title : "";
    editDescription.value =
      typeof resource.description === "string" ? resource.description : "";

    const catValue =
      typeof resource.category === "string" ? resource.category.trim() : "";
    ensureSelectOption(editBranch, catValue);
    editBranch.value = catValue;

    editAuthor.value = typeof resource.author === "string" ? resource.author : "";
    editUrl.value =
      typeof resource.resourceUrl === "string" ? resource.resourceUrl : "";

    editModal.hidden = false;
    syncBodyScrollLock();
    editTitle.focus();
  }

  function closeEditModal(shouldRestoreFocus) {
    if (isSavingEdit) {
      return;
    }
    editModal.hidden = true;
    clearEditValidation();
    syncBodyScrollLock();
    if (shouldRestoreFocus !== false) {
      restoreTriggerFocus();
    }
  }

  function openDeleteModal(resourceId, triggerEl) {
    const resource = allResources.find(function (item) {
      return item.id === resourceId;
    });
    if (!resource || isSavingEdit || isDeletingResource) {
      return;
    }

    lastFocusedElement = triggerEl || document.activeElement;
    pendingDeleteId = resource.id;
    deleteModalStatus.className = "modal-status";
    deleteModalStatus.textContent = "";
    setDeleteBusy(false);
    deleteResourceTitle.textContent =
      typeof resource.title === "string" && resource.title.trim()
        ? '"' + resource.title.trim() + '"'
        : "Resource #" + String(resource.id);

    deleteModal.hidden = false;
    syncBodyScrollLock();
    cancelDeleteBtn.focus();
  }

  function closeDeleteModal(shouldRestoreFocus) {
    if (isDeletingResource) {
      return;
    }
    deleteModal.hidden = true;
    deleteModalStatus.className = "modal-status";
    deleteModalStatus.textContent = "";
    pendingDeleteId = null;
    syncBodyScrollLock();
    if (shouldRestoreFocus !== false) {
      restoreTriggerFocus();
    }
  }

  function handleFilterChange() {
    showActionStatus("", "");
    renderResources();
  }

  function clearAllFilters() {
    searchInput.value = "";
    branchFilter.value = "";
    statusFilter.value = "";
    renderResources();
    showActionStatus("status-info", "Filters cleared.");
  }

  // Event listeners: search & filters
  searchInput.addEventListener("input", handleFilterChange);
  branchFilter.addEventListener("change", handleFilterChange);
  statusFilter.addEventListener("change", handleFilterChange);
  clearFiltersBtn.addEventListener("click", clearAllFilters);
  emptyResetBtn.addEventListener("click", clearAllFilters);
  refreshCatalogBtn.addEventListener("click", function () {
    fetchAllResources();
  });
  retryCatalogBtn.addEventListener("click", function () {
    fetchAllResources();
  });

  // Event listeners: edit modal
  editBranch.addEventListener("change", function () {
    if (editBranch.value.trim()) {
      setEditFieldError(editBranch, editBranchError, "");
    }
  });
  editTitle.addEventListener("input", function () {
    if (editTitle.value.trim()) {
      setEditFieldError(editTitle, editTitleError, "");
    }
  });
  editAuthor.addEventListener("input", function () {
    if (editAuthor.value.trim()) {
      setEditFieldError(editAuthor, editAuthorError, "");
    }
  });
  editUrl.addEventListener("input", function () {
    const val = editUrl.value.trim();
    if (val && isValidResourceUrlInput(val)) {
      setEditFieldError(editUrl, editUrlError, "");
    }
  });

  editForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (isSavingEdit) {
      return;
    }
    clearEditValidation();

    const titleVal = editTitle.value.trim();
    const categoryVal = editBranch.value.trim();
    const authorVal = editAuthor.value.trim();
    const urlVal = editUrl.value.trim();
    const descVal = editDescription.value.trim();
    const errors = [];
    let firstInvalidField = null;

    if (!titleVal) {
      const msg = "Book title is required.";
      setEditFieldError(editTitle, editTitleError, msg);
      errors.push(msg);
      firstInvalidField = firstInvalidField || editTitle;
    }

    if (!categoryVal) {
      const msg = "Category is required.";
      setEditFieldError(editBranch, editBranchError, msg);
      errors.push(msg);
      firstInvalidField = firstInvalidField || editBranch;
    }

    if (!authorVal) {
      const msg = "Author name is required.";
      setEditFieldError(editAuthor, editAuthorError, msg);
      errors.push(msg);
      firstInvalidField = firstInvalidField || editAuthor;
    }

    if (!urlVal) {
      const msg = "Resource URL is required.";
      setEditFieldError(editUrl, editUrlError, msg);
      errors.push(msg);
      firstInvalidField = firstInvalidField || editUrl;
    } else if (!isValidResourceUrlInput(urlVal)) {
      const msg =
        "Please enter a valid http(s) URL or a local /uploads/ path.";
      setEditFieldError(editUrl, editUrlError, msg);
      errors.push(msg);
      firstInvalidField = firstInvalidField || editUrl;
    }

    if (errors.length > 0) {
      editModalStatus.textContent = errors.join(" ");
      editModalStatus.className = "modal-status is-visible";
      if (firstInvalidField) {
        firstInvalidField.focus();
      }
      return;
    }

    const idValue = editResourceId.value;
    setEditBusy(true);

    try {
      const response = await fetch(BOOKS_API.byId(idValue), {
        method: "PUT",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          title: titleVal,
          author: authorVal,
          category: categoryVal,
          resourceUrl: urlVal,
          description: descVal,
        }),
      });

      const updated = await parseApiResponse(response);
      setEditBusy(false);
      closeEditModal(false);

      const savedTitle =
        updated && typeof updated.title === "string" && updated.title.trim()
          ? updated.title.trim()
          : titleVal;
      const successMsg = 'Updated "' + savedTitle + '" successfully.';
      showActionStatus("status-success", successMsg);

      await Promise.all([
        fetchAllResources({
          preserveStatus: true,
          silentLoading: true,
          successPrefix: successMsg,
        }),
        fetchPendingRequests({
          preserveStatus: true,
          silentLoading: true,
        }),
      ]);

      const updatedEditBtn = tableBody.querySelector(
        '[data-edit-id="' + String(idValue) + '"]',
      );
      restoreTriggerFocus(updatedEditBtn || searchInput);
    } catch (error) {
      setEditBusy(false);
      editModalStatus.textContent =
        error && error.message
          ? error.message
          : "Failed to save changes. Please try again.";
      editModalStatus.className = "modal-status is-visible";
    }
  });

  closeEditModalBtn.addEventListener("click", function () {
    closeEditModal(true);
  });
  cancelEditBtn.addEventListener("click", function () {
    closeEditModal(true);
  });
  editModal.addEventListener("click", function (event) {
    if (event.target === editModal) {
      closeEditModal(true);
    }
  });

  // Event listeners: delete modal
  confirmDeleteBtn.addEventListener("click", async function () {
    if (pendingDeleteId === null || isDeletingResource) {
      return;
    }

    const targetId = pendingDeleteId;
    const target = allResources.find(function (item) {
      return item.id === targetId;
    });
    const removedTitle =
      target && typeof target.title === "string" && target.title.trim()
        ? target.title.trim()
        : "Resource #" + String(targetId);

    setDeleteBusy(true);
    deleteModalStatus.className = "modal-status";
    deleteModalStatus.textContent = "";

    try {
      const response = await fetch(BOOKS_API.byId(targetId), {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
        },
      });

      await parseApiResponse(response);
      setDeleteBusy(false);
      closeDeleteModal(false);

      const successMsg = 'Deleted "' + removedTitle + '" successfully.';
      showActionStatus("status-success", successMsg);

      await Promise.all([
        fetchAllResources({
          preserveStatus: true,
          silentLoading: true,
          successPrefix: successMsg,
        }),
        fetchPendingRequests({
          preserveStatus: true,
          silentLoading: true,
        }),
      ]);

      lastFocusedElement = null;
      restoreTriggerFocus(searchInput);
    } catch (error) {
      setDeleteBusy(false);
      deleteModalStatus.textContent =
        error && error.message
          ? error.message
          : "Failed to delete resource. Please try again.";
      deleteModalStatus.className = "modal-status is-visible";
    }
  });

  closeDeleteModalBtn.addEventListener("click", function () {
    closeDeleteModal(true);
  });
  cancelDeleteBtn.addEventListener("click", function () {
    closeDeleteModal(true);
  });
  deleteModal.addEventListener("click", function (event) {
    if (event.target === deleteModal) {
      closeDeleteModal(true);
    }
  });

  document.addEventListener("keydown", function (event) {
    const activeModal = !editModal.hidden
      ? editModal
      : !deleteModal.hidden
        ? deleteModal
        : null;

    if (!activeModal) {
      return;
    }

    if (event.key === "Escape") {
      if (activeModal === editModal) {
        closeEditModal(true);
      } else {
        closeDeleteModal(true);
      }
      return;
    }

    if (event.key === "Tab") {
      trapModalFocus(activeModal, event);
    }
  });

  // ==============================
  // PENDING REQUESTS SECTION
  // ==============================

  function createMetaItem(label, value) {
    const wrapper = document.createElement("div");
    wrapper.className = "pending-meta-item";

    const dt = document.createElement("dt");
    dt.textContent = label;

    const dd = document.createElement("dd");
    dd.textContent = value;

    wrapper.appendChild(dt);
    wrapper.appendChild(dd);
    return wrapper;
  }

  function setPendingCardActionState(bookId, activeAction) {
    const card = pendingList.querySelector(
      '[data-pending-id="' + String(bookId) + '"]',
    );
    if (!card) {
      return;
    }

    const approveBtn = card.querySelector("[data-approve-btn]");
    const rejectBtn = card.querySelector("[data-reject-btn]");

    if (approveBtn) {
      approveBtn.disabled = Boolean(activeAction);
      approveBtn.textContent =
        activeAction === "approve" ? "Approving..." : "Approve";
    }
    if (rejectBtn) {
      rejectBtn.disabled = Boolean(activeAction);
      rejectBtn.textContent =
        activeAction === "reject" ? "Rejecting..." : "Reject";
    }
  }

  function buildPendingCard(book) {
    const card = document.createElement("article");
    card.className = "pending-card";
    if (book.id !== undefined && book.id !== null) {
      card.setAttribute("data-pending-id", String(book.id));
    }

    const body = document.createElement("div");

    const topRow = document.createElement("div");
    topRow.className = "pending-card-top";

    const badges = document.createElement("div");
    badges.className = "pending-badges";

    const categoryBadge = document.createElement("span");
    categoryBadge.className = "type-badge";
    categoryBadge.textContent =
      typeof book.category === "string" && book.category.trim()
        ? book.category.trim()
        : "Uncategorized";

    const statusBadge = document.createElement("span");
    statusBadge.className = "status-badge";
    statusBadge.textContent =
      typeof book.status === "string" && book.status.trim()
        ? book.status.trim()
        : "PENDING";

    badges.appendChild(categoryBadge);
    badges.appendChild(statusBadge);
    topRow.appendChild(badges);

    const titleEl = document.createElement("h3");
    titleEl.className = "pending-card-title";
    titleEl.textContent =
      typeof book.title === "string" && book.title.trim()
        ? book.title.trim()
        : "Untitled Resource";

    const authorEl = document.createElement("p");
    authorEl.className = "pending-card-author";
    authorEl.textContent =
      "Author: " +
      (typeof book.author === "string" && book.author.trim()
        ? book.author.trim()
        : "Unknown Author");

    const descEl = document.createElement("p");
    descEl.className = "pending-card-description";
    descEl.textContent =
      typeof book.description === "string" && book.description.trim()
        ? book.description.trim()
        : "No description provided.";

    const metaGrid = document.createElement("dl");
    metaGrid.className = "pending-meta-grid";
    metaGrid.appendChild(
      createMetaItem(
        "Uploader Name",
        typeof book.uploadedByName === "string" && book.uploadedByName.trim()
          ? book.uploadedByName.trim()
          : "Unknown",
      ),
    );
    metaGrid.appendChild(
      createMetaItem(
        "Uploader ID",
        book.uploadedByUserId !== undefined && book.uploadedByUserId !== null
          ? String(book.uploadedByUserId)
          : "—",
      ),
    );
    metaGrid.appendChild(
      createMetaItem("Upload Date", formatUploadDate(book.createdAt)),
    );
    metaGrid.appendChild(
      createMetaItem(
        "Status",
        typeof book.status === "string" && book.status.trim()
          ? book.status.trim()
          : "PENDING",
      ),
    );

    body.appendChild(topRow);
    body.appendChild(titleEl);
    body.appendChild(authorEl);
    body.appendChild(descEl);
    body.appendChild(metaGrid);

    const footer = document.createElement("div");
    footer.className = "pending-card-footer";

    const safeUrl = resolveSafeResourceUrl(book.resourceUrl);
    if (safeUrl) {
      const resourceLink = document.createElement("a");
      resourceLink.href = safeUrl;
      resourceLink.target = "_blank";
      resourceLink.rel = "noopener noreferrer";
      resourceLink.className = "pending-resource-link";
      resourceLink.textContent = "Open Resource \u2197";
      footer.appendChild(resourceLink);
    } else {
      const unavailableSpan = document.createElement("span");
      unavailableSpan.className = "pending-resource-unavailable";
      unavailableSpan.textContent = "Resource link unavailable";
      footer.appendChild(unavailableSpan);
    }

    const actionsWrap = document.createElement("div");
    actionsWrap.className = "pending-action-buttons";

    const isBusy = processingPendingIds.has(book.id);
    const hasValidId = book.id !== undefined && book.id !== null;

    const approveBtn = createActionButton(
      "Approve",
      "btn btn-sm btn-approve",
      function () {
        handlePendingModeration(book, "approve");
      },
    );
    approveBtn.setAttribute("data-approve-btn", "");
    approveBtn.disabled = !hasValidId || isBusy;

    const rejectBtn = createActionButton(
      "Reject",
      "btn btn-sm btn-reject",
      function () {
        handlePendingModeration(book, "reject");
      },
    );
    rejectBtn.setAttribute("data-reject-btn", "");
    rejectBtn.disabled = !hasValidId || isBusy;

    actionsWrap.appendChild(approveBtn);
    actionsWrap.appendChild(rejectBtn);
    footer.appendChild(actionsWrap);

    card.appendChild(body);
    card.appendChild(footer);
    return card;
  }

  function renderPendingRequests() {
    updatePendingCountBadge(pendingBooks.length);
    pendingList.textContent = "";

    if (pendingBooks.length === 0) {
      pendingList.hidden = true;
      pendingEmptyState.hidden = false;
      return;
    }

    pendingEmptyState.hidden = true;
    pendingList.hidden = false;

    const fragment = document.createDocumentFragment();
    pendingBooks.forEach(function (book) {
      fragment.appendChild(buildPendingCard(book));
    });
    pendingList.appendChild(fragment);
  }

  async function fetchPendingRequests(options) {
    const opts = options || {};
    if (isFetchingPending) {
      return;
    }

    isFetchingPending = true;
    refreshPendingBtn.disabled = true;

    if (!opts.preserveStatus) {
      showPendingStatus("", "");
    }

    if (!opts.silentLoading) {
      pendingLoadingState.hidden = false;
      pendingErrorState.hidden = true;
      pendingEmptyState.hidden = true;
      pendingList.hidden = true;
    }

    try {
      const response = await fetch(BOOKS_API.pending, {
        method: "GET",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
        },
      });

      const data = await parseApiResponse(response);
      if (!Array.isArray(data)) {
        throw new Error("Unexpected response format while loading pending requests.");
      }

      pendingBooks = data;
      pendingLoadingState.hidden = true;
      pendingErrorState.hidden = true;
      renderPendingRequests();
    } catch (error) {
      pendingLoadingState.hidden = true;
      if (opts.silentLoading) {
        showPendingStatus(
          "status-error",
          (opts.successPrefix ? opts.successPrefix + " However, refreshing the queue failed: " : "") +
            (error && error.message
              ? error.message
              : "Unable to refresh pending requests."),
        );
      } else {
        pendingList.hidden = true;
        pendingEmptyState.hidden = true;
        pendingErrorState.hidden = false;
        pendingErrorMessage.textContent =
          error && error.message
            ? error.message
            : "Unable to load pending requests right now.";
      }
    } finally {
      isFetchingPending = false;
      refreshPendingBtn.disabled = false;
    }
  }

  async function handlePendingModeration(book, action) {
    if (!book || book.id === undefined || book.id === null) {
      return;
    }
    if (processingPendingIds.has(book.id)) {
      return;
    }

    const endpoint =
      action === "approve"
        ? BOOKS_API.approve(book.id)
        : BOOKS_API.reject(book.id);
    const titleLabel =
      typeof book.title === "string" && book.title.trim()
        ? '"' + book.title.trim() + '"'
        : "Resource #" + String(book.id);

    processingPendingIds.add(book.id);
    setPendingCardActionState(book.id, action);
    showPendingStatus("", "");

    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
        },
      });

      await parseApiResponse(response);

      pendingBooks = pendingBooks.filter(function (item) {
        return item.id !== book.id;
      });
      renderPendingRequests();

      const successText =
        action === "approve"
          ? "Approved " + titleLabel + " successfully."
          : "Rejected " + titleLabel + " successfully.";

      showPendingStatus("status-success", successText);
      await Promise.all([
        fetchPendingRequests({
          preserveStatus: true,
          silentLoading: true,
          successPrefix: successText,
        }),
        fetchAllResources({
          preserveStatus: true,
          silentLoading: true,
        }),
      ]);
    } catch (error) {
      showPendingStatus(
        "status-error",
        "Failed to " +
          action +
          " " +
          titleLabel +
          ": " +
          (error && error.message ? error.message : "Request failed."),
      );
      setPendingCardActionState(book.id, null);
    } finally {
      processingPendingIds.delete(book.id);
    }
  }

  refreshPendingBtn.addEventListener("click", function () {
    fetchPendingRequests();
  });
  retryPendingBtn.addEventListener("click", function () {
    fetchPendingRequests();
  });

  // Initial load from live backend APIs
  fetchAllResources();
  fetchPendingRequests();
})();
