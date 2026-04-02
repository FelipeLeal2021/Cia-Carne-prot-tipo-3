document.addEventListener("DOMContentLoaded", () => {
  initCriticalUI();
  initApp();
});

document.addEventListener("partialsLoaded", () => {
  waitForCartShell();
  renderCartDrawer();
  bindDirectCartButtons();
  highlightCurrentNavigation();
  highlightStoreQuickPills();
});

const CART_STORAGE_KEY = "cia_carne_visual_cart";
const CHECKOUT_DEFAULT_SHIPPING = 14.9;
const WHATSAPP_BASE_URL = "https://wa.me/5531980392433";

function initCriticalUI() {
  initCartSystem();
}

function initApp() {
  safeRun(highlightCurrentNavigation, "highlightCurrentNavigation");
  safeRun(highlightStoreQuickPills, "highlightStoreQuickPills");
  safeRun(initCatalogPage, "initCatalogPage");
  safeRun(initHomeFeaturedSection, "initHomeFeaturedSection");
  safeRun(initProductPageCartCta, "initProductPageCartCta");
  safeRun(initCheckoutPage, "initCheckoutPage");
}

function safeRun(fn, label) {
  try {
    if (typeof fn === "function") {
      fn();
    }
  } catch (error) {
    console.error(`[${label}]`, error);
  }
}

/* ========================================
   NAVEGAÇÃO ATIVA
======================================== */
function highlightCurrentNavigation() {
  let attempts = 0;
  const maxAttempts = 40;

  const timer = setInterval(() => {
    attempts += 1;

    const navLinks = document.querySelectorAll(
      ".store-main-nav a, .store-mobile-nav a"
    );

    if (!navLinks.length && attempts < maxAttempts) {
      return;
    }

    clearInterval(timer);

    const currentFile = getCurrentPageFile();

    navLinks.forEach((link) => {
      const href = link.getAttribute("href") || "";
      const linkFile = getFileFromHref(href);

      const isStorePage =
        currentFile === "produtos.html" ||
        currentFile === "produto.html" ||
        currentFile === "checkout.html";

      const isCurrent =
        linkFile === currentFile ||
        (isStorePage && linkFile === "produtos.html");

      link.classList.toggle("is-current", Boolean(isCurrent));
    });
  }, 120);
}

function highlightStoreQuickPills() {
  if (getCurrentPageFile() !== "produtos.html") return;

  const pills = Array.from(document.querySelectorAll(".store-page-pill"));
  if (!pills.length) return;

  const params = new URLSearchParams(window.location.search);
  const line = normalizeText(params.get("line") || "");
  const tag = normalizeText(params.get("tag") || "");

  let matchedPill = null;

  if (line) {
    matchedPill = pills.find((pill) => {
      const href = pill.getAttribute("href") || "";
      const hrefParams = new URLSearchParams(href.split("?")[1] || "");
      return normalizeText(hrefParams.get("line") || "") === line;
    });
  }

  if (!matchedPill && tag) {
    matchedPill = pills.find((pill) => {
      const href = pill.getAttribute("href") || "";
      const hrefParams = new URLSearchParams(href.split("?")[1] || "");
      return normalizeText(hrefParams.get("tag") || "") === tag;
    });
  }

  pills.forEach((pill) => pill.classList.remove("active"));
  (matchedPill || pills[0])?.classList.add("active");
}

function getCurrentPageFile() {
  const path = window.location.pathname;
  const file = path.split("/").pop();
  return file || "index.html";
}

function getFileFromHref(href) {
  if (!href || href.startsWith("#")) return "";
  const cleanHref = href.split("?")[0].split("#")[0];
  return cleanHref.split("/").pop();
}

/* ========================================
   CATÁLOGO / PRODUTOS.HTML
======================================== */
function initCatalogPage() {
  const catalogGrid =
    document.getElementById("catalogGrid") ||
    document.querySelector(".catalog-grid");

  if (!catalogGrid) return;

  const searchInput = document.getElementById("catalogSearch");
  const lineFilter = document.getElementById("lineFilter");
  const tempFilter = document.getElementById("tempFilter");
  const focusFilter = document.getElementById("focusFilter");
  const sortFilter = document.getElementById("catalogSort");
  const tagButtons = Array.from(document.querySelectorAll(".filter-tag"));
  const summaryText =
    document.querySelector(".store-catalog-summary-text p") ||
    document.querySelector(".catalog-summary p");

  const allProducts = Array.isArray(window.PRODUCTS_DATA)
    ? window.PRODUCTS_DATA
    : [];

  const initialState = getCatalogStateFromUrl();
  let activeTag = initialState.tag || "todos";

  const emptyState = ensureCatalogEmptyState(catalogGrid);

  if (searchInput && initialState.search) {
    searchInput.value = initialState.search;
  }

  setSelectByNormalizedValue(lineFilter, initialState.line);
  setSelectByNormalizedValue(tempFilter, initialState.temp);
  setSelectByNormalizedValue(focusFilter, initialState.focus);
  setSelectByNormalizedValue(sortFilter, initialState.sort);
  activeTag = setActiveTagByValue(tagButtons, activeTag);

  searchInput?.addEventListener("input", applyCatalogFilters);
  lineFilter?.addEventListener("change", applyCatalogFilters);
  tempFilter?.addEventListener("change", applyCatalogFilters);
  focusFilter?.addEventListener("change", applyCatalogFilters);
  sortFilter?.addEventListener("change", applyCatalogFilters);

  tagButtons.forEach((button) => {
    button.setAttribute("role", "button");
    button.setAttribute("tabindex", "0");

    button.addEventListener("click", () => {
      tagButtons.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      activeTag = normalizeText(button.textContent);
      applyCatalogFilters();
    });

    button.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        button.click();
      }
    });
  });

  applyCatalogFilters({ skipUrlSync: true });

  function applyCatalogFilters(options = {}) {
    const rawSearchTerm = searchInput ? searchInput.value.trim() : "";
    const rawLineValue = lineFilter ? lineFilter.value : "Todas";
    const rawTempValue = tempFilter ? tempFilter.value : "Todas";
    const rawFocusValue = focusFilter ? focusFilter.value : "Todos";
    const rawSortValue = sortFilter ? sortFilter.value : "Destaques";

    const normalizedFilters = {
      searchTerm: normalizeText(rawSearchTerm),
      selectedLine: normalizeText(rawLineValue),
      selectedTemp: normalizeText(rawTempValue),
      selectedFocus: normalizeText(rawFocusValue),
      selectedSort: normalizeText(rawSortValue),
      activeTag
    };

    let filteredProducts = allProducts.filter((product) =>
      productMatchesCatalogFilters(product, normalizedFilters)
    );

    filteredProducts = sortCatalogProducts(
      filteredProducts,
      normalizedFilters.selectedSort
    );

    renderCatalogCards(catalogGrid, filteredProducts);
    bindDirectCartButtons();

    const visibleCount = filteredProducts.length;
    const totalProducts = allProducts.length;

    updateCatalogSummary(summaryText, {
      totalProducts,
      visibleCount,
      rawSearchTerm,
      selectedLine: normalizedFilters.selectedLine,
      selectedTemp: normalizedFilters.selectedTemp,
      selectedFocus: normalizedFilters.selectedFocus,
      activeTag
    });

    emptyState.style.display = visibleCount === 0 ? "block" : "none";
    catalogGrid.style.display = visibleCount === 0 ? "none" : "grid";

    if (!options.skipUrlSync) {
      syncCatalogUrl({
        search: rawSearchTerm,
        line: rawLineValue,
        temp: rawTempValue,
        focus: rawFocusValue,
        sort: rawSortValue,
        tag: activeTag
      });
    }
  }
}

