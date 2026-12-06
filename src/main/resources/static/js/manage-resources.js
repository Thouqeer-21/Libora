(function () {
  const BRANCH_SUBJECTS = {
    "Computer Science": [
      "Data Structures & Algorithms",
      "Operating Systems",
      "Database Management Systems",
      "Computer Networks",
      "Object-Oriented Programming",
      "Software Engineering",
    ],
    "Electrical Engineering": [
      "Circuit Theory & Analysis",
      "Digital Electronics",
      "Analog Electronics",
      "Power Systems",
      "Control Systems",
      "Signals & Systems",
    ],
    "Mechanical Engineering": [
      "Engineering Mechanics",
      "Thermodynamics",
      "Fluid Mechanics",
      "Strength of Materials",
      "Machine Design",
      "Manufacturing Processes",
    ],
    "Civil Engineering": [
      "Structural Analysis",
      "Concrete & Steel Design",
      "Geotechnical Engineering",
      "Surveying & Geomatics",
      "Transportation Engineering",
      "Hydrology & Hydraulics",
    ],
  };

  let sampleResources = [
    {
      id: 1,
      title: "Data Structures & Algorithms Complete Notes",
      description:
        "Comprehensive lecture notes covering trees, graphs, sorting, and dynamic programming.",
      branch: "Computer Science",
      subject: "Data Structures & Algorithms",
      type: "Notes",
      url: "https://libora.example.edu/cs/dsa-complete-notes.pdf",
      author: "Prof. Ananya Rao",
    },
    {
      id: 2,
      title: "Operating System Concepts & Process Scheduling",
      description:
        "Reference textbook chapters on CPU scheduling, deadlocks, and virtual memory.",
      branch: "Computer Science",
      subject: "Operating Systems",
      type: "Textbook",
      url: "https://libora.example.edu/cs/os-concepts.pdf",
      author: "Dr. Vikram Mehta",
    },
    {
      id: 3,
      title: "DBMS Semester Question Paper Bank (2022–2025)",
      description:
        "Solved previous-year exam questions on normalization, SQL, and transactions.",
      branch: "Computer Science",
      subject: "Database Management Systems",
      type: "Question Paper",
      url: "https://libora.example.edu/cs/dbms-question-papers.pdf",
      author: "Dept. of CSE",
    },
    {
      id: 4,
      title: "Digital Logic & Sequential Circuits Slides",
      description:
        "Visual slide deck covering Karnaugh maps, flip-flops, counters, and state machines.",
      branch: "Electrical Engineering",
      subject: "Digital Electronics",
      type: "Presentation",
      url: "https://libora.example.edu/ee/digital-logic-slides.pdf",
      author: "Prof. Kavita Nair",
    },
    {
      id: 5,
      title: "Power Systems Load Flow & Fault Analysis",
      description:
        "Guided video lecture series on per-unit systems, bus admittance, and fault studies.",
      branch: "Electrical Engineering",
      subject: "Power Systems",
      type: "Video",
      url: "https://libora.example.edu/ee/power-systems-video",
      author: "Dr. Rajesh Kulkarni",
    },
    {
      id: 6,
      title: "Engineering Thermodynamics Laws & Cycles",
      description:
        "Structured study notes on entropy, Carnot cycles, Rankine cycles, and steam tables.",
      branch: "Mechanical Engineering",
      subject: "Thermodynamics",
      type: "Notes",
      url: "https://libora.example.edu/me/thermodynamics-notes.pdf",
      author: "Prof. S. Deshmukh",
    },
    {
      id: 7,
      title: "Fluid Mechanics & Boundary Layer Reference",
      description:
        "Formula handbook and solved numerical examples for laminar and turbulent flows.",
      branch: "Mechanical Engineering",
      subject: "Fluid Mechanics",
      type: "Reference Material",
      url: "https://libora.example.edu/me/fluid-mechanics-ref.pdf",
      author: "Dr. Neha Verma",
    },
    {
      id: 8,
      title: "Machine Design Shafts & Gears Problem Set",
      description:
        "University question papers and worked design calculations for machine elements.",
      branch: "Mechanical Engineering",
      subject: "Machine Design",
      type: "Question Paper",
      url: "https://libora.example.edu/me/machine-design-papers.pdf",
      author: "Prof. Arjun Kapoor",
    },
    {
      id: 9,
      title: "Structural Analysis & Indeterminate Trusses",
      description:
        "Textbook guide covering moment distribution, slope deflection, and matrix methods.",
      branch: "Civil Engineering",
      subject: "Structural Analysis",
      type: "Textbook",
      url: "https://libora.example.edu/ce/structural-analysis.pdf",
      author: "Dr. Meera Iyer",
    },
    {
      id: 10,
      title: "Geotechnical Soil Mechanics Lab Manual",
      description:
        "Step-by-step reference manual for compaction, shear strength, and consolidation tests.",
      branch: "Civil Engineering",
      subject: "Geotechnical Engineering",
      type: "Reference Material",
      url: "https://libora.example.edu/ce/geotech-lab-manual.pdf",
      author: "Prof. Harish Menon",
    },
  ];

  // Filter & table DOM references
  const searchInput = document.getElementById("searchInput");
  const branchFilter = document.getElementById("branchFilter");
  const typeFilter = document.getElementById("typeFilter");
  const clearFiltersBtn = document.getElementById("clearFiltersBtn");
  const emptyResetBtn = document.getElementById("emptyResetBtn");
  const resultsCount = document.getElementById("resultsCount");
  const actionStatus = document.getElementById("actionStatus");
  const tableWrapper = document.getElementById("tableWrapper");
  const tableBody = document.getElementById("resourceTableBody");
  const emptyState = document.getElementById("emptyState");
  const emptyStateText = document.getElementById("emptyStateText");

  // Edit modal DOM references
  const editModal = document.getElementById("editModal");
  const editForm = document.getElementById("editResourceForm");
  const editResourceId = document.getElementById("editResourceId");
  const editTitle = document.getElementById("editTitle");
  const editDescription = document.getElementById("editDescription");
  const editBranch = document.getElementById("editBranch");
  const editSubject = document.getElementById("editSubject");
  const editType = document.getElementById("editType");
  const editUrl = document.getElementById("editUrl");
  const editAuthor = document.getElementById("editAuthor");
  const editTitleError = document.getElementById("editTitleError");
  const editBranchError = document.getElementById("editBranchError");
  const editUrlError = document.getElementById("editUrlError");
  const editModalStatus = document.getElementById("editModalStatus");
  const closeEditModalBtn = document.getElementById("closeEditModalBtn");
  const cancelEditBtn = document.getElementById("cancelEditBtn");

  // Delete modal DOM references
  const deleteModal = document.getElementById("deleteModal");
  const deleteResourceTitle = document.getElementById("deleteResourceTitle");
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

  const PENDING_API = {
    list: "/api/books/pending",
    approve: function (id) {
      return "/api/books/" + encodeURIComponent(String(id)) + "/approve";
    },
    reject: function (id) {
      return "/api/books/" + encodeURIComponent(String(id)) + "/reject";
    },
  };

  let pendingBooks = [];
  const processingPendingIds = new Set();
  let isFetchingPending = false;
  let pendingDeleteId = null;
  let lastFocusedElement = null;

  function showActionStatus(message) {
    if (!message) {
      actionStatus.className = "action-status";
      actionStatus.textContent = "";
      return;
    }
    actionStatus.textContent = message;
    actionStatus.className = "action-status is-visible status-info";
  }

  function getFilteredResources() {
    const query = searchInput.value.trim().toLowerCase();
    const selectedBranch = branchFilter.value;
    const selectedType = typeFilter.value;

    return sampleResources.filter(function (item) {
      const matchesQuery =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.author.toLowerCase().includes(query);
      const matchesBranch = !selectedBranch || item.branch === selectedBranch;
      const matchesType = !selectedType || item.type === selectedType;

      return matchesQuery && matchesBranch && matchesType;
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
    const filtered = getFilteredResources();
    const total = sampleResources.length;

    resultsCount.textContent =
      "Showing " +
      filtered.length +
      " of " +
      total +
      (total === 1 ? " sample resource" : " sample resources");

    tableBody.innerHTML = "";

    if (filtered.length === 0) {
      tableWrapper.hidden = true;
      emptyState.hidden = false;

      if (total === 0) {
        emptyStateText.textContent =
          "All sample resources have been removed from this preview session. Refresh the page to reload the sample dataset.";
        emptyResetBtn.hidden = true;
      } else {
        emptyStateText.textContent =
          "No resources match your current search or filter criteria. Try clearing filters or adjusting your search query.";
        emptyResetBtn.hidden = false;
      }
      return;
    }

    tableWrapper.hidden = false;
    emptyState.hidden = true;

    filtered.forEach(function (resource) {
      const row = document.createElement("tr");

      // Title + optional description preview
      const titleCell = document.createElement("td");
      titleCell.className = "resource-title-cell";

      const titleSpan = document.createElement("span");
      titleSpan.className = "resource-title-main";
      titleSpan.textContent = resource.title;
      titleCell.appendChild(titleSpan);

      if (resource.description) {
        const descSpan = document.createElement("span");
        descSpan.className = "resource-desc-preview";
        descSpan.textContent = resource.description;
        titleCell.appendChild(descSpan);
      }

      const branchCell = document.createElement("td");
      branchCell.textContent = resource.branch;

      const subjectCell = document.createElement("td");
      subjectCell.textContent = resource.subject || "—";

      const typeCell = document.createElement("td");
      if (resource.type) {
        const badge = document.createElement("span");
        badge.className = "type-badge";
        badge.textContent = resource.type;
        typeCell.appendChild(badge);
      } else {
        typeCell.textContent = "—";
      }

      const authorCell = document.createElement("td");
      authorCell.textContent = resource.author || "—";

      const actionsCell = document.createElement("td");
      const actionsWrap = document.createElement("div");
      actionsWrap.className = "row-actions";

      actionsWrap.appendChild(
        createActionButton("Edit", "btn btn-sm btn-edit", function (event) {
          openEditModal(resource.id, event.currentTarget);
        })
      );

      actionsWrap.appendChild(
        createActionButton("Delete", "btn btn-sm btn-delete", function (event) {
          openDeleteModal(resource.id, event.currentTarget);
        })
      );

      // Preserve resource id on action buttons for focus restoration after re-render
      actionsWrap.firstChild.setAttribute("data-edit-id", String(resource.id));
      actionsWrap.lastChild.setAttribute("data-delete-id", String(resource.id));

      actionsCell.appendChild(actionsWrap);

      row.appendChild(titleCell);
      row.appendChild(branchCell);
      row.appendChild(subjectCell);
      row.appendChild(typeCell);
      row.appendChild(authorCell);
      row.appendChild(actionsCell);

      tableBody.appendChild(row);
    });
  }

  function populateEditSubjects(branch, selectedSubject) {
    editSubject.innerHTML = "";
    const subjects = BRANCH_SUBJECTS[branch] || [];

    const placeholder = document.createElement("option");
    placeholder.value = "";

    if (subjects.length === 0) {
      placeholder.textContent = "Select an engineering branch first";
      editSubject.appendChild(placeholder);
      editSubject.disabled = true;
      return;
    }

    placeholder.textContent = "Select a subject";
    editSubject.appendChild(placeholder);

    subjects.forEach(function (subject) {
      const option = document.createElement("option");
      option.value = subject;
      option.textContent = subject;
      if (subject === selectedSubject) {
        option.selected = true;
      }
      editSubject.appendChild(option);
    });

    editSubject.disabled = false;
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
    setEditFieldError(editUrl, editUrlError, "");
    editModalStatus.className = "modal-status";
    editModalStatus.textContent = "";
  }

  function isValidHttpUrl(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      return (
        (parsed.protocol === "http:" || parsed.protocol === "https:") &&
        Boolean(parsed.hostname)
      );
    } catch {
      return false;
    }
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
    const resource = sampleResources.find(function (item) {
      return item.id === resourceId;
    });
    if (!resource) {
      return;
    }

    lastFocusedElement = triggerEl || document.activeElement;
    clearEditValidation();
    editResourceId.value = String(resource.id);
    editTitle.value = resource.title;
    editDescription.value = resource.description || "";
    editBranch.value = resource.branch;
    populateEditSubjects(resource.branch, resource.subject || "");
    editType.value = resource.type || "";
    editUrl.value = resource.url || "";
    editAuthor.value = resource.author || "";

    editModal.hidden = false;
    syncBodyScrollLock();
    editTitle.focus();
  }

  function closeEditModal(shouldRestoreFocus) {
    editModal.hidden = true;
    clearEditValidation();
    syncBodyScrollLock();
    if (shouldRestoreFocus !== false) {
      restoreTriggerFocus();
    }
  }

  function openDeleteModal(resourceId, triggerEl) {
    const resource = sampleResources.find(function (item) {
      return item.id === resourceId;
    });
    if (!resource) {
      return;
    }

    lastFocusedElement = triggerEl || document.activeElement;
    pendingDeleteId = resource.id;
    deleteResourceTitle.textContent = '"' + resource.title + '"';
    deleteModal.hidden = false;
    syncBodyScrollLock();
    confirmDeleteBtn.focus();
  }

  function closeDeleteModal(shouldRestoreFocus) {
    deleteModal.hidden = true;
    pendingDeleteId = null;
    syncBodyScrollLock();
    if (shouldRestoreFocus !== false) {
      restoreTriggerFocus();
    }
  }

  function handleFilterChange() {
    showActionStatus("");
    renderResources();
  }

  function clearAllFilters() {
    searchInput.value = "";
    branchFilter.value = "";
    typeFilter.value = "";
    renderResources();
    showActionStatus("Filters cleared.");
  }

  // Event listeners: search & filters
  searchInput.addEventListener("input", handleFilterChange);
  branchFilter.addEventListener("change", handleFilterChange);
  typeFilter.addEventListener("change", handleFilterChange);
  clearFiltersBtn.addEventListener("click", clearAllFilters);
  emptyResetBtn.addEventListener("click", clearAllFilters);

  // Event listeners: edit modal
  editBranch.addEventListener("change", function () {
    populateEditSubjects(editBranch.value, "");
    if (editBranch.value.trim()) {
      setEditFieldError(editBranch, editBranchError, "");
    }
  });

  editTitle.addEventListener("input", function () {
    if (editTitle.value.trim()) {
      setEditFieldError(editTitle, editTitleError, "");
    }
  });

  editUrl.addEventListener("input", function () {
    const val = editUrl.value.trim();
    if (!val || isValidHttpUrl(val)) {
      setEditFieldError(editUrl, editUrlError, "");
    }
  });

  editForm.addEventListener("submit", function (event) {
    event.preventDefault();
    clearEditValidation();

    const titleVal = editTitle.value.trim();
    const branchVal = editBranch.value.trim();
    const urlVal = editUrl.value.trim();
    const errors = [];
    let firstInvalidField = null;

    if (!titleVal) {
      const msg = "Resource Title is required.";
      setEditFieldError(editTitle, editTitleError, msg);
      errors.push(msg);
      firstInvalidField = firstInvalidField || editTitle;
    }

    if (!branchVal) {
      const msg = "Engineering Branch is required.";
      setEditFieldError(editBranch, editBranchError, msg);
      errors.push(msg);
      firstInvalidField = firstInvalidField || editBranch;
    }

    if (urlVal && !isValidHttpUrl(urlVal)) {
      const msg =
        "Please enter a valid URL starting with http:// or https://.";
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

    const idNum = Number(editResourceId.value);
    const index = sampleResources.findIndex(function (item) {
      return item.id === idNum;
    });

    if (index === -1) {
      closeEditModal(true);
      return;
    }

    sampleResources[index] = {
      id: idNum,
      title: titleVal,
      description: editDescription.value.trim(),
      branch: branchVal,
      subject: editSubject.value,
      type: editType.value,
      url: urlVal,
      author: editAuthor.value.trim(),
    };

    closeEditModal(false);
    renderResources();
    showActionStatus(
      'Updated "' +
        titleVal +
        '" in preview sample data (temporary only — not saved to database).'
    );
    const updatedEditBtn = tableBody.querySelector(
      '[data-edit-id="' + idNum + '"]'
    );
    restoreTriggerFocus(updatedEditBtn || searchInput);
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
  confirmDeleteBtn.addEventListener("click", function () {
    if (pendingDeleteId === null) {
      closeDeleteModal(true);
      return;
    }

    const target = sampleResources.find(function (item) {
      return item.id === pendingDeleteId;
    });

    sampleResources = sampleResources.filter(function (item) {
      return item.id !== pendingDeleteId;
    });

    const removedTitle = target ? target.title : "Resource";
    closeDeleteModal(false);
    renderResources();
    showActionStatus(
      'Removed "' +
        removedTitle +
        '" from preview sample data (temporary only — not saved to database).'
    );
    lastFocusedElement = null;
    restoreTriggerFocus(searchInput);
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
    const data = await response.json().catch(function () {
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
    pendingList.innerHTML = "";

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
      const response = await fetch(PENDING_API.list, {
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
        ? PENDING_API.approve(book.id)
        : PENDING_API.reject(book.id);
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
      await fetchPendingRequests({
        preserveStatus: true,
        silentLoading: true,
        successPrefix: successText,
      });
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

  // Initial render
  renderResources();
  fetchPendingRequests();
})();
