(() => {
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const { request, setMessage } = window.ClinovaAPI;

  loginForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!loginForm.reportValidity()) return;
    const button = loginForm.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(loginForm));
    button.disabled = true;
    setMessage(document.getElementById("loginMessage"), "Signing in…");
    try {
      const result = await request("/api/auth/login", { method: "POST", body: data });
      setMessage(document.getElementById("loginMessage"), result.message, "success");
      window.location.href = "index.html";
    } catch (error) {
      setMessage(document.getElementById("loginMessage"), error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  registerForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!registerForm.reportValidity()) return;
    const button = registerForm.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(registerForm));
    button.disabled = true;
    setMessage(document.getElementById("registerMessage"), "Creating your account…");
    try {
      const result = await request("/api/auth/register", { method: "POST", body: data });
      setMessage(document.getElementById("registerMessage"), result.message, "success");
      registerForm.reset();
      if (result.data?.user?.role === "doctor") {
        window.location.href = "doctors.html";
      } else {
        window.location.href = "index.html";
      }
    } catch (error) {
      setMessage(document.getElementById("registerMessage"), error.message, "error");
    } finally {
      button.disabled = false;
    }
  });
})();