function ensureCatalogEmptyState(catalogGrid) {
  let emptyState = document.querySelector(".catalog-empty-state");

  if (emptyState) return emptyState;

  emptyState = document.createElement("div");
  emptyState.className = "catalog-empty-state";
  emptyState.style.display = "none";
  emptyState.innerHTML = `
    <strong>Nenhum produto encontrado</strong>
    <span>Tente buscar por outro nome, linha ou filtro.</span>
  `;

  catalogGrid.insertAdjacentElement("afterend", emptyState);
  return emptyState;
}

function productMatchesCatalogFilters(product, filters) {
  const searchableText = getProductSearchableText(product);
  const normalizedLine = normalizeText(product.line || "");
  const normalizedStatus = normalizeText(product.status || "");
  const normalizedConservation = normalizeText(product.conservation || "");
  const normalizedFormat = normalizeText(product.format || "");
  const normalizedSpecs = normalizeText((product.specs || []).join(" "));
  const normalizedCategory = normalizeText(product.category || "");

  const matchesSearch =
    !filters.searchTerm || searchableText.includes(filters.searchTerm);

  const matchesLine =
    filters.selectedLine === "todas" ||
    normalizedLine.includes(filters.selectedLine);

  const matchesTemp =
    filters.selectedTemp === "todas" ||
    normalizedStatus.includes(filters.selectedTemp) ||
    normalizedConservation.includes(filters.selectedTemp) ||
    normalizedSpecs.includes(filters.selectedTemp);

  const matchesFocus =
    filters.selectedFocus === "todos" ||
    normalizedFormat.includes(filters.selectedFocus) ||
    normalizedSpecs.includes(filters.selectedFocus);

  const matchesTag = checkTagMatch(filters.activeTag, {
    line: normalizedLine,
    category: normalizedCategory,
    searchableText,
    format: normalizedFormat,
    specs: normalizedSpecs,
    status: normalizedStatus,
    title: normalizeText(product.name || ""),
    description: normalizeText(product.summary || ""),
    product
  });

  return matchesSearch && matchesLine && matchesTemp && matchesFocus && matchesTag;
}

function sortCatalogProducts(products, sortKey) {
  const cloned = [...products];

  if (sortKey === "menor preco") {
    return cloned.sort((a, b) => getProductPriceValue(a) - getProductPriceValue(b));
  }

  if (sortKey === "maior preco") {
    return cloned.sort((a, b) => getProductPriceValue(b) - getProductPriceValue(a));
  }

  if (sortKey === "novidades") {
    return cloned.reverse();
  }

  return cloned.sort((a, b) => getCatalogProductScore(b) - getCatalogProductScore(a));
}

function getCatalogProductScore(product) {
  const text = getProductSearchableText(product);
  let score = 0;

  if (normalizeText(product.status).includes("destaque")) score += 8;
  if (normalizeText(product.format).includes("premium")) score += 6;
  if (normalizeText(product.line).includes("processados")) score += 5;
  if (normalizeText(product.line).includes("temperados")) score += 4;
  if (normalizeText(product.line).includes("in natura")) score += 3;
  if (text.includes("bacon")) score += 3;
  if (text.includes("costela")) score += 3;
  if (text.includes("linguica")) score += 2;
  if (text.includes("defumado")) score += 2;
  score += Math.min(getProductDiscountPercentage(product), 20);

  return score;
}

function renderCatalogCards(catalogGrid, products) {
  if (!products.length) {
    catalogGrid.innerHTML = "";
    return;
  }

  catalogGrid.innerHTML = products.map(createCatalogCard).join("");
}

function createCatalogCard(product) {
  return createSalesProductCard(product, {
    cardClassName: "catalog-product-card is-sales-card",
    primaryLabel: "Adicionar",
    secondaryLabel: "Pedir agora",
    primaryHref: "#carrinho",
    secondaryHref: buildWhatsAppProductUrl(product),
    primaryIsCart: true,
    titleHref: `produto.html?slug=${encodeURIComponent(product.slug || "")}`,
    imageHref: `produto.html?slug=${encodeURIComponent(product.slug || "")}`
  });
}

