document
  .getElementById("loginForm")
  .addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const message = document.getElementById("message");

    message.style.color = "#101d35";
    message.textContent = "Please wait...";

    try {
      const response = await fetch("/api/users/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const responseText = await response.text();
      let result;

      try {
        result = JSON.parse(responseText);
      } catch {
        result = responseText;
      }

      if (response.ok) {
        if (result && typeof result === "object" && result.role === "ADMIN") {
          window.location.href = "/admin-dashboard";
        } else if (
          result &&
          typeof result === "object" &&
          result.role === "STUDENT"
        ) {
          window.location.href = "/student-dashboard";
        } else if (
          result &&
          typeof result === "object" &&
          result.role === "UPLOADER"
        ) {
          window.location.href = "/uploader-dashboard";
        } else {
          message.style.color = "red";
          message.textContent = "User role not recognized.";
        }
      } else {
        message.style.color = "red";
        message.textContent =
          typeof result === "string" && result.trim().length > 0
            ? result
            : (result &&
                typeof result === "object" &&
                typeof result.message === "string" &&
                result.message.trim().length > 0
                ? result.message
                : "Invalid email or password.");
      }
    } catch (error) {
      message.style.color = "red";
      message.textContent = "Unable to connect to the server.";
    }
  });
