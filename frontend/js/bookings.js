(() => {
  const form = document.getElementById("bookingForm");
  const list = document.getElementById("bookingList");
  const message = document.getElementById("bookingMessage");
  const doctorSelect = document.getElementById("bookingDoctor");
  const patientSelect = document.getElementById("bookingPatient");
  if (!form || !list) return;
  const { request, currentUser, setMessage } = window.ClinovaAPI;

  const now = new Date();
  form.elements.date.min = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  let user = null;

  function renderAppointments(appointments) {
    list.replaceChildren();
    if (!appointments.length) {
      const empty = document.createElement("div"); empty.className = "empty-state";
      empty.innerHTML = "<span>📅</span><strong>No appointments yet</strong><p>Verified doctor appointment requests will appear here.</p>";
      list.append(empty); return;
    }
    appointments.forEach((appointment) => {
      const card = document.createElement("article"); card.className = "booking-card";
      const top = document.createElement("div"); top.className = "member-card-top";
      const title = document.createElement("h3"); title.textContent = appointment.doctor?.fullName || "Doctor";
      const badge = document.createElement("span"); badge.className = "status-pill status-live"; badge.textContent = appointment.status;
      top.append(title, badge);
      const patient = document.createElement("p"); patient.textContent = `Patient: ${appointment.patientName}`;
      const date = document.createElement("p"); date.textContent = `Date: ${new Date(appointment.scheduledAt).toLocaleString()}`;
      const reason = document.createElement("p"); reason.textContent = `Reason: ${appointment.reason || "Not provided"}`;
      card.append(top, patient, date, reason);
      if (user?.role === "patient" && ["requested", "confirmed"].includes(appointment.status)) {
        const cancel = document.createElement("button"); cancel.type = "button"; cancel.className = "text-button"; cancel.textContent = "Cancel request";
        cancel.addEventListener("click", () => updateStatus(appointment.id, "cancelled", cancel)); card.append(cancel);
      }
      if (user?.role === "doctor" && appointment.status === "requested") {
        const actions = document.createElement("div"); actions.className = "form-actions";
        for (const state of ["confirmed", "rejected"]) {
          const button = document.createElement("button"); button.type = "button"; button.className = state === "confirmed" ? "primary-button" : "secondary-button"; button.textContent = state === "confirmed" ? "Confirm" : "Reject";
          button.addEventListener("click", () => updateStatus(appointment.id, state, button)); actions.append(button);
        }
        card.append(actions);
      }
      list.append(card);
    });
  }

  async function updateStatus(id, status, button) {
    button.disabled = true;
    try {
      await request(`/api/appointments/${encodeURIComponent(id)}/status`, { method: "PATCH", body: { status } });
      await loadAppointments();
      setMessage(message, `Appointment ${status}.`, "success");
    } catch (error) {
      setMessage(message, error.message, "error");
      button.disabled = false;
    }
  }

  async function loadAppointments() {
    const result = await request("/api/appointments");
    renderAppointments(result.data.appointments);
  }

  async function loadOptions() {
    const doctorsResult = await request("/api/doctors");
    const familyResult = user?.role === "patient"
      ? await request("/api/family")
      : { data: { members: [] } };
    doctorSelect.replaceChildren(new Option("Choose a verified doctor", ""));
    doctorsResult.data.doctors.forEach((doctor) => doctorSelect.add(new Option(`${doctor.fullName} · ${doctor.specialization}`, doctor.id)));
    patientSelect.replaceChildren(new Option("Myself", ""));
    familyResult.data.members.forEach((member) => patientSelect.add(new Option(`${member.name} (${member.relation})`, member.id)));
    const doctorParam = new URLSearchParams(window.location.search).get("doctor");
    if (doctorParam && [...doctorSelect.options].some((option) => option.value === doctorParam)) doctorSelect.value = doctorParam;
    if (!doctorsResult.data.doctors.length) setMessage(message, "No verified doctors are available yet. Doctor profiles must be approved before booking.", "info");
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector('button[type="submit"]');
    const values = Object.fromEntries(new FormData(form));
    const scheduledAt = new Date(`${values.date}T${values.time}`);
    if (scheduledAt <= new Date()) { setMessage(message, "Choose a future date and time.", "error"); return; }
    button.disabled = true;
    try {
      const result = await request("/api/appointments", {
        method: "POST",
        body: { doctorId: values.doctorId, familyMemberId: values.familyMemberId || null, scheduledAt: scheduledAt.toISOString(), reason: values.reason },
      });
      setMessage(message, result.message, "success");
      form.reset();
      await Promise.all([loadOptions(), loadAppointments()]);
    } catch (error) {
      setMessage(message, error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  (async () => {
    try {
      user = await currentUser();
      // The API only allows patient accounts to create booking requests.
      // Hide the form for doctors and administrators to avoid offering an action
      // that the backend will reject.
      if (user.role !== "patient") {
        form.hidden = true;
      }

      if (user.role === "doctor" && user.approvalStatus !== "approved") {
        setMessage(message, "Your doctor account is awaiting administrator approval.", "info");
        list.innerHTML = '<div class="empty-state"><span>⏳</span><strong>Approval pending</strong><p>Appointments become available after your doctor account is approved.</p></div>';
        return;
      }

      if (user.role === "patient") {
        await loadOptions();
      } else if (user.role === "admin") {
        setMessage(message, "Administrator view: you can review appointment requests, but booking is reserved for patient accounts.", "info");
      }
      await loadAppointments();
    } catch (error) {
      form.hidden = true;
      list.innerHTML = '<div class="empty-state"><span>🔐</span><strong>Sign in to view appointments</strong><p>Create an account or log in first.</p><a href="auth.html">Login / Register</a></div>';
      setMessage(message, error.message, "error");
    }
  })();
})();