function getProductNumericValue(value) {
  const parsed = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function getProductDiscountPercentage(product) {
  const oldPrice = getProductNumericValue(product.oldPrice ?? product.comparePrice);
  const currentPrice = getProductNumericValue(
    product.currentPrice ?? product.salePrice ?? product.price
  );

  if (!oldPrice || !currentPrice || oldPrice <= currentPrice) {
    return 0;
  }

  return Math.round(((oldPrice - currentPrice) / oldPrice) * 100);
}

function getProductCardFlag(product) {
  const discount = getProductDiscountPercentage(product);
  const normalizedStatus = normalizeText(product.status || "");
  const normalizedFormat = normalizeText(product.format || "");
  const normalizedLine = normalizeText(product.line || "");

  if (discount > 0) return `${discount}% OFF`;
  if (normalizedStatus.includes("destaque")) return "Mais vendido";
  if (normalizedFormat.includes("premium")) return "Premium";
  if (normalizedLine.includes("temperados")) return "Pronto para assar";
  if (normalizedLine.includes("processados")) return "Top da semana";

  return "Escolha da loja";
}

function getProductCardHook(product) {
  const normalizedLine = normalizeText(product.line || "");
  const normalizedCategory = normalizeText(product.category || "");
  const normalizedFormat = normalizeText(product.format || "");
  const specs = normalizeText((product.specs || []).join(" "));

  if (normalizedCategory.includes("bacon")) {
    return "Ótimo giro de vitrine e forte apelo de compra.";
  }

  if (normalizedCategory.includes("costela")) {
    return "Perfeito para campanhas, combos e ocasiões especiais.";
  }

  if (normalizedCategory.includes("picanha")) {
    return "Corte de maior valor percebido para uma vitrine premium.";
  }

  if (normalizedLine.includes("temperados")) {
    return "Praticidade e apresentação forte para vender mais rápido.";
  }

  if (normalizedLine.includes("processados")) {
    return "Produto estratégico para varejo, kits e revenda.";
  }

  if (normalizedLine.includes("in natura")) {
    return "Boa opção para reforçar variedade e profundidade de mix.";
  }

  if (normalizedFormat.includes("premium") || specs.includes("premium")) {
    return "Item premium com visual mais forte e ticket mais alto.";
  }

  return "Produto com boa leitura comercial para o catálogo da loja.";
}

function getProductCardNote(product) {
  const normalizedConservation = normalizeText(product.conservation || "");
  const normalizedFormat = normalizeText(product.format || "");

  if (normalizedConservation.includes("resfriado")) {
    return "Atendimento rápido e negociação consultiva.";
  }

  if (normalizedConservation.includes("congelado")) {
    return "Ideal para pedido programado e vitrine comercial.";
  }

  if (normalizedFormat.includes("kit")) {
    return "Ótimo para combos, sazonalidade e campanhas.";
  }

  return "Preço visual para protótipo e pedido via WhatsApp.";
}

function createSalesProductCard(product, options = {}) {
  const {
    cardClassName = "",
    primaryLabel = "Ver produto",
    secondaryLabel = "Pedir agora",
    primaryHref = `produto.html?slug=${encodeURIComponent(product.slug || "")}`,
    secondaryHref = buildWhatsAppProductUrl(product),
    primaryIsCart = false,
    titleHref = `produto.html?slug=${encodeURIComponent(product.slug || "")}`,
    imageHref = `produto.html?slug=${encodeURIComponent(product.slug || "")}`
  } = options;

  const productName = escapeHTML(product.name || "Produto");
  const productLine = escapeHTML(product.line || "Linha");
  const productCategory = escapeHTML(product.category || "Categoria");
  const productStatus = escapeHTML(product.status || "Catálogo");
  const productSummary = escapeHTML(product.summary || "");
  const productImage = escapeHTML(product.image || "");
  const productSpecs = Array.isArray(product.specs) ? product.specs : [];
  const productSlug = escapeHTML(product.slug || "");

  const oldPrice = getProductOldPriceLabel(product);
  const currentPrice = getProductCurrentPriceLabel(product);
  const installment = getProductInstallmentLabel(product);
  const productFlag = escapeHTML(getProductCardFlag(product));
  const productHook = escapeHTML(getProductCardHook(product));
  const productNote = escapeHTML(getProductCardNote(product));

  return `
    <article class="product-card shop-product-card ${cardClassName}" data-product-slug="${productSlug}">
      <a href="${escapeHTML(imageHref)}" class="product-card-image has-photo" aria-label="Ver ${productName}">
        <img src="${productImage}" alt="${productName}" loading="lazy" />
        <span class="product-badge">${productLine}</span>
        <span class="product-card-flag">${productFlag}</span>
      </a>

      <div class="product-card-body">
        <div class="product-card-top">
          <span class="product-code">${productCategory}</span>
          <span class="product-status">${productStatus}</span>
        </div>

        <h3>
          <a href="${escapeHTML(titleHref)}" class="product-card-title-link">${productName}</a>
        </h3>
        <p>${productSummary}</p>

        <div class="product-card-hook">
          <i class="fa-solid fa-fire"></i>
          <span>${productHook}</span>
        </div>

        <div class="shop-card-price">
          <small>${oldPrice}</small>
          <strong>${currentPrice}</strong>
          <span>${installment}</span>
        </div>

        <div class="product-meta">
          ${productSpecs
            .slice(0, 3)
            .map((spec) => `<span>${escapeHTML(spec)}</span>`)
            .join("")}
        </div>

        <div class="product-actions">
          <a
            href="${escapeHTML(primaryHref)}"
            class="product-btn-primary ${primaryIsCart ? "js-add-to-cart" : ""}"
            ${primaryIsCart ? `data-product-slug="${productSlug}"` : ""}
          >
            <i class="fa-solid ${primaryIsCart ? "fa-cart-plus" : "fa-bag-shopping"}"></i>
            <span>${escapeHTML(primaryLabel)}</span>
          </a>

          <a href="${escapeHTML(secondaryHref)}" target="_blank" rel="noopener noreferrer" class="product-btn-secondary">
            <i class="fa-brands fa-whatsapp"></i>
            <span>${escapeHTML(secondaryLabel)}</span>
          </a>
        </div>

        <div class="product-card-note">
          <i class="fa-solid fa-circle-check"></i>
          <span>${productNote}</span>
        </div>
      </div>
    </article>
  `;
}

function updateCatalogSummary(summaryText, filters) {
  if (!summaryText) return;

  const {
    totalProducts,
    visibleCount,
    rawSearchTerm,
    selectedLine,
    selectedTemp,
    selectedFocus,
    activeTag
  } = filters;

  const activeFilters = [];

  if (selectedLine !== "todas") activeFilters.push(`linha: ${selectedLine}`);
  if (selectedTemp !== "todas") activeFilters.push(`conservação: ${selectedTemp}`);
  if (selectedFocus !== "todos") activeFilters.push(`formato: ${selectedFocus}`);
  if (activeTag !== "todos") activeFilters.push(`tag: ${activeTag}`);

  if (rawSearchTerm) {
    summaryText.innerHTML = `<strong>${visibleCount} produto(s)</strong> encontrado(s) para “${escapeHTML(rawSearchTerm)}”.`;
    return;
  }

  if (activeFilters.length) {
    summaryText.innerHTML = `<strong>${visibleCount} produto(s)</strong> exibido(s) com ${activeFilters.join(" • ")}.`;
    return;
  }

  summaryText.innerHTML = `<strong>${totalProducts} produtos</strong> disponíveis nesta vitrine.`;
}

/* ========================================
   HOME / DESTAQUES
======================================== */
function initHomeFeaturedSection() {
  const homeSection =
    document.querySelector(".featured-shop-products") ||
    document.querySelector(".featured-products-section");

  const homeGrid =
    document.getElementById("homeFeaturedGrid") ||
    homeSection?.querySelector(".featured-products-grid");

  if (!homeSection || !homeGrid) return;

  const allProducts = Array.isArray(window.PRODUCTS_DATA)
    ? window.PRODUCTS_DATA
    : [];

  if (!allProducts.length) return;

  const tagButtons = Array.from(homeSection.querySelectorAll(".product-tag"));
  let activeFilter = "destaques";

  const activeButton = tagButtons.find((button) =>
    button.classList.contains("active")
  );

  if (activeButton) {
    activeFilter = getHomeFilterValue(activeButton);
  }

  tagButtons.forEach((button) => {
    button.setAttribute("role", "button");
    button.setAttribute("tabindex", "0");

    button.addEventListener("click", () => {
      tagButtons.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      activeFilter = getHomeFilterValue(button);
      renderHomeProducts(activeFilter);
    });

    button.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        button.click();
      }
    });
  });

  renderHomeProducts(activeFilter);

  function renderHomeProducts(filterKey) {
    const visibleProducts = getHomeProductsByFilter(filterKey, allProducts).slice(0, 4);

    homeGrid.innerHTML = visibleProducts.length
      ? visibleProducts.map(createHomeFeaturedCard).join("")
      : `
        <div class="catalog-empty-state">
          <strong>Nenhum produto encontrado</strong>
          <span>Tente trocar o filtro da vitrine.</span>
        </div>
      `;

    bindDirectCartButtons();
  }
}

