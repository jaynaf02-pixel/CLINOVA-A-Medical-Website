// Shared same-origin API helper. The session cookie is HttpOnly and is never read by JavaScript.
(() => {
  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    const hasFormData = options.body instanceof FormData;
    let body = options.body;
    if (body && !hasFormData && typeof body !== "string") {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(path, {
        ...options,
        headers,
        body,
        credentials: "same-origin",
        cache: "no-store",
      });
    } catch (error) {
      if (error?.name === "AbortError") throw new Error("The request timed out. Please try again.");
      throw new Error("Cannot reach the Clinova backend. Open Clinova at http://localhost:8000 and confirm the server is running.");
    }
    const contentType = response.headers.get("content-type") || "";
    const payload = contentType.includes("application/json") ? await response.json() : null;
    if (!response.ok || payload?.success === false) {
      throw new Error(payload?.message || `Request failed (${response.status}).`);
    }
    return payload || {};
  }

  async function currentUser() {
    const response = await request("/api/auth/me");
    return response.data.user;
  }

  async function logout() {
    await request("/api/auth/logout", { method: "POST" });
    window.location.replace("auth.html");
  }

  function setMessage(element, text, state = "info") {
    if (!element) return;
    element.textContent = text;
    element.dataset.state = state;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
  }

  window.ClinovaAPI = { request, currentUser, logout, setMessage, escapeHtml };

  // Shared sign-out handler used by the sidebar link on every page.
  document.addEventListener("click", async (event) => {
    const link = event.target.closest("[data-clinova-logout]");
    if (!link) return;
    event.preventDefault();
    if (link.dataset.busy === "true") return;
    link.dataset.busy = "true";
    link.textContent = "Logging out…";
    try {
      await logout();
    } catch (error) {
      link.dataset.busy = "false";
      link.textContent = "Log out";
      window.alert(`Clinova could not complete sign-out: ${error.message}`);
    }
  });

  document.addEventListener("DOMContentLoaded", async () => {
    const topbar = document.querySelector(".topbar p");
    if (!topbar) return;
    try {
      const user = await currentUser();
      topbar.textContent = `Signed in as ${user.fullName} · ${user.role}${user.approvalStatus === "pending" ? " · approval pending" : ""}`;
      if (user.role === "admin") {
        const navigation = document.querySelector(".sidebar nav");
        if (navigation && !navigation.querySelector('a[href="admin.html"]')) {
          const adminLink = document.createElement("a");
          adminLink.href = "admin.html";
          adminLink.textContent = "Doctor approvals";
          navigation.append(adminLink);
        }
      }
    } catch {
      // Keep each page usable while signed out; individual modules show their own sign-in prompt.
    }
  });
})();
