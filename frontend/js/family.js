(() => {
  const form = document.getElementById("familyForm");
  const list = document.getElementById("familyList");
  const message = document.getElementById("familyMessage");
  const count = document.getElementById("familyCount");
  if (!form || !list) return;

  const { request, currentUser, setMessage } = window.ClinovaAPI;
  let members = [];

  function render() {
    count.textContent = `${members.length} saved family profile${members.length === 1 ? "" : "s"}`;
    list.replaceChildren();
    if (!members.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = "<span>👥</span><strong>No family profiles yet</strong><p>Add a family member using the form.</p>";
      list.append(empty);
      return;
    }

    members.forEach((member) => {
      const card = document.createElement("article");
      card.className = "member-card";
      const top = document.createElement("div");
      top.className = "member-card-top";
      const identity = document.createElement("div");
      const heading = document.createElement("h3"); heading.textContent = member.name;
      const relation = document.createElement("p"); relation.textContent = member.relation;
      identity.append(heading, relation);
      const badge = document.createElement("span"); badge.className = "status-pill status-live"; badge.textContent = "Saved";
      top.append(identity, badge);
      const meta = document.createElement("div"); meta.className = "member-meta";
      const dob = document.createElement("span"); dob.textContent = `DOB: ${new Date(member.dateOfBirth).toLocaleDateString()}`;
      const blood = document.createElement("span"); blood.textContent = `Blood group: ${member.bloodGroup || "Not provided"}`;
      meta.append(dob, blood);
      const conditions = document.createElement("p"); conditions.textContent = `Conditions: ${(member.conditions || []).join(", ") || "Not provided"}`;
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "text-button"; remove.textContent = "Remove profile";
      remove.addEventListener("click", () => removeMember(member.id, remove));
      card.append(top, meta, conditions, remove);
      list.append(card);
    });
  }

  async function loadMembers() {
    try {
      const user = await currentUser();
      if (user.role !== "patient" && user.role !== "admin") {
        throw new Error("Family profiles are available to patient accounts. Sign in with a patient account.");
      }
      const result = await request("/api/family");
      members = result.data.members;
      render();
      setMessage(message, "Family profiles are connected to your account and saved in MongoDB.", "success");
    } catch (error) {
      count.textContent = "Sign-in required";
      list.innerHTML = '<div class="empty-state"><span>🔐</span><strong>Unable to load family profiles</strong><p>Sign in with a patient account to continue.</p><a href="auth.html">Open Login / Register</a></div>';
      setMessage(message, error.message, "error");
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(form));
    data.conditions = String(data.conditions || "").split(",").map((item) => item.trim()).filter(Boolean);
    button.disabled = true;
    setMessage(message, "Saving family member to MongoDB…");
    try {
      const result = await request("/api/family", { method: "POST", body: data });
      members.unshift(result.data.member);
      render();
      form.reset();
      setMessage(message, result.message, "success");
    } catch (error) {
      setMessage(message, error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  async function removeMember(id, button) {
    if (!window.confirm("Remove this family member from your account?")) return;
    button.disabled = true;
    try {
      await request(`/api/family/${encodeURIComponent(id)}`, { method: "DELETE" });
      members = members.filter((member) => member.id !== id);
      render();
      setMessage(message, "Family member removed.", "success");
    } catch (error) {
      setMessage(message, error.message, "error");
      button.disabled = false;
    }
  }

  loadMembers();
})();