function getHomeProductsByFilter(filterKey, products) {
  const normalizedFilter = normalizeText(filterKey).replace(/\s+/g, "-");

  if (normalizedFilter === "processados") {
    return products.filter((product) => normalizeText(product.line).includes("processados"));
  }

  if (normalizedFilter === "temperados") {
    return products.filter((product) => normalizeText(product.line).includes("temperados"));
  }

  if (normalizedFilter === "in-natura") {
    return products.filter((product) => normalizeText(product.line).includes("in natura"));
  }

  if (normalizedFilter === "ofertas") {
    return [...products].sort((a, b) => {
      const discountA = getProductDiscountPercentage(a);
      const discountB = getProductDiscountPercentage(b);

      if (discountB !== discountA) return discountB - discountA;
      return getCatalogProductScore(b) - getCatalogProductScore(a);
    });
  }

  return getCuratedHomeProducts(products);
}

function getCuratedHomeProducts(products) {
  return [...products].sort((a, b) => {
    const discountA = getProductDiscountPercentage(a);
    const discountB = getProductDiscountPercentage(b);

    if (discountB !== discountA) {
      return discountB - discountA;
    }

    return getCatalogProductScore(b) - getCatalogProductScore(a);
  });
}

function createHomeFeaturedCard(product) {
  return createSalesProductCard(product, {
    cardClassName: "is-sales-card",
    primaryLabel: "Adicionar",
    secondaryLabel: "Pedir agora",
    primaryHref: "#carrinho",
    secondaryHref: buildWhatsAppProductUrl(product),
    primaryIsCart: true,
    titleHref: `produto.html?slug=${encodeURIComponent(product.slug || "")}`,
    imageHref: `produto.html?slug=${encodeURIComponent(product.slug || "")}`
  });
}

function getHomeFilterValue(button) {
  return (
    button.dataset.homeFilter ||
    normalizeText(button.textContent).replace(/\s+/g, "-")
  );
}

/* ========================================
   CARRINHO VISUAL
======================================== */
function initCartSystem() {
  document.removeEventListener("click", handleGlobalCartClick);
  document.addEventListener("click", handleGlobalCartClick);

  document.removeEventListener("keydown", handleCartEscape);
  document.addEventListener("keydown", handleCartEscape);

  window.removeEventListener("storage", renderCartDrawer);
  window.addEventListener("storage", renderCartDrawer);

  waitForCartShell();
  bindDirectCartButtons();
  observeCartButtons();
}

function bindDirectCartButtons(root = document) {
  const buttons = root.querySelectorAll(".js-add-to-cart");

  buttons.forEach((button) => {
    if (button.dataset.cartBound === "true") return;

    button.dataset.cartBound = "true";
    button.addEventListener("click", directAddToCartHandler);
  });
}

