(() => {
  const details = document.getElementById("profileDetails");
  const message = document.getElementById("profileMessage");
  const logout = document.getElementById("logoutButton");
  const { currentUser, logout: logoutUser, setMessage, escapeHtml } = window.ClinovaAPI;

  (async () => {
    try {
      const user = await currentUser();
      details.innerHTML = [
        `<p><strong>Name:</strong> ${escapeHtml(user.fullName)}</p>`,
        `<p><strong>Phone:</strong> ${escapeHtml(user.phone)}</p>`,
        `<p><strong>Role:</strong> ${escapeHtml(user.role)}</p>`,
        `<p><strong>Approval status:</strong> ${escapeHtml(user.approvalStatus)}</p>`,
      ].join("");
    } catch (error) {
      details.textContent = "You are not signed in. Please log in to view your account.";
      setMessage(message, error.message, "error");
    }
  })();

  logout.addEventListener("click", async () => {
    logout.disabled = true;
    try {
      await logoutUser();
    } catch (error) {
      setMessage(message, error.message, "error");
      logout.disabled = false;
    }
  });
})();
