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

  const MAX_FILE_SIZE = 25 * 1024 * 1024;

  const form = document.getElementById("addResourceForm");
  const titleInput = document.getElementById("resourceTitle");
  const authorInput = document.getElementById("authorName");
  const descriptionInput = document.getElementById("resourceDescription");
  const branchSelect = document.getElementById("engineeringBranch");
  const subjectSelect = document.getElementById("resourceSubject");
  const typeSelect = document.getElementById("resourceType");
  const fileInput = document.getElementById("resourceFile");
  const resetButton = document.getElementById("resetFormBtn");
  const statusMessage = document.getElementById("statusMessage");

  const titleError = document.getElementById("resourceTitleError");
  const branchError = document.getElementById("engineeringBranchError");
  const fileError = document.getElementById("resourceUrlError");

  function setStatus(type, message) {
    statusMessage.className = "status-area";

    if (!message) {
      statusMessage.textContent = "";
      return;
    }

    statusMessage.textContent = message;
    statusMessage.classList.add("is-visible", type);
  }

  function setFieldError(input, error, message) {
    error.textContent = message;

    if (message) {
      input.classList.add("input-invalid");
      input.setAttribute("aria-invalid", "true");
    } else {
      input.classList.remove("input-invalid");
      input.removeAttribute("aria-invalid");
    }
  }

  function clearErrors() {
    setFieldError(titleInput, titleError, "");
    setFieldError(branchSelect, branchError, "");
    setFieldError(fileInput, fileError, "");
  }

  function updateSubjectOptions(branch) {
    subjectSelect.innerHTML = "";

    const subjects = BRANCH_SUBJECTS[branch] || [];
    const placeholder = document.createElement("option");

    placeholder.value = "";

    if (!subjects.length) {
      placeholder.textContent = "Select an engineering branch first";
      subjectSelect.appendChild(placeholder);
      subjectSelect.disabled = true;
      return;
    }

    placeholder.textContent = "Select a subject";
    subjectSelect.appendChild(placeholder);

    subjects.forEach(function (subject) {
      const option = document.createElement("option");
      option.value = subject;
      option.textContent = subject;
      subjectSelect.appendChild(option);
    });

    subjectSelect.disabled = false;
  }

  function validateForm() {
    clearErrors();

    if (!titleInput.value.trim()) {
      setFieldError(titleInput, titleError, "Resource title is required.");
      titleInput.focus();
      return false;
    }

    if (!authorInput.value.trim()) {
      setStatus("status-error", "Author name is required.");
      authorInput.focus();
      return false;
    }

    if (!branchSelect.value) {
      setFieldError(
        branchSelect,
        branchError,
        "Please select an engineering branch.",
      );
      branchSelect.focus();
      return false;
    }

    const file = fileInput.files[0];

    if (!file) {
      setFieldError(fileInput, fileError, "Please select a PDF file.");
      fileInput.focus();
      return false;
    }

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setFieldError(fileInput, fileError, "Only PDF files are allowed.");
      fileInput.focus();
      return false;
    }

    if (file.size > MAX_FILE_SIZE) {
      setFieldError(fileInput, fileError, "PDF must not exceed 25 MB.");
      fileInput.focus();
      return false;
    }

    if (file.size === 0) {
      setFieldError(fileInput, fileError, "The selected file is empty.");
      fileInput.focus();
      return false;
    }

    return true;
  }

  async function readResponse(response) {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}.`,
      );
    }

    return data;
  }

  async function submitResource() {
    const file = fileInput.files[0];

    // Step 1: Upload the PDF.
    const uploadData = new FormData();
    uploadData.append("file", file);

    setStatus("status-info", "Uploading PDF...");

    const uploadResponse = await fetch("/api/books/upload", {
      method: "POST",
      credentials: "same-origin",
      body: uploadData,
    });

    const uploadedFile = await readResponse(uploadResponse);

    if (!uploadedFile.url) {
      throw new Error("PDF uploaded, but the server did not return its URL.");
    }

    // Step 2: Preserve subject and resource type in the description.
    let description = descriptionInput.value.trim();
    const metadata = [];

    if (subjectSelect.value) {
      metadata.push("Subject: " + subjectSelect.value);
    }

    if (typeSelect.value) {
      metadata.push("Resource Type: " + typeSelect.value);
    }

    if (metadata.length) {
      description += (description ? "\n\n" : "") + metadata.join("\n");
    }

    // Step 3: Save the resource details.
    const bookData = {
      title: titleInput.value.trim(),
      author: authorInput.value.trim(),
      description: description,
      category: branchSelect.value,
      resourceUrl: uploadedFile.url,
    };

    setStatus("status-info", "Saving resource details...");

    const saveResponse = await fetch("/api/books", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(bookData),
    });

    await readResponse(saveResponse);

    setStatus(
      "status-success",
      "Resource submitted successfully! It may require admin approval before appearing in the library.",
    );

    form.reset();
    updateSubjectOptions("");
    clearErrors();
  }

  branchSelect.addEventListener("change", function () {
    updateSubjectOptions(branchSelect.value);
    setFieldError(branchSelect, branchError, "");
  });

  titleInput.addEventListener("input", function () {
    setFieldError(titleInput, titleError, "");
  });

  fileInput.addEventListener("change", function () {
    setFieldError(fileInput, fileError, "");

    const file = fileInput.files[0];

    if (file) {
      setStatus("status-neutral", "Selected PDF: " + file.name);
    }
  });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (!validateForm()) {
      return;
    }

    const submitButton = form.querySelector('button[type="submit"]');

    submitButton.disabled = true;
    submitButton.textContent = "Uploading...";

    try {
      await submitResource();
    } catch (error) {
      setStatus(
        "status-error",
        error.message || "Something went wrong while uploading.",
      );
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Add Resource";
    }
  });

  resetButton.addEventListener("click", function () {
    form.reset();
    updateSubjectOptions("");
    clearErrors();
    setStatus("status-neutral", "Form cleared.");
  });

  updateSubjectOptions("");
})();
