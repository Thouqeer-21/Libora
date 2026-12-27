(function () {
  const API = {
    me: "/api/users/me",
    users: "/api/admin/users",
    updateRole: function (id) {
      return "/api/admin/users/" + encodeURIComponent(String(id)) + "/role";
    },
  };

  const VALID_ROLES = ["STUDENT", "UPLOADER", "ADMIN"];

  // DOM references
  const totalUsersCount = document.getElementById("totalUsersCount");
  const studentUsersCount = document.getElementById("studentUsersCount");
  const uploaderUsersCount = document.getElementById("uploaderUsersCount");
  const adminUsersCount = document.getElementById("adminUsersCount");
  const resultsSummary = document.getElementById("resultsSummary");
  const refreshUsersBtn = document.getElementById("refreshUsersBtn");
  const userSearchInput = document.getElementById("userSearchInput");
  const filterChips = document.querySelectorAll("[data-role-filter]");
  const actionStatus = document.getElementById("actionStatus");
  const loadingState = document.getElementById("loadingState");
  const errorState = document.getElementById("errorState");
  const errorMessage = document.getElementById("errorMessage");
  const retryBtn = document.getElementById("retryBtn");
  const emptyState = document.getElementById("emptyState");
  const emptyStateTitle = document.getElementById("emptyStateTitle");
  const emptyStateMessage = document.getElementById("emptyStateMessage");
  const clearFiltersBtn = document.getElementById("clearFiltersBtn");
  const tableWrapper = document.getElementById("tableWrapper");
  const usersTableBody = document.getElementById("usersTableBody");

  // Modal DOM references
  const confirmRoleModal = document.getElementById("confirmRoleModal");
  const closeConfirmModalBtn = document.getElementById("closeConfirmModalBtn");
  const cancelConfirmBtn = document.getElementById("cancelConfirmBtn");
  const confirmUpdateRoleBtn = document.getElementById("confirmUpdateRoleBtn");
  const confirmSummaryText = document.getElementById("confirmSummaryText");
  const confirmUserName = document.getElementById("confirmUserName");
  const confirmUserEmail = document.getElementById("confirmUserEmail");
  const confirmCurrentRole = document.getElementById("confirmCurrentRole");
  const confirmNewRole = document.getElementById("confirmNewRole");

  const state = {
    currentAdmin: null,
    users: [],
    searchQuery: "",
    roleFilter: "ALL",
    pendingChange: null,
    lastFocusedElement: null,
    isUpdating: false,
  };

  function normalizeRole(role) {
    const upper = typeof role === "string" ? role.trim().toUpperCase() : "";
    return VALID_ROLES.includes(upper) ? upper : "STUDENT";
  }

  function isCurrentAdmin(user) {
    if (!state.currentAdmin || !user) {
      return false;
    }
    if (
      state.currentAdmin.id !== undefined &&
      state.currentAdmin.id !== null &&
      user.id !== undefined &&
      user.id !== null &&
      String(state.currentAdmin.id) === String(user.id)
    ) {
      return true;
    }
    if (
      typeof state.currentAdmin.email === "string" &&
      typeof user.email === "string" &&
      state.currentAdmin.email.trim().toLowerCase() ===
        user.email.trim().toLowerCase()
    ) {
      return true;
    }
    return false;
  }

  function formatDate(rawDate) {
    if (!rawDate) {
      return "—";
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

  function showStatus(message, type) {
    actionStatus.textContent = message;
    actionStatus.className =
      "action-status " + (type === "error" ? "is-error" : "is-success");
    actionStatus.setAttribute("role", type === "error" ? "alert" : "status");
    actionStatus.hidden = false;
  }

  function hideStatus() {
    actionStatus.hidden = true;
    actionStatus.textContent = "";
    actionStatus.className = "action-status";
  }

  function showLoading() {
    loadingState.hidden = false;
    errorState.hidden = true;
    emptyState.hidden = true;
    tableWrapper.hidden = true;
    refreshUsersBtn.disabled = true;
    resultsSummary.textContent = "Loading users...";
  }

  function showError(message) {
    loadingState.hidden = true;
    errorState.hidden = false;
    emptyState.hidden = true;
    tableWrapper.hidden = true;
    refreshUsersBtn.disabled = false;
    errorMessage.textContent = message;
    resultsSummary.textContent = "Unable to load users.";
  }

  function updateSummaryCounts() {
    const total = state.users.length;
    let students = 0;
    let uploaders = 0;
    let admins = 0;

    state.users.forEach(function (user) {
      const role = normalizeRole(user && user.role);
      if (role === "STUDENT") {
        students += 1;
      } else if (role === "UPLOADER") {
        uploaders += 1;
      } else if (role === "ADMIN") {
        admins += 1;
      }
    });

    totalUsersCount.textContent = String(total);
    studentUsersCount.textContent = String(students);
    uploaderUsersCount.textContent = String(uploaders);
    adminUsersCount.textContent = String(admins);
  }

  function getFilteredUsers() {
    const query = state.searchQuery.trim().toLowerCase();
    const roleFilter = state.roleFilter;

    return state.users.filter(function (user) {
      const role = normalizeRole(user && user.role);
      if (roleFilter !== "ALL" && role !== roleFilter) {
        return false;
      }
      if (!query) {
        return true;
      }
      const name = typeof user.name === "string" ? user.name.toLowerCase() : "";
      const email =
        typeof user.email === "string" ? user.email.toLowerCase() : "";
      return name.indexOf(query) !== -1 || email.indexOf(query) !== -1;
    });
  }

  function createRoleBadge(role) {
    const badge = document.createElement("span");
    const normalized = normalizeRole(role);
    badge.className = "role-badge role-" + normalized.toLowerCase();
    badge.textContent = normalized;
    return badge;
  }

  function buildUserRow(user) {
    const row = document.createElement("tr");
    const selfRow = isCurrentAdmin(user);
    const currentRole = normalizeRole(user && user.role);

    // Name cell
    const nameCell = document.createElement("td");
    nameCell.setAttribute("data-label", "Name");
    const nameWrap = document.createElement("div");
    nameWrap.className = "user-name-cell";
    const nameText = document.createElement("span");
    nameText.textContent =
      user && typeof user.name === "string" && user.name.trim()
        ? user.name.trim()
        : "Unnamed User";
    nameWrap.appendChild(nameText);

    if (selfRow) {
      const youBadge = document.createElement("span");
      youBadge.className = "you-badge";
      youBadge.textContent = "You";
      nameWrap.appendChild(youBadge);
    }
    nameCell.appendChild(nameWrap);

    // Email cell
    const emailCell = document.createElement("td");
    emailCell.setAttribute("data-label", "Email");
    emailCell.textContent =
      user && typeof user.email === "string" ? user.email : "—";

    // Role cell
    const roleCell = document.createElement("td");
    roleCell.setAttribute("data-label", "Role");
    roleCell.appendChild(createRoleBadge(currentRole));

    // Registered date cell
    const dateCell = document.createElement("td");
    dateCell.setAttribute("data-label", "Registered");
    dateCell.textContent = formatDate(user && user.createdAt);

    // Action cell
    const actionCell = document.createElement("td");
    actionCell.setAttribute("data-label", "Change Role");
    const actionGroup = document.createElement("div");
    actionGroup.className = "role-action-group";

    if (selfRow) {
      const lockedNote = document.createElement("span");
      lockedNote.className = "self-lock-note";
      lockedNote.textContent = "Cannot change your own role";
      actionGroup.appendChild(lockedNote);
    } else {
      const select = document.createElement("select");
      select.className = "role-select";
      select.setAttribute(
        "aria-label",
        "Select new role for " + (nameText.textContent || "user"),
      );

      VALID_ROLES.forEach(function (roleOption) {
        const option = document.createElement("option");
        option.value = roleOption;
        option.textContent = roleOption;
        option.selected = roleOption === currentRole;
        select.appendChild(option);
      });

      const updateBtn = document.createElement("button");
      updateBtn.type = "button";
      updateBtn.className = "btn btn-primary btn-sm";
      updateBtn.textContent = "Update";
      updateBtn.disabled = true;

      select.addEventListener("change", function () {
        updateBtn.disabled = select.value === currentRole;
      });

      updateBtn.addEventListener("click", function () {
        if (select.value === currentRole) {
          return;
        }
        openConfirmModal(user, select.value, updateBtn);
      });

      actionGroup.appendChild(select);
      actionGroup.appendChild(updateBtn);
    }

    actionCell.appendChild(actionGroup);

    row.appendChild(nameCell);
    row.appendChild(emailCell);
    row.appendChild(roleCell);
    row.appendChild(dateCell);
    row.appendChild(actionCell);
    return row;
  }

  function renderTable() {
    loadingState.hidden = true;
    errorState.hidden = true;
    refreshUsersBtn.disabled = false;

    const filtered = getFilteredUsers();
    const total = state.users.length;
    const count = filtered.length;
    const hasFilters =
      Boolean(state.searchQuery.trim()) || state.roleFilter !== "ALL";

    if (total === 0) {
      resultsSummary.textContent = "Showing 0 users";
    } else if (hasFilters) {
      resultsSummary.textContent =
        "Showing " +
        count +
        " of " +
        total +
        (total === 1 ? " user" : " users");
    } else {
      resultsSummary.textContent =
        "Showing " + total + (total === 1 ? " user" : " users");
    }

    usersTableBody.textContent = "";

    if (count === 0) {
      tableWrapper.hidden = true;
      emptyState.hidden = false;
      if (total === 0) {
        emptyStateTitle.textContent = "No Registered Users";
        emptyStateMessage.textContent =
          "There are currently no user accounts in the system.";
        clearFiltersBtn.hidden = true;
      } else {
        emptyStateTitle.textContent = "No Matching Users";
        emptyStateMessage.textContent =
          "No registered accounts matched your current search or role filter.";
        clearFiltersBtn.hidden = false;
      }
      return;
    }

    emptyState.hidden = true;
    tableWrapper.hidden = false;

    const fragment = document.createDocumentFragment();
    filtered.forEach(function (user) {
      fragment.appendChild(buildUserRow(user));
    });
    usersTableBody.appendChild(fragment);
  }

  function openConfirmModal(user, newRole, triggerEl) {
    state.pendingChange = {
      user: user,
      newRole: newRole,
    };
    state.lastFocusedElement = triggerEl || document.activeElement;

    const name =
      user && typeof user.name === "string" && user.name.trim()
        ? user.name.trim()
        : "this user";
    const currentRole = normalizeRole(user && user.role);

    confirmSummaryText.textContent =
      "Are you sure you want to change " +
      name +
      "'s role from " +
      currentRole +
      " to " +
      newRole +
      "?";
    confirmUserName.textContent = name;
    confirmUserEmail.textContent =
      user && typeof user.email === "string" ? user.email : "—";
    confirmCurrentRole.textContent = currentRole;
    confirmNewRole.textContent = newRole;

    confirmUpdateRoleBtn.disabled = false;
    cancelConfirmBtn.disabled = false;
    confirmUpdateRoleBtn.textContent = "Confirm Role Change";

    document.body.classList.add("modal-open");
    confirmRoleModal.hidden = false;
    cancelConfirmBtn.focus();
  }

  function closeConfirmModal() {
    if (state.isUpdating) {
      return;
    }
    confirmRoleModal.hidden = true;
    document.body.classList.remove("modal-open");
    state.pendingChange = null;

    if (
      state.lastFocusedElement &&
      document.body.contains(state.lastFocusedElement) &&
      !state.lastFocusedElement.disabled
    ) {
      state.lastFocusedElement.focus();
    }
    state.lastFocusedElement = null;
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

  async function fetchCurrentAdmin() {
    const response = await fetch(API.me, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    return readJsonResponse(response);
  }

  async function fetchUsers() {
    const response = await fetch(API.users, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    const data = await readJsonResponse(response);
    if (!Array.isArray(data)) {
      throw new Error("Unexpected response format from the server.");
    }
    return data;
  }

  async function loadPageData(preserveStatus) {
    if (!preserveStatus) {
      hideStatus();
    }
    showLoading();

    try {
      const results = await Promise.all([fetchCurrentAdmin(), fetchUsers()]);
      state.currentAdmin = results[0];
      state.users = results[1];
      updateSummaryCounts();
      renderTable();
    } catch (error) {
      showError(
        error && error.message
          ? error.message
          : "Unable to load registered users right now.",
      );
    }
  }

  async function confirmRoleUpdate() {
    if (!state.pendingChange || state.isUpdating) {
      return;
    }

    const target = state.pendingChange.user;
    const newRole = state.pendingChange.newRole;

    if (isCurrentAdmin(target)) {
      closeConfirmModal();
      showStatus("You cannot change your own role.", "error");
      return;
    }

    state.isUpdating = true;
    confirmUpdateRoleBtn.disabled = true;
    cancelConfirmBtn.disabled = true;
    confirmUpdateRoleBtn.textContent = "Updating...";

    try {
      const response = await fetch(API.updateRole(target.id), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ role: newRole }),
      });

      const updatedUser = await readJsonResponse(response);
      state.isUpdating = false;
      closeConfirmModal();

      const updatedName =
        updatedUser &&
        typeof updatedUser.name === "string" &&
        updatedUser.name.trim()
          ? updatedUser.name.trim()
          : "User";
      showStatus(
        "Updated " +
          updatedName +
          "'s role to " +
          normalizeRole(updatedUser && updatedUser.role) +
          ". They may need to log out and log back in for changes to take effect.",
        "success",
      );

      await loadPageData(true);
    } catch (error) {
      state.isUpdating = false;
      closeConfirmModal();
      showStatus(
        error && error.message
          ? error.message
          : "Failed to update user role.",
        "error",
      );
    }
  }

  // Event listeners
  userSearchInput.addEventListener("input", function () {
    state.searchQuery = userSearchInput.value;
    if (state.users.length > 0 || !loadingState.hidden) {
      renderTable();
    }
  });

  filterChips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      const selected = chip.getAttribute("data-role-filter") || "ALL";
      state.roleFilter = selected;

      filterChips.forEach(function (btn) {
        const isActive = btn === chip;
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      });

      renderTable();
    });
  });

  clearFiltersBtn.addEventListener("click", function () {
    state.searchQuery = "";
    state.roleFilter = "ALL";
    userSearchInput.value = "";
    filterChips.forEach(function (btn) {
      const isAll = btn.getAttribute("data-role-filter") === "ALL";
      btn.classList.toggle("is-active", isAll);
      btn.setAttribute("aria-pressed", isAll ? "true" : "false");
    });
    renderTable();
  });

  refreshUsersBtn.addEventListener("click", function () {
    loadPageData(false);
  });

  retryBtn.addEventListener("click", function () {
    loadPageData(false);
  });

  closeConfirmModalBtn.addEventListener("click", closeConfirmModal);
  cancelConfirmBtn.addEventListener("click", closeConfirmModal);
  confirmUpdateRoleBtn.addEventListener("click", confirmRoleUpdate);

  confirmRoleModal.addEventListener("click", function (event) {
    if (event.target === confirmRoleModal) {
      closeConfirmModal();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !confirmRoleModal.hidden) {
      closeConfirmModal();
    }
  });

  loadPageData(false);
})();
