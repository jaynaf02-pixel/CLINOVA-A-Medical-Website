(() => {
  const status = document.getElementById("doctorApiStatus");
  const list = document.getElementById("doctorList");
  const profilePanel = document.getElementById("doctorProfilePanel");
  const profileForm = document.getElementById("doctorProfileForm");
  const profileMessage = document.getElementById("doctorProfileMessage");
  if (!list) return;
  const { request, currentUser, setMessage } = window.ClinovaAPI;

  function renderDoctors(doctors) {
    list.replaceChildren();
    if (!doctors.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = "<span>🩺</span><strong>No verified doctor profiles yet</strong><p>Doctor accounts must submit a profile and receive administrator verification before appearing here.</p>";
      list.append(empty);
      return;
    }
    doctors.forEach((doctor) => {
      const card = document.createElement("article");
      card.className = "doctor-card";
      const title = document.createElement("h3"); title.textContent = doctor.fullName;
      const specialization = document.createElement("p"); specialization.className = "doctor-specialty"; specialization.textContent = doctor.specialization;
      const qualifications = document.createElement("p"); qualifications.textContent = doctor.qualification;
      const experience = document.createElement("p"); experience.textContent = `${doctor.experienceYears} year${doctor.experienceYears === 1 ? "" : "s"} experience`;
      const clinic = document.createElement("p"); clinic.textContent = doctor.clinicName || "Clinic not specified";
      const fee = document.createElement("p"); fee.textContent = `Consultation fee: ₹${Number(doctor.consultationFee || 0).toLocaleString("en-IN")}`;
      const languages = document.createElement("p"); languages.textContent = `Languages: ${(doctor.languages || []).join(", ") || "Not specified"}`;
      const bio = document.createElement("p"); bio.textContent = doctor.bio || "";
      const link = document.createElement("a"); link.className = "feature-link"; link.href = `bookings.html?doctor=${encodeURIComponent(doctor.id)}`; link.textContent = "Request an appointment →";
      card.append(title, specialization, qualifications, experience, clinic, fee, languages, bio, link);
      list.append(card);
    });
  }

  async function load() {
    try {
      const result = await request("/api/doctors");
      renderDoctors(result.data.doctors);
      status.textContent = `${result.data.doctors.length} verified doctor${result.data.doctors.length === 1 ? "" : "s"}`;
      status.className = "status-pill status-live";
    } catch (error) {
      status.textContent = "Unavailable";
      status.className = "status-pill status-pending";
      list.innerHTML = `<div class="empty-state"><span>🔐</span><strong>Could not load doctor directory</strong><p>${window.ClinovaAPI.escapeHtml(error.message)}. Try again after signing in and starting the backend.</p><a href="auth.html">Login / Register</a></div>`;
    }
  }

  async function prepareDoctorForm() {
    try {
      const user = await currentUser();
      if (user.role === "doctor") {
        profilePanel.hidden = false;
        const result = await request("/api/doctors/my-profile");
        const profile = result.data.profile;
        if (profile) {
          for (const [key, value] of Object.entries({
            specialization: profile.specialization,
            qualification: profile.qualification,
            experienceYears: profile.experienceYears,
            consultationFee: profile.consultationFee,
            clinicName: profile.clinicName,
            languages: (profile.languages || []).join(", "),
            bio: profile.bio,
          })) if (profileForm.elements[key]) profileForm.elements[key].value = value ?? "";
          setMessage(profileMessage, profile.isVerified ? "Your profile is verified." : "Your profile is saved and awaiting verification.", "info");
        }
      }
    } catch {
      // Public directory remains visible while signed out.
    }
  }

  profileForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = profileForm.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(profileForm));
    button.disabled = true;
    try {
      const result = await request("/api/doctors/profile", { method: "POST", body: data });
      setMessage(profileMessage, result.message, "success");
      await load();
    } catch (error) {
      setMessage(profileMessage, error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  load();
  prepareDoctorForm();
})();
