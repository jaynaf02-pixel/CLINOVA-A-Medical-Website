(() => {
  const list = document.getElementById("pendingDoctorList");
  const message = document.getElementById("adminMessage");
  const { request, currentUser, setMessage } = window.ClinovaAPI;
  if (!list) return;

  function render(doctors) {
    list.replaceChildren();
    if (!doctors.length) {
      const empty = document.createElement("div"); empty.className = "empty-state";
      empty.innerHTML = "<span>✅</span><strong>No doctor profiles awaiting review</strong><p>Newly submitted profiles will appear here.</p>";
      list.append(empty); return;
    }
    doctors.forEach((doctor) => {
      const card = document.createElement("article"); card.className = "doctor-card";
      const title = document.createElement("h3"); title.textContent = doctor.fullName;
      const phone = document.createElement("p"); phone.textContent = `Phone: ${doctor.phone || "Not available"}`;
      const specialization = document.createElement("p"); specialization.textContent = doctor.specialization;
      const qualification = document.createElement("p"); qualification.textContent = doctor.qualification;
      const experience = document.createElement("p"); experience.textContent = `${doctor.experienceYears} years experience`;
      const buttons = document.createElement("div"); buttons.className = "form-actions";
      for (const approved of [true, false]) {
        const button = document.createElement("button"); button.type = "button"; button.className = approved ? "primary-button" : "secondary-button"; button.textContent = approved ? "Approve" : "Reject";
        button.addEventListener("click", async () => {
          button.disabled = true;
          try {
            const result = await request(`/api/doctors/admin/${encodeURIComponent(doctor.id)}/verify`, { method: "PATCH", body: { approved } });
            setMessage(message, result.message, "success");
            await load();
          } catch (error) { setMessage(message, error.message, "error"); button.disabled = false; }
        });
        buttons.append(button);
      }
      card.append(title, phone, specialization, qualification, experience, buttons); list.append(card);
    });
  }

  async function load() {
    try { const result = await request("/api/doctors/admin/pending"); render(result.data.doctors); }
    catch (error) { list.innerHTML = `<div class="empty-state"><strong>Could not load approval queue</strong><p>${window.ClinovaAPI.escapeHtml(error.message)}</p></div>`; }
  }

  currentUser().then((user) => {
    if (user.role !== "admin") throw new Error("Administrator access is required.");
    load();
  }).catch((error) => setMessage(message, error.message, "error"));
})();
