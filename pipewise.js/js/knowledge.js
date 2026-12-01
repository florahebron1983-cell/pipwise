
"use strict";

/* ==========================================
   PIPEWISE KNOWLEDGE LIBRARY sb_publishable_QIU2m6XCLptlzqCERsQcBw_7iaUOBec
   Search | Category | Media | Edit | Delete
   ========================================== */

document.addEventListener("DOMContentLoaded", () => {
  initializeKnowledgeLibrary();
});

async function initializeKnowledgeLibrary() {
  const $ = id => document.getElementById(id);

  const container = $("knowledgeContainer");
  const loading = $("knowledgeLoading");
  const searchInput = $("searchInput");
  const totalCount = $("totalCount");

  const modal = $("editKnowledgeModal");
  const editForm = $("editKnowledgeForm");
  const message = $("editKnowledgeMessage");
  const saveButton = $("saveKnowledgeEditBtn");

  if (!container) {
    console.error("Knowledge: #knowledgeContainer is missing.");
    return;
  }

  let knowledgeItems = [];
  let currentUser = null;
  let currentCompanyId = null;
  let selectedFiles = [];
  let previewURLs = [];
  let busy = false;

  let categoryFilter = $("knowledgeCategoryFilter");
  let resetButton = $("resetKnowledgeFilters");

  const MAX_PHOTO_SIZE = 8 * 1024 * 1024;
  const MAX_VIDEO_SIZE = 50 * 1024 * 1024;

  /* ------------------------------
     DATABASE
  ------------------------------ */

  function getClient() {
    const client = window.pipewiseDB;

    if (!client) {
      throw new Error("Database connection is not ready.");
    }

    return client;
  }

  /* ------------------------------
     HELPERS
  ------------------------------ */

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function formatDate(value) {
    if (!value) return "Recently added";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Recently added";
    }

    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function showLoading(show) {
    loading?.classList.toggle("show", show);
  }

  function notify(text, type = "success") {
    let toast = $("knowledgeToast");

    if (!toast) {
      toast = document.createElement("div");
      toast.id = "knowledgeToast";

      Object.assign(toast.style, {
        position: "fixed",
        top: "20px",
        right: "20px",
        zIndex: "2000",
        padding: "13px 17px",
        borderRadius: "9px",
        color: "#fff",
        fontSize: "12px",
        boxShadow: "0 8px 30px rgba(16,24,40,.12)",
        maxWidth: "calc(100% - 40px)"
      });

      document.body.appendChild(toast);
    }

    toast.textContent = text;
    toast.style.background =
      type === "error" ? "#dc3545" : "#07875e";

    clearTimeout(window.pipewiseKnowledgeToastTimer);

    window.pipewiseKnowledgeToastTimer = setTimeout(() => {
      toast.remove();
    }, 3500);
  }

  function showEditMessage(text, type = "") {
    if (!message) return;

    message.textContent = text;
    message.className = "pw-form-message";

    if (type) message.classList.add(type);
  }

  function getDescription(item) {
    const text = String(item.what_noticed || "").trim();

    return text.length > 145
      ? text.slice(0, 145) + "…"
      : text || "No problem description added yet.";
  }

  function getMediaType(file) {
    if (file.media_type === "video") return "video";

    if (/\.(mp4|webm|mov)$/i.test(file.file_name || "")) {
      return "video";
    }

    return "photo";
  }

  async function getMediaURL(file) {
    if (!file?.storage_path) return null;

    if (typeof window.getKnowledgeMediaUrl !== "function") {
      throw new Error("getKnowledgeMediaUrl() is missing in app.js.");
    }

    return await window.getKnowledgeMediaUrl(file.storage_path);
  }
/* ------------------------------
   KNOWLEDGE STATISTICS
------------------------------ */

let completedCardIds = new Set();

async function loadKnowledgeProgress() {
  const totalStat = $("totalStat");
  const completedStat = $("completedStat");
  const availableStat = $("availableStat");

  try {
    const client = getClient();

    if (typeof window.getCurrentMembership !== "function") {
      throw new Error("Company membership service is unavailable.");
    }

    const membership = await window.getCurrentMembership();
    if (!membership?.companyId) {
      throw new Error("Your company workspace could not be verified.");
    }
    currentCompanyId = membership.companyId;

    const { data, error } = await client
      .from("knowledge_progress")
      .select("card_id, status")
      .eq("company_id", currentCompanyId)
      .eq("user_id", currentUser.id);

    if (error) throw error;

    completedCardIds = new Set(
      (data || [])
        .filter(row => row.status === "completed")
        .map(row => String(row.card_id))
    );

    updateKnowledgeStats();

  } catch (error) {
    console.error("Knowledge progress loading error:", error);

    completedCardIds = new Set();

    if (completedStat) completedStat.textContent = "—";
    if (availableStat) availableStat.textContent = "—";
    if (totalStat) totalStat.textContent = String(knowledgeItems.length);
  }
}

function updateKnowledgeStats() {
  const total = knowledgeItems.length;

  const completed = knowledgeItems.filter(item =>
    completedCardIds.has(String(item.id))
  ).length;

  const available = Math.max(0, total - completed);

  if ($("totalStat")) {
    $("totalStat").textContent = String(total);
  }

  if ($("completedStat")) {
    $("completedStat").textContent = String(completed);
  }

  if ($("availableStat")) {
    $("availableStat").textContent = String(available);
  }
}
  /* ------------------------------
     CATEGORY FILTER
  ------------------------------ */

  function createFilterControls() {
    if (categoryFilter && resetButton) return;

    const toolbar = document.createElement("div");

    toolbar.style.cssText = `
      display:flex;
      flex-wrap:wrap;
      align-items:center;
      gap:10px;
      margin-bottom:18px;
    `;

    if (!categoryFilter) {
      categoryFilter = document.createElement("select");
      categoryFilter.id = "knowledgeCategoryFilter";
      categoryFilter.setAttribute(
        "aria-label",
        "Filter knowledge by category"
      );

      categoryFilter.style.cssText = `
        min-height:42px;
        padding:9px 12px;
        border:1px solid #dce3ed;
        border-radius:9px;
        background:#fff;
        color:#344054;
        font:inherit;
        font-size:12px;
      `;
    }

    if (!resetButton) {
      resetButton = document.createElement("button");
      resetButton.id = "resetKnowledgeFilters";
      resetButton.type = "button";
      resetButton.textContent = "Reset Filters";

      resetButton.style.cssText = `
        min-height:42px;
        padding:9px 14px;
        border:1px solid #dce3ed;
        border-radius:9px;
        background:#fff;
        color:#344054;
        font:inherit;
        font-size:12px;
        cursor:pointer;
      `;
    }

    toolbar.append(categoryFilter, resetButton);
    container.parentElement?.insertBefore(toolbar, container);
  }

  function updateCategoryOptions() {
    if (!categoryFilter) return;

    const previous = categoryFilter.value;

    const categories = [
      ...new Set(
        knowledgeItems
          .map(item => String(item.category || "").trim())
          .filter(Boolean)
      )
    ].sort((a, b) => a.localeCompare(b));

    categoryFilter.replaceChildren();

    const all = document.createElement("option");
    all.value = "";
    all.textContent = "All categories";
    categoryFilter.appendChild(all);

    categories.forEach(category => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      categoryFilter.appendChild(option);
    });

    categoryFilter.value = categories.includes(previous) ? previous : "";
  }

  /* ------------------------------
     MEDIA PREVIEWS
  ------------------------------ */

  async function loadCardMediaPreviews(items) {
    for (const item of items) {
      const media = Array.isArray(item.media) ? item.media : [];

      if (!media.length) continue;

      const grid = Array.from(
        container.querySelectorAll("[data-media-for]")
      ).find(element =>
        element.dataset.mediaFor === String(item.id)
      );

      if (!grid) continue;

      grid.replaceChildren();

      for (const file of media.slice(0, 2)) {
        try {
          const url = await getMediaURL(file);

          if (!url || !grid.isConnected) continue;

          const type = getMediaType(file);
          const preview = document.createElement(
            type === "video" ? "video" : "img"
          );

          preview.className = "knowledge-media-preview";
          preview.src = url;

          if (type === "video") {
            preview.controls = true;
            preview.preload = "metadata";
            preview.playsInline = true;
          } else {
            preview.alt = file.file_name || "Knowledge photo";
            preview.loading = "lazy";
          }

          grid.appendChild(preview);

        } catch (error) {
          console.error("Knowledge media preview error:", error);
        }
      }

      if (grid.isConnected && !grid.children.length) {
        grid.textContent = "Media preview unavailable.";
      }
    }
  }

  /* ------------------------------
     RENDER KNOWLEDGE CARDS
  ------------------------------ */

  function renderCards(items) {
    if (totalCount) {
      totalCount.textContent = String(items.length);
    }

    if (!items.length) {
      container.innerHTML = `
        <div class="knowledge-empty-message">
          <h3>No knowledge found</h3>
          <p>Try another search or add a knowledge card.</p>
          <a href="add-knowledge.html" class="knowledge-view-btn">
            + Add Knowledge
          </a>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map(item => {
      const media = Array.isArray(item.media) ? item.media : [];

      return `
        <article class="knowledge-card">
          <div class="knowledge-card-accent"></div>

          <div class="knowledge-card-body">

            <div class="knowledge-card-top">
              <span class="knowledge-category">
                ${escapeHTML(item.category || "Other")}
              </span>

              <span class="knowledge-card-date">
                ${escapeHTML(formatDate(item.created_at))}
              </span>
            </div>

            <h3>
              ${escapeHTML(item.title || "Untitled Knowledge")}
            </h3>

            <span class="knowledge-card-label">
              Problem / What was noticed
            </span>

            <p class="knowledge-card-description">
              ${escapeHTML(getDescription(item))}
            </p>

            <div class="knowledge-media-grid"
                 data-media-for="${escapeHTML(item.id)}">
              ${
                media.length
                  ? "<p>Loading photo/video preview...</p>"
                  : "<p>Text knowledge</p>"
              }
            </div>

            <p class="knowledge-media-count">
              ${media.length ? `${media.length} attachment(s)` : ""}
            </p>

            <div class="knowledge-card-footer">

              <button type="button"
                class="knowledge-view-btn"
                data-view-id="${escapeHTML(item.id)}">
                Lets learn →
              </button>

              <button type="button"
                class="knowledge-edit-btn"
                data-edit-id="${escapeHTML(item.id)}">
                Edit
              </button>

              <button type="button"
                class="knowledge-delete-btn"
                data-delete-id="${escapeHTML(item.id)}">
                Delete
              </button>

            </div>
          </div>
        </article>
      `;
    }).join("");

    loadCardMediaPreviews(items);
  }

  /* ------------------------------
     SEARCH + FILTER
  ------------------------------ */

  function applySearch() {
    const query = (searchInput?.value || "")
      .trim()
      .toLowerCase();

    const selectedCategory = categoryFilter?.value || "";

    const filtered = knowledgeItems.filter(item => {
      const searchable = [
        item.title,
        item.category,
        item.what_noticed,
        item.how_solved,
        item.important_things
      ].join(" ").toLowerCase();

      const matchesSearch = searchable.includes(query);

      const matchesCategory =
        !selectedCategory ||
        String(item.category || "") === selectedCategory;

      return matchesSearch && matchesCategory;
    });

    renderCards(filtered);
  }

  function resetFilters() {
    if (searchInput) searchInput.value = "";
    if (categoryFilter) categoryFilter.value = "";

    applySearch();
  }

  /* ------------------------------
     LOAD KNOWLEDGE
  ------------------------------ */

  async function loadKnowledge() {
    showLoading(true);

    try {
      if (typeof window.getCurrentUser !== "function") {
        throw new Error("getCurrentUser() is missing in app.js.");
      }

      currentUser = await window.getCurrentUser();

      if (!currentUser) {
        const loginPage =
          typeof window.getLoginPageForCurrentPage === "function"
            ? window.getLoginPageForCurrentPage()
            : "owner-login.html";

        window.location.replace(loginPage);
        return;
      }

      if (typeof window.getKnowledge !== "function") {
        throw new Error("getKnowledge() is missing in app.js.");
      }

      const result = await window.getKnowledge();

knowledgeItems = Array.isArray(result) ? result : [];

// Latest saved knowledge first.
knowledgeItems.sort((a, b) => {
  const dateA = new Date(a.created_at || 0).getTime();
  const dateB = new Date(b.created_at || 0).getTime();

  return dateB - dateA;
});

// Load completed lesson information.
await loadKnowledgeProgress();

updateCategoryOptions();
applySearch();
openEditFromURL();    

    } catch (error) {
      console.error("Knowledge loading error:", error);

      container.innerHTML = `
        <div class="knowledge-alert">
          <strong>Unable to load knowledge.</strong>
          <p>${escapeHTML(error.message || "Please try again.")}</p>
        </div>
      `;

    } finally {
      showLoading(false);
    }
  }

  /* ------------------------------
     EDIT MODAL
  ------------------------------ */

  function clearPreviewURLs() {
    previewURLs.forEach(url => URL.revokeObjectURL(url));
    previewURLs = [];
  }

  function closeEditModal() {
    if (!modal) return;

    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";

    clearPreviewURLs();
    selectedFiles = [];

    const input = $("editNewMedia");
    const preview = $("editNewMediaPreview");

    if (input) input.value = "";
    if (preview) preview.replaceChildren();
  }

  function openEditFromURL() {
    const params = new URLSearchParams(window.location.search);
    const editId = params.get("edit");

    if (!editId) return;

    const item = knowledgeItems.find(
      entry => String(entry.id) === String(editId)
    );

    if (item) {
      openEditModal(item);
      window.history.replaceState({}, "", "knowledge.html");
    }
  }

  async function openEditModal(item) {
    if (!modal || !editForm) {
      notify("Edit modal is missing from knowledge.html.", "error");
      return;
    }

    $("editKnowledgeId").value = item.id;
    $("editTitle").value = item.title || "";
    $("editCategory").value = item.category || "";
    $("editWhatNoticed").value = item.what_noticed || "";
    $("editHowSolved").value = item.how_solved || "";
    $("editImportantThings").value = item.important_things || "";

    const mediaContainer = $("editKnowledgeMedia");
    const newMediaInput = $("editNewMedia");
    const newMediaPreview = $("editNewMediaPreview");

    showEditMessage("");
    clearPreviewURLs();
    selectedFiles = [];

    if (newMediaInput) newMediaInput.value = "";
    if (newMediaPreview) newMediaPreview.replaceChildren();

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (!mediaContainer) return;

    mediaContainer.replaceChildren();
    mediaContainer.textContent = "Loading saved photos and videos...";

    try {
      const media = Array.isArray(item.media) ? item.media : [];

      mediaContainer.replaceChildren();

      if (!media.length) {
        mediaContainer.textContent =
          "No saved photos or videos attached to this card.";
        return;
      }

      for (const file of media) {
        if (!file.storage_path) continue;

        const url = await getMediaURL(file);
        if (!url) continue;

        const card = document.createElement("div");
        card.className = "edit-media-item";

        const preview = document.createElement(
          getMediaType(file) === "video" ? "video" : "img"
        );

        preview.src = url;

        if (preview.tagName === "VIDEO") {
          preview.controls = true;
          preview.preload = "metadata";
        } else {
          preview.alt = file.file_name || "Saved photo";
        }

        const name = document.createElement("p");
        name.textContent = file.file_name || "Saved media";

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "edit-media-remove-btn";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", "Delete saved media");

        removeButton.addEventListener("click", () => {
          removeSavedMedia(item, file, card, removeButton);
        });

        card.append(preview, name, removeButton);
        mediaContainer.appendChild(card);
      }

      if (!mediaContainer.children.length) {
        mediaContainer.textContent = "No viewable saved media found.";
      }

    } catch (error) {
      console.error("Saved media loading error:", error);
      mediaContainer.textContent = "Could not load saved photos/videos.";
    }
  }

  async function removeSavedMedia(item, file, card, button) {
    if (!window.confirm("Permanently remove this saved photo/video?")) {
      return;
    }

    button.disabled = true;

    try {
      if (typeof window.deleteKnowledgeMedia !== "function") {
        throw new Error("deleteKnowledgeMedia() is missing in app.js.");
      }

      await window.deleteKnowledgeMedia(file.id);

      item.media = (item.media || []).filter(
        mediaItem => String(mediaItem.id) !== String(file.id)
      );

      card.remove();

      const mediaContainer = $("editKnowledgeMedia");

      if (mediaContainer && item.media.length === 0) {
        mediaContainer.textContent =
          "No saved photos or videos attached to this card.";
      }

      applySearch();
      notify("Media removed successfully.");

    } catch (error) {
      console.error("Remove saved media error:", error);
      notify(error.message || "Could not remove media.", "error");
      button.disabled = false;
    }
  }

  /* ------------------------------
     NEW MEDIA PREVIEW
  ------------------------------ */

  function setupNewMediaPreview() {
    const input = $("editNewMedia");
    const previewContainer = $("editNewMediaPreview");

    if (!input || !previewContainer) return;

    input.addEventListener("change", () => {
      clearPreviewURLs();

      const files = Array.from(input.files || []);
      selectedFiles = [];

      const errors = [];

      files.forEach(file => {
        const isVideo = file.type.startsWith("video/");

        const allowedPhoto = [
          "image/jpeg",
          "image/png",
          "image/webp"
        ].includes(file.type);

        const allowedVideo = [
          "video/mp4",
          "video/webm",
          "video/quicktime"
        ].includes(file.type);

        if (!allowedPhoto && !allowedVideo) {
          errors.push(file.name + ": Unsupported file type.");
          return;
        }

        if (file.size === 0) {
          errors.push(file.name + ": Empty file.");
          return;
        }

        const maxSize = isVideo ? MAX_VIDEO_SIZE : MAX_PHOTO_SIZE;

        if (file.size > maxSize) {
          errors.push(
            file.name + ": File exceeds the " +
            (isVideo ? "50 MB" : "8 MB") + " limit."
          );
          return;
        }

        selectedFiles.push(file);
      });

      renderNewMediaPreview();

      if (errors.length) {
        notify(errors.slice(0, 3).join(" "), "error");
      }
    });

    function renderNewMediaPreview() {
      previewContainer.replaceChildren();

      selectedFiles.forEach((file, index) => {
        const card = document.createElement("div");
        card.className = "edit-media-item";

        const url = URL.createObjectURL(file);
        previewURLs.push(url);

        const preview = document.createElement(
          file.type.startsWith("video/") ? "video" : "img"
        );

        preview.src = url;

        if (preview.tagName === "VIDEO") {
          preview.controls = true;
        } else {
          preview.alt = file.name;
        }

        const name = document.createElement("p");
        name.textContent = file.name;

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "×";
        removeButton.className = "edit-media-remove-btn";

        removeButton.addEventListener("click", () => {
          selectedFiles.splice(index, 1);
          syncInputFiles();
          renderNewMediaPreview();
        });

        card.append(preview, name, removeButton);
        previewContainer.appendChild(card);
      });
    }

    function syncInputFiles() {
      const transfer = new DataTransfer();

      selectedFiles.forEach(file => transfer.items.add(file));
      input.files = transfer.files;
    }
  }

  /* ------------------------------
     UPDATE KNOWLEDGE
  ------------------------------ */

  async function updateKnowledge(itemId, values) {
    const client = getClient();

    const user = await window.getCurrentUser();

    if (!user) throw new Error("Please login first.");

    const { data, error } = await client
      .from("knowledge")
      .update({
        title: values.title,
        category: values.category,
        what_noticed: values.what_noticed,
        how_solved: values.how_solved,
        important_things: values.important_things
      })
      .eq("id", itemId)
      .eq("company_id", currentCompanyId)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) throw error;

    return data;
  }

  /* ------------------------------
     DELETE KNOWLEDGE
  ------------------------------ */

  async function deleteKnowledgeCard(itemId) {
    const client = getClient();
    const user = await window.getCurrentUser();

    if (!user) throw new Error("Please login first.");

    // Confirm the card belongs to this user.
    const { data: card, error: cardError } = await client
      .from("knowledge")
      .select("id")
      .eq("id", itemId)
      .eq("company_id", currentCompanyId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (cardError) throw cardError;
    if (!card) throw new Error("Knowledge card not found or access denied.");

    const { data: media, error: readError } = await client
      .from("knowledge_media")
      .select("id,storage_path")
      .eq("knowledge_id", itemId)
      .eq("user_id", user.id);

    if (readError) throw readError;

    const rows = media || [];

    // Remove database rows first, then remove stored files.
    if (rows.length) {
      const { error: mediaError } = await client
        .from("knowledge_media")
        .delete()
        .eq("knowledge_id", itemId)
        .eq("user_id", user.id);

      if (mediaError) throw mediaError;
    }

    const { data, error } = await client
      .from("knowledge")
      .delete()
      .eq("id", itemId)
      .eq("company_id", currentCompanyId)
      .eq("user_id", user.id)
      .select("id");

    if (error) throw error;

    if (!data?.length) {
      throw new Error("Knowledge card could not be deleted.");
    }

    const paths = rows
      .map(row => row.storage_path)
      .filter(Boolean);

    if (paths.length) {
      const { error: storageError } = await client
        .storage
        .from("Helfola")
        .remove(paths);

      if (storageError) {
        console.error("Storage cleanup error:", storageError);
        notify("Card deleted. Some media files may need storage cleanup.", "error");
      }
    }
  }

  /* ------------------------------
     EVENT LISTENERS
  ------------------------------ */

  createFilterControls();

  searchInput?.addEventListener("input", applySearch);
  categoryFilter?.addEventListener("change", applySearch);
  resetButton?.addEventListener("click", resetFilters);

  container.addEventListener("click", async event => {
    const viewButton = event.target.closest("[data-view-id]");
    const editButton = event.target.closest("[data-edit-id]");
    const deleteButton = event.target.closest("[data-delete-id]");

    if (viewButton) {
      const id = viewButton.dataset.viewId;

      window.location.href =
        "knowledge-details.html?id=" + encodeURIComponent(id);

      return;
    }

    if (editButton) {
      const item = knowledgeItems.find(
        entry => String(entry.id) === String(editButton.dataset.editId)
      );

      if (item) await openEditModal(item);
      return;
    }

    if (deleteButton) {
      if (busy) return;

      const itemId = deleteButton.dataset.deleteId;

      const item = knowledgeItems.find(
        entry => String(entry.id) === String(itemId)
      );

      const confirmed = window.confirm(
        `Delete "${item?.title || "this card"}" and its attached media? This cannot be undone.`
      );

      if (!confirmed) return;

      busy = true;
      deleteButton.disabled = true;
      deleteButton.textContent = "Deleting...";

      try {
        await deleteKnowledgeCard(itemId); 

knowledgeItems = knowledgeItems.filter(
  entry => String(entry.id) !== String(itemId)
);

completedCardIds.delete(String(itemId));

updateKnowledgeStats();
updateCategoryOptions();
applySearch(); 

        notify("Knowledge deleted successfully.");

      } catch (error) {
        console.error("Delete knowledge error:", error);

        notify(error.message || "Delete failed.", "error");

        deleteButton.disabled = false;
        deleteButton.textContent = "Delete";

      } finally {
        busy = false;
      }
    }
  });

  modal?.addEventListener("click", event => {
    if (event.target.closest("[data-close-edit]")) {
      closeEditModal();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeEditModal();
  });

  setupNewMediaPreview();

  /* ------------------------------
     SAVE EDIT FORM
  ------------------------------ */

  editForm?.addEventListener("submit", async event => {
    event.preventDefault();

    if (busy) return;

    const itemId = $("editKnowledgeId")?.value;

    const values = {
      title: $("editTitle")?.value.trim() || "",
      category: $("editCategory")?.value || "",
      what_noticed: $("editWhatNoticed")?.value.trim() || "",
      how_solved: $("editHowSolved")?.value.trim() || "",
      important_things: $("editImportantThings")?.value.trim() || ""
    };

    if (!itemId || !values.title || !values.category) {
      showEditMessage(
        "Please enter the title and select a category.",
        "error"
      );
      return;
    }

    busy = true;

    if (saveButton) {
      saveButton.disabled = true;
      saveButton.textContent = "Saving...";
    }

    showEditMessage("Saving your changes...");

    try {
      await updateKnowledge(itemId, values);

      if (selectedFiles.length) {
        if (typeof window.addKnowledgeMedia !== "function") {
          throw new Error("addKnowledgeMedia() is missing in app.js.");
        }

        for (const file of selectedFiles) {
          await window.addKnowledgeMedia(itemId, file);
        }
      }

     const refreshed = await window.getKnowledge();

knowledgeItems = Array.isArray(refreshed) ? refreshed : [];

knowledgeItems.sort((a, b) => {
  const dateA = new Date(a.created_at || 0).getTime();
  const dateB = new Date(b.created_at || 0).getTime();

  return dateB - dateA;
});

await loadKnowledgeProgress();

updateCategoryOptions();
applySearch();
      const updatedItem = knowledgeItems.find(
        entry => String(entry.id) === String(itemId)
      );

      if (updatedItem) {
        await openEditModal(updatedItem);
      }

      showEditMessage("Changes saved successfully!", "success");
      notify("Knowledge updated successfully.");

    } catch (error) {
      console.error("Save knowledge error:", error);

      showEditMessage(
        error.message || "Unable to save changes.",
        "error"
      );

    } finally {
      busy = false;

      if (saveButton) {
        saveButton.disabled = false;
        saveButton.textContent = "Save Changes";
      }
    }
  });

  // Start
  await loadKnowledge();

  // Clean up temporary preview URLs.
  window.addEventListener("pagehide", clearPreviewURLs);
}
