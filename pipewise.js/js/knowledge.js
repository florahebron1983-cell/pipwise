/* =========================================
   PIPEWISE KNOWLEDGE.JS
   Cards | Search | Category Filter | View
   Edit | Photo/Video | Delete
   ========================================= */

document.addEventListener("DOMContentLoaded", () => {
    initializeKnowledgeLibrary();
});

async function initializeKnowledgeLibrary() {
    const $ = (id) => document.getElementById(id);

    const container = $("knowledgeContainer");
    const loading = $("knowledgeLoading");
    const searchInput = $("searchInput");
    const totalCount = $("totalCount");

    const modal = $("editKnowledgeModal");
    const editForm = $("editKnowledgeForm");
    const message = $("editKnowledgeMessage");
    const saveButton = $("saveKnowledgeEditBtn");

    if (!container) {
        console.error("Missing element: #knowledgeContainer");
        return;
    }

    let knowledgeItems = [];
    let busy = false;
    let selectedFiles = [];
    let previewObjectURLs = [];

    // Create category filter and reset button
    let categoryFilter = $("knowledgeCategoryFilter");
    let resetButton = $("resetKnowledgeFilters");

    if (!categoryFilter || !resetButton) {
        const toolbar = document.createElement("div");

        toolbar.style.cssText = `
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 10px;
            margin-bottom: 18px;
        `;

        if (!categoryFilter) {
            categoryFilter = document.createElement("select");
            categoryFilter.id = "knowledgeCategoryFilter";
            categoryFilter.setAttribute(
                "aria-label",
                "Filter knowledge by category"
            );

            categoryFilter.style.cssText = `
                padding: 10px;
                border: 1px solid #d5dce5;
                border-radius: 8px;
                background: white;
            `;

            const option = document.createElement("option");
            option.value = "";
            option.textContent = "All categories";
            categoryFilter.appendChild(option);
        }

        if (!resetButton) {
            resetButton = document.createElement("button");
            resetButton.id = "resetKnowledgeFilters";
            resetButton.type = "button";
            resetButton.textContent = "Reset Filters";

            resetButton.style.cssText = `
                padding: 10px 14px;
                border: 1px solid #d5dce5;
                border-radius: 8px;
                background: white;
                cursor: pointer;
            `;
        }

        toolbar.append(categoryFilter, resetButton);

        container.parentElement?.insertBefore(toolbar, container);
    }

    // Escape HTML before inserting database text into HTML
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[ch]);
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
        if (loading) {
            loading.classList.toggle("show", show);
        }
    }

    function showMessage(text, type = "") {
        if (!message) return;

        message.textContent = text;
        message.className = "pw-form-message";

        if (type) {
            message.classList.add(type);
        }
    }

    function getDescription(item) {
        const text = String(item.what_noticed || "").trim();

        return text.length > 145
            ? text.slice(0, 145) + "…"
            : text || "No problem description added yet.";
    }

    // Get a signed URL for saved photo/video
    async function getMediaURL(file) {
        if (!file?.storage_path) return null;

        if (typeof window.getKnowledgeMediaUrl !== "function") {
            throw new Error(
                "getKnowledgeMediaUrl() is missing in app.js."
            );
        }

        return await window.getKnowledgeMediaUrl(file.storage_path);
    }

    // Build category options from saved knowledge
    function updateCategoryOptions() {
        if (!categoryFilter) return;

        const previousValue = categoryFilter.value;

        const categories = [
            ...new Set(
                knowledgeItems
                    .map((item) => String(item.category || "").trim())
                    .filter(Boolean)
            )
        ].sort((a, b) => a.localeCompare(b));

        categoryFilter.replaceChildren();

        const allOption = document.createElement("option");
        allOption.value = "";
        allOption.textContent = "All categories";
        categoryFilter.appendChild(allOption);

        categories.forEach((category) => {
            const option = document.createElement("option");
            option.value = category;
            option.textContent = category;
            categoryFilter.appendChild(option);
        });

        categoryFilter.value = categories.includes(previousValue)
            ? previousValue
            : "";
    }

    // Display cards
    function renderCards(items) {
        if (totalCount) {
            totalCount.textContent = String(items.length);
        }

        if (!items.length) {
            container.innerHTML = `
                <div class="knowledge-empty-message">
                    <h3>No knowledge found</h3>
                    <p>
                        Try another search or add a knowledge card.
                    </p>
                    <a href="add-knowledge.html"
                       class="knowledge-view-btn">
                        + Add Knowledge
                    </a>
                </div>
            `;
            return;
        }

        container.innerHTML = items.map((item) => {
            const media = Array.isArray(item.media)
                ? item.media
                : [];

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
                            ${escapeHTML(
                                item.title || "Untitled Knowledge"
                            )}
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
                                    : "<p>📝 Text knowledge</p>"
                            }
                        </div>

                        <p class="knowledge-media-count">
                            ${
                                media.length
                                    ? `📎 ${media.length} attachment(s)`
                                    : ""
                            }
                        </p>

                        <div class="knowledge-card-footer">
                            <button type="button"
                                    class="knowledge-view-btn"
                                    data-view-id="${escapeHTML(item.id)}">
                                View Details →
                            </button>

                            <button type="button"
                                    class="knowledge-edit-btn"
                                    data-edit-id="${escapeHTML(item.id)}">
                                ✎ Edit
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

    // Display saved photo/video previews on cards
    async function loadCardMediaPreviews(items) {
        for (const item of items) {
            const media = Array.isArray(item.media)
                ? item.media
                : [];

            if (!media.length) continue;

            const grid = Array.from(
                container.querySelectorAll("[data-media-for]")
            ).find(
                (element) =>
                    element.dataset.mediaFor === String(item.id)
            );

            if (!grid) continue;

            grid.replaceChildren();

            for (const file of media.slice(0, 2)) {
                try {
                    const url = await getMediaURL(file);

                    if (!url || !grid.isConnected) continue;

                    const preview = document.createElement(
                        file.media_type === "video" ? "video" : "img"
                    );

                    preview.className = "knowledge-media-preview";
                    preview.src = url;

                    if (file.media_type === "video") {
                        preview.controls = true;
                        preview.preload = "metadata";
                    } else {
                        preview.alt = file.file_name || "Knowledge photo";
                        preview.loading = "lazy";
                    }

                    grid.appendChild(preview);
                } catch (error) {
                    console.error("Card media preview error:", error);
                }
            }

            if (grid.isConnected && !grid.children.length) {
                grid.textContent = "Media preview unavailable";
            }
        }
    }

    // Search + category filtering
    function applySearch() {
        const query = (searchInput?.value || "")
            .trim()
            .toLowerCase();

        const selectedCategory = categoryFilter?.value || "";

        const filtered = knowledgeItems.filter((item) => {
            const searchableText = [
                item.title,
                item.category,
                item.what_noticed,
                item.how_solved,
                item.important_things
            ].join(" ").toLowerCase();

            const matchesSearch = searchableText.includes(query);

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

    // Load knowledge from app.js / Supabase
    async function loadKnowledge() {
        showLoading(true);

        try {
            if (typeof window.getCurrentUser !== "function") {
                throw new Error(
                    "getCurrentUser() is missing in app.js."
                );
            }

            const user = await window.getCurrentUser();

            if (!user) {
                window.location.href = "login.html";
                return;
            }

            if (typeof window.getKnowledge !== "function") {
                throw new Error(
                    "getKnowledge() is missing in app.js."
                );
            }

            const result = await window.getKnowledge();

            knowledgeItems = Array.isArray(result) ? result : [];

            updateCategoryOptions();
            applySearch();
            openEditFromURL();

        } catch (error) {
            console.error("Knowledge loading error:", error);

            container.innerHTML = `
                <div class="knowledge-alert">
                    <strong>Unable to load knowledge.</strong>
                    <p>${escapeHTML(
                        error.message || "Please try again."
                    )}</p>
                </div>
            `;
        } finally {
            showLoading(false);
        }
    }

    // Open edit modal when URL contains ?edit=ID
    function openEditFromURL() {
        const params = new URLSearchParams(window.location.search);
        const editId = params.get("edit");

        if (!editId) return;

        const item = knowledgeItems.find(
            (entry) => String(entry.id) === String(editId)
        );

        if (item) {
            openEditModal(item);
            window.history.replaceState({}, "", "knowledge.html");
        }
    }

    function clearPreviewURLs() {
        previewObjectURLs.forEach((url) => URL.revokeObjectURL(url));
        previewObjectURLs = [];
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

    function addRemoveButton(card, onRemove) {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "edit-media-remove-btn";
        button.textContent = "×";
        button.title = "Remove photo or video";
        button.setAttribute("aria-label", "Remove photo or video");

        button.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            onRemove();
        });

        card.appendChild(button);
    }

    // Delete one saved attachment from the edit modal
    async function removeSavedMedia(item, file, card, button) {
        if (!window.confirm(
            "Permanently remove this saved photo/video?"
        )) {
            return;
        }

        button.disabled = true;

        try {
            if (typeof window.deleteKnowledgeMedia !== "function") {
                throw new Error(
                    "deleteKnowledgeMedia() is missing in app.js."
                );
            }

            await window.deleteKnowledgeMedia(file.id);

            item.media = (item.media || []).filter(
                (mediaItem) =>
                    String(mediaItem.id) !== String(file.id)
            );

            card.remove();

            if (item.media.length === 0) {
                const mediaContainer = $("editKnowledgeMedia");

                if (mediaContainer) {
                    mediaContainer.textContent =
                        "No saved photos or videos attached to this card.";
                }
            }

            applySearch();

        } catch (error) {
            console.error("Remove saved media error:", error);
            alert("Could not remove media: " + error.message);
            button.disabled = false;
        }
    }

    // Open edit modal and load saved values/media
    async function openEditModal(item) {
        if (!modal || !editForm) {
            alert("Edit modal was not found in knowledge.html.");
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

        showMessage("");
        clearPreviewURLs();
        selectedFiles = [];

        if (newMediaInput) newMediaInput.value = "";
        if (newMediaPreview) newMediaPreview.replaceChildren();

        modal.classList.add("is-open");
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";

        if (!mediaContainer) {
            console.error("Missing HTML element: #editKnowledgeMedia");
            return;
        }

        mediaContainer.replaceChildren();
        mediaContainer.textContent = "Loading saved photos and videos...";

        try {
            const media = Array.isArray(item.media) ? item.media : [];
            mediaContainer.replaceChildren();

            if (!media.length) {
                mediaContainer.textContent =
                    "No saved photos or videos attached to this card.";
            }

            for (const file of media) {
                if (!file.storage_path) continue;

                const url = await getMediaURL(file);
                if (!url) continue;

                const card = document.createElement("div");
                card.className = "edit-media-item";

                const preview = document.createElement(
                    file.media_type === "video" ? "video" : "img"
                );

                preview.src = url;

                if (file.media_type === "video") {
                    preview.controls = true;
                    preview.preload = "metadata";
                } else {
                    preview.alt = file.file_name || "Saved photo";
                }

                const name = document.createElement("p");
                name.textContent = file.file_name || "Saved media";

                card.append(preview, name);

                const removeButton = document.createElement("button");
                removeButton.type = "button";
                removeButton.className = "edit-media-remove-btn";
                removeButton.textContent = "×";
                removeButton.title = "Delete saved media";

                removeButton.addEventListener("click", () => {
                    removeSavedMedia(item, file, card, removeButton);
                });

                card.appendChild(removeButton);
                mediaContainer.appendChild(card);
            }

            if (!mediaContainer.children.length) {
                mediaContainer.textContent =
                    "No viewable saved media found.";
            }

        } catch (error) {
            console.error("Saved media loading error:", error);
            mediaContainer.textContent =
                "Could not load saved photos/videos.";
        }
    }

    // Preview newly selected photo/video files before upload
    function setupNewMediaPreview() {
        const input = $("editNewMedia");
        const previewContainer = $("editNewMediaPreview");

        if (!input || !previewContainer) {
            console.warn(
                "Add #editNewMedia and #editNewMediaPreview to the edit modal."
            );
            return;
        }

        input.addEventListener("change", () => {
            clearPreviewURLs();
            selectedFiles = Array.from(input.files || []);
            renderNewMediaPreview();
        });

        function renderNewMediaPreview() {
            previewContainer.replaceChildren();

            selectedFiles.forEach((file, index) => {
                const card = document.createElement("div");
                card.className = "edit-media-item";

                const url = URL.createObjectURL(file);
                previewObjectURLs.push(url);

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

                card.append(preview, name);

                addRemoveButton(card, () => {
                    selectedFiles.splice(index, 1);
                    syncInputFiles();
                    renderNewMediaPreview();
                });

                previewContainer.appendChild(card);
            });
        }

        function syncInputFiles() {
            const transfer = new DataTransfer();

            selectedFiles.forEach((file) => {
                transfer.items.add(file);
            });

            input.files = transfer.files;
        }
    }

    // Update a knowledge row in Supabase
    async function updateKnowledge(itemId, values) {
        const client = window.pipewiseDB;

        if (!client) {
            throw new Error(
                "Supabase client not found. Check app.js configuration."
            );
        }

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
            .eq("user_id", user.id)
            .select()
            .single();

        if (error) throw error;

        return data;
    }

    // Delete a card and its saved attachments
    async function deleteKnowledgeCard(itemId) {
        const client = window.pipewiseDB;

        if (!client) {
            throw new Error("Supabase client not found.");
        }

        const user = await window.getCurrentUser();

        if (!user) throw new Error("Please login first.");

        const { data: media, error: readError } = await client
            .from("knowledge_media")
            .select("id, storage_path")
            .eq("knowledge_id", itemId)
            .eq("user_id", user.id);

        if (readError) throw readError;

        const rows = media || [];
        const paths = rows
            .map((row) => row.storage_path)
            .filter(Boolean);

        if (paths.length) {
            const { error: storageError } = await client
                .storage
                .from("Helfola")
                .remove(paths);

            if (storageError) throw storageError;
        }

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
            .eq("user_id", user.id)
            .select("id");

        if (error) throw error;

        if (!data?.length) {
            throw new Error(
                "Card was not deleted. Check Supabase DELETE policy."
            );
        }
    }

    // Search input
    if (searchInput) {
        searchInput.addEventListener("input", applySearch);
    }

    // Category filter
    if (categoryFilter) {
        categoryFilter.addEventListener("change", applySearch);
    }

    // Reset search + category
    if (resetButton) {
        resetButton.addEventListener("click", resetFilters);
    }

    // Card buttons: View, Edit, Delete
    container.addEventListener("click", async (event) => {
        const viewButton = event.target.closest("[data-view-id]");
        const editButton = event.target.closest("[data-edit-id]");
        const deleteButton = event.target.closest("[data-delete-id]");

        if (viewButton) {
            window.location.href =
                "knowledge-details.html?id=" +
                encodeURIComponent(viewButton.dataset.viewId);
            return;
        }

        if (editButton) {
            const item = knowledgeItems.find(
                (entry) =>
                    String(entry.id) === String(editButton.dataset.editId)
            );

            if (item) await openEditModal(item);
            return;
        }

        if (deleteButton) {
            const itemId = deleteButton.dataset.deleteId;

            const item = knowledgeItems.find(
                (entry) => String(entry.id) === String(itemId)
            );

            const confirmed = window.confirm(
                `Delete "${item?.title || "this card"}" and its attached media? This cannot be undone.`
            );

            if (!confirmed) return;

            deleteButton.disabled = true;
            deleteButton.textContent = "Deleting...";

            try {
                await deleteKnowledgeCard(itemId);

                knowledgeItems = knowledgeItems.filter(
                    (entry) => String(entry.id) !== String(itemId)
                );

                updateCategoryOptions();
                applySearch();

            } catch (error) {
                console.error("Delete knowledge error:", error);

                alert(
                    "Delete failed: " +
                    (error.message || "Please try again.")
                );

                deleteButton.disabled = false;
                deleteButton.textContent = "Delete";
            }
        }
    });

    // Close edit modal by clicking its close button
    if (modal) {
        modal.addEventListener("click", (event) => {
            if (event.target.closest("[data-close-edit]")) {
                closeEditModal();
            }
        });
    }

    // Close modal with Escape
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeEditModal();
        }
    });

    setupNewMediaPreview();

    // Save edited knowledge and upload newly selected media
    if (editForm) {
        editForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            if (busy) return;

            const itemId = $("editKnowledgeId")?.value;

            const values = {
                title: $("editTitle")?.value.trim() || "",
                category: $("editCategory")?.value || "",
                what_noticed:
                    $("editWhatNoticed")?.value.trim() || "",
                how_solved:
                    $("editHowSolved")?.value.trim() || "",
                important_things:
                    $("editImportantThings")?.value.trim() || ""
            };

            if (
                !itemId ||
                !values.title ||
                !values.category ||
                !values.what_noticed ||
                !values.how_solved
            ) {
                showMessage(
                    "Complete the title, category, problem and solution.",
                    "error"
                );
                return;
            }

            busy = true;

            if (saveButton) {
                saveButton.disabled = true;
                saveButton.textContent = "Saving...";
            }

            showMessage("Saving your changes...");

            try {
                await updateKnowledge(itemId, values);

                const filesToUpload = selectedFiles.slice();

                if (filesToUpload.length) {
                    if (
                        typeof window.addKnowledgeMedia !== "function"
                    ) {
                        throw new Error(
                            "addKnowledgeMedia() is missing in app.js."
                        );
                    }

                    for (const file of filesToUpload) {
                        await window.addKnowledgeMedia(itemId, file);
                    }
                }

                const refreshed = await window.getKnowledge();

                knowledgeItems = Array.isArray(refreshed)
                    ? refreshed
                    : [];

                updateCategoryOptions();
                applySearch();

                const updatedItem = knowledgeItems.find(
                    (entry) => String(entry.id) === String(itemId)
                );

                if (updatedItem) {
                    await openEditModal(updatedItem);
                }

                showMessage(
                    "Changes saved successfully!",
                    "success"
                );

            } catch (error) {
                console.error("Save changes error:", error);

                showMessage(
                    "Save failed: " +
                    (error.message || "Please try again."),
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
    }

    await loadKnowledge();
}