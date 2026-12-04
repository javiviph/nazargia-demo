(function () {
  "use strict";

  var header = document.getElementById("site-header");
  var toggle = document.querySelector(".menu-toggle");
  var menu = document.getElementById("menu");

  function onScroll() {
    if (header) header.classList.toggle("scrolled", window.scrollY > 8);
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  if (toggle && menu) {
    function closeMenu() {
      menu.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Abrir menú");
    }
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      menu.classList.toggle("open", !open);
      toggle.setAttribute("aria-expanded", String(!open));
      toggle.setAttribute("aria-label", open ? "Abrir menú" : "Cerrar menú");
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeMenu();
    });
  }

  // Cookies: technical only, store the choice locally.
  var banner = document.getElementById("cookies");
  if (banner) {
    var stored = null;
    try { stored = localStorage.getItem("nazargia-demo-cookies"); } catch (e) {}
    if (!stored) {
      window.setTimeout(function () { banner.classList.add("show"); }, 1800);
    }
    banner.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-cookie]");
      if (!btn) return;
      try { localStorage.setItem("nazargia-demo-cookies", btn.getAttribute("data-cookie")); } catch (err) {}
      banner.classList.remove("show");
    });
  }

  // Reveal on scroll.
  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && items.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("in"); });
  }

  // Demo form: never sends data.
  var form = document.querySelector("[data-demo-form]");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var note = form.querySelector("[data-form-result]");
      if (note) {
        note.hidden = false;
        note.focus();
      }
    });
  }
})();
