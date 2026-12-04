const toggle = document.getElementById("nav-toggle");
const nav = document.getElementById("site-nav");

function setMenuOpen(open) {
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  nav.classList.toggle("open", open);
}

toggle.addEventListener("click", () => {
  setMenuOpen(toggle.getAttribute("aria-expanded") !== "true");
});

nav.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link || toggle.getAttribute("aria-expanded") !== "true" ||
      event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;

  const href = link.getAttribute("href");
  setMenuOpen(false);
  if (href?.startsWith("#") && href.length > 1) {
    // Keep the native fragment/history behavior; do not focus the hidden link.
    document.getElementById(href.slice(1))?.focus({ preventScroll: true });
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
    setMenuOpen(false);
    toggle.focus();
  }
});
document.getElementById("copyright-year").textContent = String(new Date().getFullYear());
