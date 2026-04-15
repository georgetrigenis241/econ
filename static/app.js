document.addEventListener("DOMContentLoaded", () => {
  const dropZone = document.getElementById("drop-zone");
  const fileInput = document.getElementById("file-input");
  const progressArea = document.getElementById("progress-area");
  const docsList = document.getElementById("documents-list");
  const typesContainer = document.getElementById("supported-types");

  loadAllowedTypes();
  loadDocuments();

  dropZone.addEventListener("click", (e) => {
    if (e.target.tagName !== "LABEL" && e.target.tagName !== "INPUT") {
      fileInput.click();
    }
  });

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("drag-over");
  });

  dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("drag-over");
  });

  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("drag-over");
    if (e.dataTransfer.files.length) {
      uploadFiles(e.dataTransfer.files);
    }
  });

  fileInput.addEventListener("change", () => {
    if (fileInput.files.length) {
      uploadFiles(fileInput.files);
      fileInput.value = "";
    }
  });

  async function loadAllowedTypes() {
    try {
      const res = await fetch("/api/allowed-types");
      const data = await res.json();
      typesContainer.innerHTML = data.extensions
        .map((ext) => `<span class="type-badge">${ext}</span>`)
        .join("");
    } catch {
      typesContainer.innerHTML = "";
    }
  }

  async function loadDocuments() {
    try {
      const res = await fetch("/api/documents");
      const data = await res.json();
      renderDocuments(data.documents);
    } catch {
      docsList.innerHTML = '<p class="empty-state">Failed to load documents.</p>';
    }
  }

  function renderDocuments(docs) {
    if (!docs || docs.length === 0) {
      docsList.innerHTML = '<p class="empty-state">No documents uploaded yet.</p>';
      return;
    }

    docs.sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at));

    docsList.innerHTML = docs
      .map(
        (doc) => `
      <div class="doc-card" data-id="${doc.id}">
        <div class="doc-ext">${doc.ext.replace(".", "")}</div>
        <div class="doc-info">
          <div class="doc-name" title="${esc(doc.original_name)}">${esc(doc.original_name)}</div>
          <div class="doc-meta">${doc.human_size} &middot; ${doc.category} &middot; ${friendlyDate(doc.uploaded_at)}</div>
        </div>
        <div class="doc-actions">
          <a class="icon-btn" href="/uploads/${doc.id}" target="_blank" title="Download">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
          </a>
          <button class="icon-btn delete" onclick="deleteDoc('${doc.id}')" title="Delete">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6"/><path d="M14 11v6"/>
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
            </svg>
          </button>
        </div>
      </div>`
      )
      .join("");
  }

  async function uploadFiles(files) {
    const formData = new FormData();
    const items = [];

    for (const file of files) {
      formData.append("files", file);
      const el = document.createElement("div");
      el.className = "progress-item";
      el.innerHTML = `
        <span class="name">${esc(file.name)}</span>
        <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:0%"></div></div>
        <span class="status uploading">Uploading&hellip;</span>`;
      progressArea.appendChild(el);
      items.push(el);
    }

    try {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/upload");

      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 100);
          items.forEach((el) => {
            el.querySelector(".progress-bar-fill").style.width = pct + "%";
          });
        }
      });

      xhr.addEventListener("load", () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const data = JSON.parse(xhr.responseText);
          data.results.forEach((r, i) => {
            const el = items[i];
            if (!el) return;
            const bar = el.querySelector(".progress-bar-fill");
            const status = el.querySelector(".status");
            if (r.success) {
              bar.style.width = "100%";
              status.textContent = "Done";
              status.className = "status done";
            } else {
              bar.style.width = "100%";
              bar.style.background = "var(--danger)";
              status.textContent = r.error || "Failed";
              status.className = "status error";
            }
          });
        } else {
          items.forEach((el) => {
            el.querySelector(".status").textContent = "Error";
            el.querySelector(".status").className = "status error";
          });
        }
        loadDocuments();
        setTimeout(() => {
          items.forEach((el) => el.remove());
        }, 4000);
      });

      xhr.addEventListener("error", () => {
        items.forEach((el) => {
          el.querySelector(".status").textContent = "Network error";
          el.querySelector(".status").className = "status error";
        });
      });

      xhr.send(formData);
    } catch {
      items.forEach((el) => {
        el.querySelector(".status").textContent = "Error";
        el.querySelector(".status").className = "status error";
      });
    }
  }

  window.deleteDoc = async function (id) {
    if (!confirm("Delete this document?")) return;
    try {
      await fetch(`/api/documents/${id}`, { method: "DELETE" });
      loadDocuments();
    } catch {
      alert("Failed to delete document.");
    }
  };

  function esc(s) {
    const d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML;
  }

  function friendlyDate(iso) {
    try {
      const d = new Date(iso + "Z");
      return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    } catch {
      return iso;
    }
  }
});
