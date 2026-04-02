async function loadPartial(selector, file) {
  const element = document.querySelector(selector);
  if (!element) return false;

  try {
    const response = await fetch(file);

    if (!response.ok) {
      throw new Error(`Erro ao carregar ${file}: ${response.status}`);
    }

    const html = await response.text();
    element.innerHTML = html;
    return true;
  } catch (error) {
    console.error(`Erro ao carregar partial ${file}:`, error);
    return false;
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  const headerLoaded = await loadPartial("#site-header", "partials/header.html");
  const footerLoaded = await loadPartial("#site-footer", "partials/footer.html");

  document.dispatchEvent(
    new CustomEvent("partialsLoaded", {
      detail: { headerLoaded, footerLoaded }
    })
  );
});