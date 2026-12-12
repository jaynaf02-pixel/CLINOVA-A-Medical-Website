(() => {
  const form = document.getElementById("recordUploadForm");
  const recordFile = document.getElementById("recordFile");
  const uploadButton = document.getElementById("uploadButton");
  const uploadMessage = document.getElementById("uploadMessage");
  const recordList = document.getElementById("recordList");
  const searchRecords = document.getElementById("searchRecords");
  if (!form || !recordFile || !uploadButton || !uploadMessage || !recordList || !searchRecords) return;
  const { request, currentUser, setMessage } = window.ClinovaAPI;
  const MAX_FILE_SIZE = 5 * 1024 * 1024;
  let records = [];

  function render() {
    const query = searchRecords.value.trim().toLowerCase();
    const filtered = records.filter((record) => `${record.title} ${record.originalName}`.toLowerCase().includes(query));
    recordList.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement("div"); empty.className = "empty-state";
      empty.innerHTML = records.length ? "<span>🔎</span><strong>No matching records</strong><p>Try a different search term.</p>" : "<span>📁</span><strong>No saved medical records</strong><p>Upload a PDF, JPG or PNG record to get started.</p>";
      recordList.append(empty); return;
    }
    filtered.forEach((record) => {
      const item = document.createElement("article"); item.className = "record-item";
      const details = document.createElement("div");
      const title = document.createElement("h3"); title.textContent = record.title || record.originalName;
      const filename = document.createElement("p"); filename.textContent = record.originalName;
      const date = document.createElement("small"); date.textContent = `Saved ${new Date(record.createdAt).toLocaleString()} · ${(record.size / 1024).toFixed(1)} KB`;
      details.append(title, filename, date);
      const actions = document.createElement("div"); actions.className = "record-actions";
      const tag = document.createElement("span"); tag.className = "record-tag"; tag.textContent = record.mimeType === "application/pdf" ? "PDF" : record.mimeType === "image/png" ? "PNG" : "JPG";
      const download = document.createElement("button"); download.type = "button"; download.className = "secondary-button"; download.textContent = "Download";
      download.addEventListener("click", () => { window.location.href = `/api/records/${encodeURIComponent(record.id)}/download`; });
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "text-button"; remove.textContent = "Delete";
      remove.addEventListener("click", () => deleteRecord(record.id, remove));
      actions.append(tag, download, remove); item.append(details, actions); recordList.append(item);
    });
  }

  async function loadRecords() {
    const result = await request("/api/records");
    records = result.data.records;
    render();
  }

  async function deleteRecord(id, button) {
    if (!window.confirm("Permanently delete this medical record?")) return;
    button.disabled = true;
    try {
      await request(`/api/records/${encodeURIComponent(id)}`, { method: "DELETE" });
      records = records.filter((record) => record.id !== id);
      render();
      setMessage(uploadMessage, "Medical record deleted.", "success");
    } catch (error) {
      setMessage(uploadMessage, error.message, "error");
      button.disabled = false;
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const file = recordFile.files?.[0];
    if (!file) { setMessage(uploadMessage, "Choose a file before uploading.", "error"); return; }
    if (file.size < 1 || file.size > MAX_FILE_SIZE) { setMessage(uploadMessage, "Choose a non-empty file no larger than 5 MB.", "error"); return; }
    const allowed = new Set(["application/pdf", "image/jpeg", "image/png"]);
    if (!allowed.has(file.type)) { setMessage(uploadMessage, "Only PDF, JPG and PNG files are allowed.", "error"); return; }

    const formData = new FormData();
    formData.append("record", file);
    formData.append("title", form.elements.title.value.trim());
    uploadButton.disabled = true; uploadButton.textContent = "Uploading…";
    setMessage(uploadMessage, "Uploading and saving the record…");
    try {
      const result = await request("/api/records/upload", { method: "POST", body: formData });
      records.unshift(result.data.record);
      render(); form.reset();
      setMessage(uploadMessage, result.message, "success");
    } catch (error) {
      setMessage(uploadMessage, error.message, "error");
    } finally {
      uploadButton.disabled = false; uploadButton.textContent = "Upload Record";
    }
  });

  searchRecords.addEventListener("input", render);
  (async () => {
    try {
      const user = await currentUser();
      if (user.role !== "patient" && user.role !== "admin") throw new Error("Medical records are available to patient accounts.");
      await loadRecords();
      setMessage(uploadMessage, "Your records are stored privately and are accessible only to your account.", "success");
    } catch (error) {
      form.hidden = true;
      recordList.innerHTML = '<div class="empty-state"><span>🔐</span><strong>Sign in to view medical records</strong><p>Create an account or log in first.</p><a href="auth.html">Login / Register</a></div>';
      setMessage(uploadMessage, error.message, "error");
    }
  })();
})();
