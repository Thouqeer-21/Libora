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

  const form = document.getElementById("addResourceForm");
  const titleInput = document.getElementById("resourceTitle");
  const branchSelect = document.getElementById("engineeringBranch");
  const subjectSelect = document.getElementById("resourceSubject");
  const urlInput = document.getElementById("resourceUrl");
  const resetButton = document.getElementById("resetFormBtn");
  const statusMessage = document.getElementById("statusMessage");

  const titleError = document.getElementById("resourceTitleError");
  const branchError = document.getElementById("engineeringBranchError");
  const urlError = document.getElementById("resourceUrlError");

  function setStatus(type, text) {
    statusMessage.className = "status-area";
    if (!text) {
      statusMessage.textContent = "";
      return;
    }
    statusMessage.textContent = text;
    statusMessage.classList.add("is-visible", type);
  }

  function setFieldError(inputEl, errorEl, message) {
    errorEl.textContent = message;
    if (message) {
      inputEl.classList.add("input-invalid");
      inputEl.setAttribute("aria-invalid", "true");
    } else {
      inputEl.classList.remove("input-invalid");
      inputEl.removeAttribute("aria-invalid");
    }
  }

  function clearAllErrors() {
    setFieldError(titleInput, titleError, "");
    setFieldError(branchSelect, branchError, "");
    setFieldError(urlInput, urlError, "");
  }

  function updateSubjectOptions(selectedBranch) {
    subjectSelect.innerHTML = "";
    const subjects = BRANCH_SUBJECTS[selectedBranch] || [];

    const placeholderOption = document.createElement("option");
    placeholderOption.value = "";

    if (subjects.length === 0) {
      placeholderOption.textContent = "Select an engineering branch first";
      subjectSelect.appendChild(placeholderOption);
      subjectSelect.disabled = true;
      return;
    }

    placeholderOption.textContent = "Select a subject";
    subjectSelect.appendChild(placeholderOption);

    subjects.forEach(function (subject) {
      const option = document.createElement("option");
      option.value = subject;
      option.textContent = subject;
      subjectSelect.appendChild(option);
    });

    subjectSelect.disabled = false;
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

  function validateForm() {
    clearAllErrors();
    const errors = [];
    let firstInvalidField = null;

    const titleValue = titleInput.value.trim();
    const branchValue = branchSelect.value.trim();
    const urlValue = urlInput.value.trim();

    if (!titleValue) {
      const msg = "Resource Title is required.";
      setFieldError(titleInput, titleError, msg);
      errors.push(msg);
      firstInvalidField = firstInvalidField || titleInput;
    }

    if (!branchValue) {
      const msg = "Please select an Engineering Branch.";
      setFieldError(branchSelect, branchError, msg);
      errors.push(msg);
      firstInvalidField = firstInvalidField || branchSelect;
    }

    if (urlValue && !isValidHttpUrl(urlValue)) {
      const msg =
        "Please enter a valid URL starting with http:// or https://.";
      setFieldError(urlInput, urlError, msg);
      errors.push(msg);
      firstInvalidField = firstInvalidField || urlInput;
    }

    if (errors.length > 0) {
      setStatus("status-error", errors.join(" "));
      if (firstInvalidField) {
        firstInvalidField.focus();
      }
      return false;
    }

    return true;
  }

  branchSelect.addEventListener("change", function () {
    updateSubjectOptions(branchSelect.value);
    if (branchSelect.value.trim()) {
      setFieldError(branchSelect, branchError, "");
    }
  });

  titleInput.addEventListener("input", function () {
    if (titleInput.value.trim()) {
      setFieldError(titleInput, titleError, "");
    }
  });

  urlInput.addEventListener("input", function () {
    const val = urlInput.value.trim();
    if (!val || isValidHttpUrl(val)) {
      setFieldError(urlInput, urlError, "");
    }
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    if (!validateForm()) {
      return;
    }

    const titleValue = titleInput.value.trim();
    setStatus(
      "status-info",
      'Validation passed for "' +
        titleValue +
        '", but backend submission is not connected yet. This resource has not been saved.'
    );
  });

  resetButton.addEventListener("click", function () {
    form.reset();
    updateSubjectOptions("");
    clearAllErrors();
    setStatus("status-neutral", "Form cleared.");
  });

  updateSubjectOptions("");
})();