function observeCartButtons() {
  if (window.__cartObserverInitialized) return;
  window.__cartObserverInitialized = true;

  const observer = new MutationObserver(() => {
    bindDirectCartButtons();
    mountCartElements();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

function directAddToCartHandler(event) {
  event.preventDefault();
  event.stopPropagation();

  const button = event.currentTarget;
  const slug =
    button.dataset.productSlug ||
    getProductSlugFromCard(button);

  if (!slug) return;

  addProductToCart(slug, 1);
  pulseCartCount();
  renderCheckoutPage();

  window.setTimeout(() => {
    openCartDrawer();
  }, 80);
}

function handleCartEscape(event) {
  if (event.key === "Escape") {
    closeCartDrawer();
  }
}

function waitForCartShell() {
  let attempts = 0;
  const maxAttempts = 140;

  const timer = setInterval(() => {
    attempts += 1;

    const drawer = document.getElementById("storeCartDrawer");
    const overlay = document.getElementById("storeCartOverlay");
    const countEls = document.querySelectorAll("[data-cart-count]");

    if ((!drawer || !overlay || !countEls.length) && attempts < maxAttempts) {
      return;
    }

    clearInterval(timer);

    mountCartElements();
    renderCartDrawer();
  }, 120);
}

function mountCartElements() {
  const drawer = document.getElementById("storeCartDrawer");
  const overlay = document.getElementById("storeCartOverlay");

  if (drawer && drawer.parentElement !== document.body) {
    document.body.appendChild(drawer);
  }

  if (overlay && overlay.parentElement !== document.body) {
    document.body.appendChild(overlay);
  }
}

function initProductPageCartCta() {
  if (getCurrentPageFile() !== "produto.html") return;

  let attempts = 0;
  const maxAttempts = 60;

  const timer = setInterval(() => {
    attempts += 1;

    const ctaGroup = document.querySelector(".product-store-cta-group");
    if (!ctaGroup && attempts < maxAttempts) {
      return;
    }

    clearInterval(timer);

    if (!ctaGroup || ctaGroup.querySelector(".product-store-cart-cta")) {
      return;
    }

    const slug = getProductSlugFromPage();

    const cartButton = document.createElement("a");
    cartButton.href = "#carrinho";
    cartButton.className = "btn-secondary product-store-cart-cta js-add-to-cart";
    cartButton.setAttribute("data-product-slug", slug);
    cartButton.innerHTML = `
      <i class="fa-solid fa-cart-plus"></i>
      <span>Adicionar ao carrinho</span>
    `;

    ctaGroup.insertBefore(cartButton, ctaGroup.firstElementChild || null);
    bindDirectCartButtons(ctaGroup);
  }, 120);
}

function handleGlobalCartClick(event) {
  const openCartTrigger = event.target.closest(".js-open-cart");
  if (openCartTrigger) {
    event.preventDefault();
    openCartDrawer();
    return;
  }

  const closeCartTrigger = event.target.closest(".js-close-cart");
  if (closeCartTrigger) {
    event.preventDefault();
    closeCartDrawer();
    return;
  }

  if (event.target.id === "storeCartOverlay") {
    closeCartDrawer();
    return;
  }

  const addToCartTrigger = event.target.closest(".js-add-to-cart");
  if (addToCartTrigger) {
    event.preventDefault();
    event.stopPropagation();

    const slug =
      addToCartTrigger.dataset.productSlug ||
      getProductSlugFromCard(addToCartTrigger);

    if (!slug) return;

    addProductToCart(slug, 1);
    pulseCartCount();
    renderCheckoutPage();

    window.setTimeout(() => {
      openCartDrawer();
    }, 80);

    return;
  }

  const increaseTrigger = event.target.closest(".js-cart-increase");
  if (increaseTrigger) {
    event.preventDefault();
    updateCartItemQuantity(increaseTrigger.dataset.productSlug, 1);
    return;
  }

  const decreaseTrigger = event.target.closest(".js-cart-decrease");
  if (decreaseTrigger) {
    event.preventDefault();
    updateCartItemQuantity(decreaseTrigger.dataset.productSlug || "", -1);
    return;
  }

  const removeTrigger = event.target.closest(".js-cart-remove");
  if (removeTrigger) {
    event.preventDefault();
    removeProductFromCart(removeTrigger.dataset.productSlug);
    return;
  }

  const finishCheckoutTrigger = event.target.closest("[data-checkout-finish]");
  if (finishCheckoutTrigger) {
    event.preventDefault();
    handleCheckoutFinish();
  }
}

function getProductSlugFromCard(element) {
  return element.closest("[data-product-slug]")?.dataset.productSlug || "";
}

function getProductSlugFromPage() {
  const params = new URLSearchParams(window.location.search);
  return params.get("slug") || "bacon-em-cubos";
}

function getStoredCart() {
  try {
    const rawValue = window.localStorage.getItem(CART_STORAGE_KEY);
    const parsedValue = rawValue ? JSON.parse(rawValue) : [];
    return Array.isArray(parsedValue) ? parsedValue : [];
  } catch (error) {
    return [];
  }
}

function saveStoredCart(cartItems) {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
  } catch (error) {
    /* noop */
  }
}

function addProductToCart(slug, quantity = 1) {
  const product = window.getProductBySlug?.(slug);
  if (!product) return;

  const cartItems = getStoredCart();
  const existingItem = cartItems.find((item) => item.slug === slug);

  if (existingItem) {
    existingItem.quantity += quantity;
  } else {
    cartItems.push({
      slug,
      quantity: Math.max(1, quantity)
    });
  }

  saveStoredCart(cartItems);
  renderCartDrawer();
}

function updateCartItemQuantity(slug, delta) {
  if (!slug) return;

  const cartItems = getStoredCart();
  const item = cartItems.find((entry) => entry.slug === slug);
  if (!item) return;

  item.quantity += delta;

  const sanitizedItems = cartItems.filter((entry) => entry.quantity > 0);
  saveStoredCart(sanitizedItems);
  renderCartDrawer();
  renderCheckoutPage();
}

function removeProductFromCart(slug) {
  const nextCart = getStoredCart().filter((item) => item.slug !== slug);
  saveStoredCart(nextCart);
  renderCartDrawer();
  renderCheckoutPage();
}

function getResolvedCartItems() {
  return getStoredCart()
    .map((item) => {
      const product = window.getProductBySlug?.(item.slug);
      if (!product) return null;

      return {
        ...product,
        quantity: Math.max(1, Number(item.quantity) || 1)
      };
    })
    .filter(Boolean);
}

function getCartSubtotalValue(items) {
  return items.reduce((total, item) => {
    const price = getProductNumericValue(
      item.currentPrice ?? item.salePrice ?? item.price
    );
    return total + (price || 0) * item.quantity;
  }, 0);
}

function renderCartDrawer() {
  const drawer = document.getElementById("storeCartDrawer");
  const overlay = document.getElementById("storeCartOverlay");
  const itemList = document.querySelector("[data-cart-items]");
  const emptyState = document.querySelector("[data-cart-empty]");
  const countElements = document.querySelectorAll("[data-cart-count]");
  const subtotalElement = document.querySelector("[data-cart-subtotal]");
  const subtitleElement = document.querySelector("[data-cart-subtitle]");
  const finishButton = document.querySelector(".store-cart-finish");

  const cartItems = getResolvedCartItems();
  const itemCount = cartItems.reduce((total, item) => total + item.quantity, 0);
  const subtotalValue = getCartSubtotalValue(cartItems);

  countElements.forEach((element) => {
    element.textContent = String(itemCount);
    element.classList.toggle("has-items", itemCount > 0);
  });

  if (subtitleElement) {
    subtitleElement.textContent = itemCount
      ? `${itemCount} item(ns) no carrinho visual para sua apresentação`
      : "Seu carrinho está esperando seus produtos";
  }

  if (subtotalElement) {
    subtotalElement.textContent = formatCurrency(subtotalValue);
  }

  if (finishButton) {
    finishButton.classList.toggle("is-disabled", itemCount === 0);
    finishButton.setAttribute("aria-disabled", itemCount === 0 ? "true" : "false");
  }

  if (emptyState) {
    emptyState.style.display = itemCount ? "none" : "flex";
  }

  if (itemList) {
    itemList.innerHTML = cartItems
      .map(
        (item) => `
          <article class="store-cart-item">
            <a href="produto.html?slug=${escapeHTML(item.slug || "")}" class="store-cart-item-image has-photo">
              <img src="${escapeHTML(item.image || "")}" alt="${escapeHTML(item.name || "Produto")}" />
            </a>

            <div class="store-cart-item-content">
              <div class="store-cart-item-top">
                <div>
                  <strong>${escapeHTML(item.name || "Produto")}</strong>
                  <span>${escapeHTML(item.line || "Linha")}</span>
                </div>

                <button type="button" class="store-cart-item-remove js-cart-remove" data-product-slug="${escapeHTML(item.slug || "")}" aria-label="Remover produto">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>

              <div class="store-cart-item-price-row">
                <small>${getProductOldPriceLabel(item)}</small>
                <strong>${getProductCurrentPriceLabel(item)}</strong>
              </div>

              <div class="store-cart-item-bottom">
                <div class="store-cart-qty-control">
                  <button type="button" class="js-cart-decrease" data-product-slug="${escapeHTML(item.slug || "")}" aria-label="Diminuir quantidade">-</button>
                  <span>${item.quantity}</span>
                  <button type="button" class="js-cart-increase" data-product-slug="${escapeHTML(item.slug || "")}" aria-label="Aumentar quantidade">+</button>
                </div>

                <div class="store-cart-item-subtotal">
                  ${formatCurrency(
                    (getProductNumericValue(item.currentPrice ?? item.salePrice ?? item.price) || 0) * item.quantity
                  )}
                </div>
              </div>
            </div>
          </article>
        `
      )
      .join("");
  }

  if (drawer) {
    drawer.dataset.cartReady = "true";
  }

  if (overlay && !drawer?.classList.contains("is-open")) {
    overlay.classList.remove("is-visible");
  }
}

function openCartDrawer(retries = 0) {
  mountCartElements();

  const drawer = document.getElementById("storeCartDrawer");
  const overlay = document.getElementById("storeCartOverlay");

  if (!drawer || !overlay) {
    if (retries < 30) {
      window.setTimeout(() => openCartDrawer(retries + 1), 150);
    }
    return;
  }

  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
  overlay.classList.add("is-visible");
  document.body.classList.add("cart-open");

  drawer.style.transform = "translateX(0)";
  drawer.style.right = "0";
  drawer.style.visibility = "visible";
  drawer.style.pointerEvents = "auto";
  drawer.style.zIndex = "9998";

  overlay.style.opacity = "1";
  overlay.style.visibility = "visible";
  overlay.style.pointerEvents = "auto";
  overlay.style.zIndex = "9997";

  renderCartDrawer();
}

function closeCartDrawer() {
  const drawer = document.getElementById("storeCartDrawer");
  const overlay = document.getElementById("storeCartOverlay");

  if (drawer) {
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    drawer.style.transform = "";
    drawer.style.right = "";
    drawer.style.visibility = "";
    drawer.style.pointerEvents = "";
    drawer.style.zIndex = "";
  }

  if (overlay) {
    overlay.classList.remove("is-visible");
    overlay.style.opacity = "";
    overlay.style.visibility = "";
    overlay.style.pointerEvents = "";
    overlay.style.zIndex = "";
  }

  document.body.classList.remove("cart-open");
}

function pulseCartCount() {
  const countElements = document.querySelectorAll("[data-cart-count]");
  countElements.forEach((element) => {
    element.classList.add("is-pulsing");
    window.setTimeout(() => {
      element.classList.remove("is-pulsing");
    }, 450);
  });
}

function buildCartWhatsAppUrl(cartItems) {
  if (!cartItems.length) {
    return `${WHATSAPP_BASE_URL}?text=${encodeURIComponent(
      "Olá! Quero montar um pedido com os produtos da Ciacarne."
    )}`;
  }

  const lines = cartItems.map((item) => {
    const priceLabel = getProductCurrentPriceLabel(item);
    return `• ${item.name} — qtd: ${item.quantity} — ${priceLabel}`;
  });

  const subtotal = formatCurrency(getCartSubtotalValue(cartItems));

  const message = [
    "Olá! Quero continuar este pedido da loja Ciacarne:",
    "",
    ...lines,
    "",
    `Subtotal visual: ${subtotal}`,
    "",
    "Pode me passar as próximas informações?"
  ].join("\n");

  return `${WHATSAPP_BASE_URL}?text=${encodeURIComponent(message)}`;
}

/* ========================================
   CHECKOUT
======================================== */
function initCheckoutPage() {
  if (getCurrentPageFile() !== "checkout.html") return;

  initCheckoutOptionStates();
  initCheckoutFieldWatchers();
  renderCheckoutPage();
}

function initCheckoutOptionStates() {
  const optionInputs = document.querySelectorAll(
    '.checkout-option input[type="radio"]'
  );

  optionInputs.forEach((input) => {
    input.addEventListener("change", () => {
      const groupName = input.name;

      document
        .querySelectorAll(`.checkout-option input[name="${groupName}"]`)
        .forEach((groupInput) => {
          groupInput.closest(".checkout-option")?.classList.toggle(
            "active",
            groupInput.checked
          );
        });

      renderCheckoutPage();
    });
  });
}

function initCheckoutFieldWatchers() {
  const fields = document.querySelectorAll(
    "#checkoutName, #checkoutEmail, #checkoutPhone, #checkoutCpf, #checkoutCompany, #checkoutZip, #checkoutAddress, #checkoutDistrict, #checkoutCity, #checkoutState, #checkoutReference, #checkoutCardName, #checkoutCardNumber, #checkoutCardDate, #checkoutCardCvv, #checkoutInstallments, #checkoutNotes"
  );

  fields.forEach((field) => {
    field.addEventListener("input", renderCheckoutFinishLink);
    field.addEventListener("change", renderCheckoutFinishLink);
  });
}

function renderCheckoutPage() {
  if (getCurrentPageFile() !== "checkout.html") return;

  const cartItems = getResolvedCartItems();
  const itemsContainer = document.querySelector("[data-checkout-items]");
  const subtotalEl = document.querySelector("[data-checkout-subtotal]");
  const shippingEl = document.querySelector("[data-checkout-shipping]");
  const shippingLabelEl = document.querySelector("[data-checkout-shipping-label]");
  const totalEl = document.querySelector("[data-checkout-total]");
  const installmentsSelect = document.getElementById("checkoutInstallments");

  const subtotalValue = getCartSubtotalValue(cartItems);
  const shippingValue = getCheckoutShippingValue();
  const totalValue = subtotalValue + shippingValue;

  if (itemsContainer) {
    if (!cartItems.length) {
      itemsContainer.innerHTML = `
        <div class="checkout-loading-box">
          Seu carrinho está vazio. Volte para a loja e adicione produtos para continuar.
        </div>
      `;
    } else {
      itemsContainer.innerHTML = cartItems
        .map(
          (item) => `
            <article class="checkout-summary-item">
              <div class="checkout-summary-thumb has-photo">
                <img src="${escapeHTML(item.image || "")}" alt="${escapeHTML(item.name || "Produto")}" />
              </div>

              <div class="checkout-summary-content">
                <strong>${escapeHTML(item.name || "Produto")}</strong>
                <span>Qtd: ${item.quantity}</span>
                <small>${formatCurrency(
                  (getProductNumericValue(item.currentPrice ?? item.salePrice ?? item.price) || 0) * item.quantity
                )}</small>
              </div>
            </article>
          `
        )
        .join("");
    }
  }

  if (subtotalEl) subtotalEl.textContent = formatCurrency(subtotalValue);
  if (shippingEl) shippingEl.textContent = formatCurrency(shippingValue);
  if (shippingLabelEl) shippingLabelEl.textContent = formatCurrency(shippingValue);
  if (totalEl) totalEl.textContent = formatCurrency(totalValue);

  if (installmentsSelect) {
    const previousValue = installmentsSelect.value;
    installmentsSelect.innerHTML = buildCheckoutInstallmentOptions(totalValue)
      .map((label) => `<option>${label}</option>`)
      .join("");

    if (previousValue) {
      const matchedOption = Array.from(installmentsSelect.options).find(
        (option) => option.value === previousValue
      );
      if (matchedOption) {
        installmentsSelect.value = matchedOption.value;
      }
    }
  }

  renderCheckoutFinishLink();
}

function getCheckoutShippingValue() {
  const selectedDelivery = document.querySelector(
    'input[name="deliveryType"]:checked'
  );

  if (!selectedDelivery) return CHECKOUT_DEFAULT_SHIPPING;

  const normalizedValue = normalizeText(selectedDelivery.value || "");

  if (normalizedValue.includes("retirada")) {
    return 0;
  }

  return CHECKOUT_DEFAULT_SHIPPING;
}

function buildCheckoutInstallmentOptions(totalValue) {
  const sanitizedTotal = Math.max(totalValue, 0);

  if (!sanitizedTotal) {
    return [
      "1x de R$ 0,00 sem juros",
      "2x de R$ 0,00 sem juros",
      "3x de R$ 0,00 sem juros",
      "4x de R$ 0,00 sem juros"
    ];
  }

  return [1, 2, 3, 4].map((times) => {
    const installmentValue = sanitizedTotal / times;
    return `${times}x de ${formatCurrency(installmentValue)} sem juros`;
  });
}

function getCheckoutFormData() {
  const selectedPayment = document.querySelector(
    'input[name="paymentType"]:checked'
  );
  const selectedDelivery = document.querySelector(
    'input[name="deliveryType"]:checked'
  );

  return {
    name: document.getElementById("checkoutName")?.value?.trim() || "",
    email: document.getElementById("checkoutEmail")?.value?.trim() || "",
    phone: document.getElementById("checkoutPhone")?.value?.trim() || "",
    cpf: document.getElementById("checkoutCpf")?.value?.trim() || "",
    company: document.getElementById("checkoutCompany")?.value?.trim() || "",
    zip: document.getElementById("checkoutZip")?.value?.trim() || "",
    address: document.getElementById("checkoutAddress")?.value?.trim() || "",
    district: document.getElementById("checkoutDistrict")?.value?.trim() || "",
    city: document.getElementById("checkoutCity")?.value?.trim() || "",
    state: document.getElementById("checkoutState")?.value?.trim() || "",
    reference: document.getElementById("checkoutReference")?.value?.trim() || "",
    notes: document.getElementById("checkoutNotes")?.value?.trim() || "",
    installments:
      document.getElementById("checkoutInstallments")?.value?.trim() || "",
    paymentMethod: selectedPayment?.value || "Pix",
    deliveryType: selectedDelivery?.value || "Entrega comercial"
  };
}

function renderCheckoutFinishLink() {
  if (getCurrentPageFile() !== "checkout.html") return;

  const finishButton = document.querySelector("[data-checkout-finish]");
  if (!finishButton) return;

  const cartItems = getResolvedCartItems();
  const shippingValue = getCheckoutShippingValue();
  const totalValue = getCartSubtotalValue(cartItems) + shippingValue;
  const checkoutData = getCheckoutFormData();

  finishButton.href = buildCheckoutWhatsAppUrl(
    cartItems,
    checkoutData,
    shippingValue,
    totalValue
  );

  const isEmpty = !cartItems.length;
  finishButton.classList.toggle("is-disabled", isEmpty);
  finishButton.setAttribute("aria-disabled", isEmpty ? "true" : "false");
}

function handleCheckoutFinish() {
  const cartItems = getResolvedCartItems();

  if (!cartItems.length) {
    alert("Seu carrinho está vazio. Adicione produtos antes de finalizar.");
    return;
  }

  const shippingValue = getCheckoutShippingValue();
  const totalValue = getCartSubtotalValue(cartItems) + shippingValue;
  const checkoutData = getCheckoutFormData();

  window.open(
    buildCheckoutWhatsAppUrl(cartItems, checkoutData, shippingValue, totalValue),
    "_blank"
  );
}

function buildCheckoutWhatsAppUrl(
  cartItems,
  checkoutData,
  shippingValue,
  totalValue
) {
  const cartLines = cartItems.length
    ? cartItems.map((item) => {
        const unitPrice =
          getProductNumericValue(item.currentPrice ?? item.salePrice ?? item.price) || 0;
        return `• ${item.name} — qtd: ${item.quantity} — ${formatCurrency(
          unitPrice * item.quantity
        )}`;
      })
    : ["• Carrinho vazio"];

  const addressParts = [
    checkoutData.address,
    checkoutData.district,
    checkoutData.city,
    checkoutData.state,
    checkoutData.zip
  ].filter(Boolean);

  const message = [
    "Olá! Quero finalizar este pedido da loja Ciacarne:",
    "",
    "DADOS DO CLIENTE",
    `Nome: ${checkoutData.name || "Não informado"}`,
    `E-mail: ${checkoutData.email || "Não informado"}`,
    `WhatsApp: ${checkoutData.phone || "Não informado"}`,
    `CPF/CNPJ: ${checkoutData.cpf || "Não informado"}`,
    `Empresa: ${checkoutData.company || "Não informado"}`,
    "",
    "ENTREGA",
    `Tipo: ${checkoutData.deliveryType || "Entrega comercial"}`,
    `Endereço: ${addressParts.join(" - ") || "Não informado"}`,
    `Referência: ${checkoutData.reference || "Não informado"}`,
    "",
    "PAGAMENTO",
    `Forma: ${checkoutData.paymentMethod || "Pix"}`,
    `Parcelamento: ${checkoutData.installments || "Não informado"}`,
    "",
    "ITENS DO PEDIDO",
    ...cartLines,
    "",
    `Subtotal: ${formatCurrency(getCartSubtotalValue(cartItems))}`,
    `Entrega: ${formatCurrency(shippingValue)}`,
    `Total: ${formatCurrency(totalValue)}`,
    "",
    `Observações: ${checkoutData.notes || "Nenhuma observação"}`
  ].join("\n");

  return `${WHATSAPP_BASE_URL}?text=${encodeURIComponent(message)}`;
}

/* ========================================
   URL / FILTROS
======================================== */
function getCatalogStateFromUrl() {
  const params = new URLSearchParams(window.location.search);

  return {
    search: params.get("q") || params.get("search") || "",
    line: params.get("line") || "",
    temp: params.get("temp") || "",
    focus: params.get("focus") || "",
    sort: params.get("sort") || "",
    tag: normalizeText(params.get("tag") || "")
  };
}

function setSelectByNormalizedValue(selectElement, value) {
  if (!selectElement || !value) return;

  const match = Array.from(selectElement.options).find(
    (option) => normalizeText(option.value) === normalizeText(value)
  );

  if (match) {
    selectElement.value = match.value;
  }
}

function setActiveTagByValue(tagButtons, value) {
  if (!Array.isArray(tagButtons) || !tagButtons.length) {
    return "todos";
  }

  const normalizedValue = normalizeText(value || "todos");

  const matchedButton =
    tagButtons.find((button) => normalizeText(button.textContent) === normalizedValue) ||
    tagButtons.find((button) => button.classList.contains("active")) ||
    tagButtons[0];

  tagButtons.forEach((button) => {
    button.classList.toggle("active", button === matchedButton);
  });

  return normalizeText(matchedButton.textContent);
}

function syncCatalogUrl(filters) {
  const queryString = buildCatalogQueryString(filters);
  const nextUrl = queryString ? `produtos.html?${queryString}` : "produtos.html";
  const currentFile = getCurrentPageFile();
  const currentUrl = `${currentFile}${window.location.search}`;

  if (currentFile === "produtos.html" && currentUrl !== nextUrl) {
    window.history.replaceState({}, "", nextUrl);
  }
}

function buildCatalogQueryString(filters = {}) {
  const params = new URLSearchParams();

  const search = String(filters.search || "").trim();
  const line = String(filters.line || "").trim();
  const temp = String(filters.temp || "").trim();
  const focus = String(filters.focus || "").trim();
  const sort = String(filters.sort || "").trim();
  const tag = normalizeText(filters.tag || "");

  if (search) params.set("q", search);
  if (line && normalizeText(line) !== "todas") params.set("line", line);
  if (temp && normalizeText(temp) !== "todas") params.set("temp", temp);
  if (focus && normalizeText(focus) !== "todos") params.set("focus", focus);
  if (sort && normalizeText(sort) !== "destaques") params.set("sort", sort);
  if (tag && tag !== "todos") params.set("tag", tag);

  return params.toString();
}

/* ========================================
   PRODUTOS / PREÇO / WHATSAPP
======================================== */
function getProductSearchableText(product) {
  return normalizeText(
    [
      product.name,
      product.summary,
      product.description,
      product.line,
      product.category,
      product.status,
      product.conservation,
      product.format,
      ...(product.specs || [])
    ]
      .filter(Boolean)
      .join(" ")
  );
}

function getProductPriceValue(product) {
  const candidate =
    product.price ??
    product.currentPrice ??
    product.salePrice ??
    null;

  const parsed = Number(String(candidate).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER;
}

function getProductCurrentPriceLabel(product) {
  const price =
    product.currentPrice ??
    product.salePrice ??
    product.price ??
    null;

  if (price === null || price === undefined || price === "") {
    return "Solicitar valor";
  }

  return formatCurrency(price);
}

function getProductOldPriceLabel(product) {
  const oldPrice = product.oldPrice ?? product.comparePrice ?? null;

  if (oldPrice === null || oldPrice === undefined || oldPrice === "") {
    return "Valor sob consulta";
  }

  return formatCurrency(oldPrice);
}

function getProductInstallmentLabel(product) {
  if (product.installmentText) return product.installmentText;
  if (product.installments) return String(product.installments);
  if (product.price || product.currentPrice || product.salePrice) {
    return "Consulte condições de pagamento";
  }
  return "Atendimento comercial rápido";
}

function buildWhatsAppProductUrl(product) {
  const text = `Olá! Tenho interesse no produto ${product.name || "Ciacarne"}. Pode me passar mais informações?`;
  return `${WHATSAPP_BASE_URL}?text=${encodeURIComponent(text)}`;
}

function formatCurrency(value) {
  const numericValue = Number(String(value).replace(",", "."));

  if (!Number.isFinite(numericValue)) {
    return String(value);
  }

  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(numericValue);
}

/* ========================================
   MATCH / HELPERS
======================================== */
function checkTagMatch(activeTag, data) {
  if (!activeTag || activeTag === "todos") {
    return true;
  }

  const {
    title = "",
    description = "",
    line = "",
    category = "",
    searchableText = "",
    format = "",
    specs = "",
    status = "",
    product = null
  } = data;

  if (
    activeTag === "processados" ||
    activeTag === "temperados" ||
    activeTag === "in natura"
  ) {
    return line.includes(activeTag);
  }

  if (activeTag === "bacon") return searchableText.includes("bacon");
  if (activeTag === "costela") return searchableText.includes("costela");
  if (activeTag === "linguicas") return searchableText.includes("linguica");
  if (activeTag === "ofertas") return getProductDiscountPercentage(product || {}) > 0;

  if (activeTag === "destaques" || activeTag === "mais vendidos") {
    return (
      status.includes("destaque") ||
      format.includes("premium") ||
      specs.includes("premium") ||
      category.includes("destaque") ||
      getProductDiscountPercentage(product || {}) > 0
    );
  }

  return (
    title.includes(activeTag) ||
    description.includes(activeTag) ||
    line.includes(activeTag) ||
    category.includes(activeTag) ||
    format.includes(activeTag) ||
    specs.includes(activeTag) ||
    searchableText.includes(activeTag)
  );
}

function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function escapeHTML(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ========================================
   EXPORTS GLOBAIS
======================================== */
window.createSalesProductCard = createSalesProductCard;
window.getProductCurrentPriceLabel = getProductCurrentPriceLabel;
window.getProductOldPriceLabel = getProductOldPriceLabel;
window.getProductInstallmentLabel = getProductInstallmentLabel;
window.buildWhatsAppProductUrl = buildWhatsAppProductUrl;
window.formatCurrency = formatCurrency;