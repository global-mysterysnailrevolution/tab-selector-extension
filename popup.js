(async function () {
  const tabListEl = document.getElementById("tab-list");
  const actionBar = document.getElementById("action-bar");
  const moveBtn = document.getElementById("move-btn");
  const emptyState = document.getElementById("empty-state");
  const selectAllBtn = document.getElementById("select-all");

  // State
  let tabs = [];
  let selectedIndices = new Set();

  // Load tabs
  try {
    tabs = await chrome.tabs.query({ currentWindow: true });
  } catch (err) {
    tabListEl.textContent = "Error loading tabs: " + err.message;
    return;
  }

  if (tabs.length <= 1) {
    tabListEl.hidden = true;
    emptyState.hidden = false;
    selectAllBtn.hidden = true;
    return;
  }

  renderTabs();

  function renderTabs() {
    tabListEl.innerHTML = "";

    tabs.forEach(function (tab, index) {
      const row = document.createElement("div");
      row.className = "tab-row";
      row.dataset.index = index;

      // Favicon
      if (tab.favIconUrl && !tab.favIconUrl.startsWith("chrome://")) {
        const img = document.createElement("img");
        img.className = "tab-favicon";
        img.src = tab.favIconUrl;
        img.onerror = function () {
          img.replaceWith(makeFallbackIcon());
        };
        row.appendChild(img);
      } else {
        row.appendChild(makeFallbackIcon());
      }

      // Title
      const title = document.createElement("span");
      title.className = "tab-title";
      title.textContent = tab.title || tab.url || "Untitled";
      row.appendChild(title);

      // Badges
      if (tab.pinned) {
        const badge = document.createElement("span");
        badge.className = "tab-badge badge-pinned";
        badge.textContent = "pin";
        row.appendChild(badge);
      }
      if (tab.active) {
        const badge = document.createElement("span");
        badge.className = "tab-badge badge-active";
        badge.textContent = "active";
        row.appendChild(badge);
      }

      tabListEl.appendChild(row);
    });
  }

  function makeFallbackIcon() {
    const el = document.createElement("div");
    el.className = "tab-favicon-fallback";
    return el;
  }

  function getIndexFromEvent(e) {
    const row = e.target.closest(".tab-row");
    if (!row) return null;
    return parseInt(row.dataset.index, 10);
  }

  // --- Selection logic: click to toggle ---

  tabListEl.addEventListener("click", function (e) {
    const index = getIndexFromEvent(e);
    if (index === null) return;

    if (selectedIndices.has(index)) {
      selectedIndices.delete(index);
    } else {
      selectedIndices.add(index);
    }
    updateVisuals();
  });

  selectAllBtn.addEventListener("click", function () {
    if (selectedIndices.size === tabs.length) {
      selectedIndices.clear();
    } else {
      for (let i = 0; i < tabs.length; i++) selectedIndices.add(i);
    }
    updateVisuals();
  });

  function updateVisuals() {
    const rows = tabListEl.querySelectorAll(".tab-row");
    rows.forEach(function (row) {
      const i = parseInt(row.dataset.index, 10);
      row.classList.toggle("selected", selectedIndices.has(i));
    });

    const count = selectedIndices.size;

    if (count > 0) {
      actionBar.classList.remove("hidden");
      if (count >= tabs.length) {
        moveBtn.textContent = "Move " + (count - 1) + " tab(s) to new window";
        moveBtn.title = "Active tab stays so the window is not empty";
      } else {
        moveBtn.textContent = "Move " + count + " tab(s) to new window";
        moveBtn.title = "";
      }
    } else {
      actionBar.classList.add("hidden");
    }

    selectAllBtn.textContent = selectedIndices.size === tabs.length ? "Deselect All" : "Select All";
  }

  moveBtn.addEventListener("click", async function () {
    let indices = Array.from(selectedIndices).sort(function (a, b) { return a - b; });
    if (indices.length === 0) return;

    if (indices.length >= tabs.length) {
      const activeIdx = tabs.findIndex(function (t) { return t.active; });
      indices = indices.filter(function (i) { return i !== activeIdx; });
      if (indices.length === 0) return;
    }

    const tabIds = indices.map(function (i) { return tabs[i].id; });

    try {
      const newWin = await chrome.windows.create({ tabId: tabIds[0] });
      if (tabIds.length > 1) {
        await chrome.tabs.move(tabIds.slice(1), { windowId: newWin.id, index: -1 });
      }
      window.close();
    } catch (err) {
      console.error("Move failed:", err);
    }
  });
})();
