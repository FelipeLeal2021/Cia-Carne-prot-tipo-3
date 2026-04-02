document.addEventListener("DOMContentLoaded", () => {
  initStoreHeader();
});

function initStoreHeader() {
  waitForStoreHeader();
  syncHeaderSearchValue();
}

function waitForStoreHeader() {
  let attempts = 0;
  const maxAttempts = 80;

  const timer = setInterval(() => {
    attempts += 1;

    const toggleButton = document.querySelector(".store-mobile-toggle");
    const closeButton = document.querySelector(".store-mobile-close");
    const mobilePanel = document.getElementById("storeMobilePanel");
    const mobileOverlay = document.getElementById("storeMobileOverlay");

    if ((!toggleButton || !closeButton || !mobilePanel || !mobileOverlay) && attempts < maxAttempts) {
      return;
    }

    clearInterval(timer);

    if (!toggleButton || !closeButton || !mobilePanel || !mobileOverlay) {
      return;
    }

    if (mobilePanel.dataset.headerReady === "true") {
      return;
    }

    mobilePanel.dataset.headerReady = "true";

    toggleButton.setAttribute("aria-controls", "storeMobilePanel");
    toggleButton.setAttribute("aria-expanded", "false");
    mobilePanel.setAttribute("aria-hidden", "true");

    function openMenu() {
      mobilePanel.classList.add("is-open");
      mobileOverlay.classList.add("is-open");
      document.body.classList.add("store-menu-open");
      toggleButton.setAttribute("aria-expanded", "true");
      mobilePanel.setAttribute("aria-hidden", "false");
    }

    function closeMenu() {
      mobilePanel.classList.remove("is-open");
      mobileOverlay.classList.remove("is-open");
      document.body.classList.remove("store-menu-open");
      toggleButton.setAttribute("aria-expanded", "false");
      mobilePanel.setAttribute("aria-hidden", "true");
    }

    toggleButton.addEventListener("click", () => {
      const isOpen = mobilePanel.classList.contains("is-open");

      if (isOpen) {
        closeMenu();
      } else {
        openMenu();
      }
    });

    closeButton.addEventListener("click", closeMenu);
    mobileOverlay.addEventListener("click", closeMenu);

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    });

    mobilePanel.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        closeMenu();
      });
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 920) {
        closeMenu();
      }
    });
  }, 120);
}

function syncHeaderSearchValue() {
  let attempts = 0;
  const maxAttempts = 60;

  const timer = setInterval(() => {
    attempts += 1;

    const searchInput = document.querySelector('.store-search input[name="search"]');

    if (!searchInput && attempts < maxAttempts) {
      return;
    }

    clearInterval(timer);

    if (!searchInput) return;

    const params = new URLSearchParams(window.location.search);
    const searchValue = params.get("search") || params.get("q") || "";

    if (searchValue) {
      searchInput.value = searchValue;
    }
  }, 120);
}