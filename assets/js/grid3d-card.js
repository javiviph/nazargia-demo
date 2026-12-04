/* Tarjeta de detalle del diorama (sin dependencias; funciona aunque no haya WebGL).
   Los textos son los de soluciones.html (descripción y viñetas). */
const CATALOG = {
  subestaciones: {
    title: "Subestaciones prefabricadas", chip: "Subestación", tipo: "subestacion", img: "subestaciones", w: 1000, h: 750,
    alt: "Caseta prefabricada de Nazargia junto a la aparamenta de una subestación",
    desc: "El edificio completo para media y alta tensión: aparamenta, protecciones, control, servicios auxiliares y clima, integrados y probados en fábrica.",
    points: ["Diseño a medida según el reglamento del país de destino.", "Pruebas en fábrica antes del transporte.", "Montaje en días y conexión a la red en obra."]
  },
  salas: {
    title: "Salas eléctricas y centros de transformación", chip: "Centro de transformación", tipo: "sala", img: "ct", w: 1000, h: 750,
    alt: "Contenedor E-house abierto en corte: sala de celdas eléctricas con escaleras de acceso",
    desc: "Celdas, transformadores y cuadros en un módulo ventilado, accesible y preparado para conectar. La solución cuando la obra civil no llega o no compensa.",
    points: ["Ventilación, iluminación y extinción integradas.", "Accesos y pasillos dimensionados para mantenimiento.", "Ampliable por módulos en fases posteriores."]
  },
  bess: {
    title: "BESS", chip: "BESS", tipo: "bess", img: "bess", w: 1000, h: 750,
    alt: "Contenedor BESS con bastidores de baterías y puertas abiertas",
    desc: "Contenedores y salas técnicas para almacenamiento energético: protección contra incendios, climatización y conexión a red en un solo suministro.",
    points: ["Diseño coordinado con el integrador de baterías.", "Compartimentación y detección según normativa.", "Montaje rápido junto a la planta de generación."]
  },
  "data-centers": {
    title: "Data centers", chip: "Data center", tipo: "data-center", img: "datacenter", w: 1000, h: 750,
    alt: "Módulo contenerizado de data center con sala de control y bastidores de servidores",
    desc: "Módulos eléctricos y salas técnicas para ampliar capacidad sin obra civil ni paradas. Fabricados y probados antes de entrar en el edificio.",
    points: ["Integración con los sistemas de potencia y refrigeración.", "Montaje por fases para no interrumpir la operación.", "Acabados y seguridad según el nivel de disponibilidad."]
  },
  om: {
    title: "Edificios de control y O&M", chip: "Control y O&M", tipo: "om", img: "om", w: 1000, h: 750,
    alt: "Edificios prefabricados de gestión y operación eléctrica",
    desc: "Salas de operación, oficinas y talleres para el equipo que mantiene la instalación. Confort, visibilidad y acceso directo a la planta.",
    points: ["Distribución adaptada al turno y al equipamiento.", "Aislamiento térmico y acústico para operación continua.", "Opciones de oficina, vestuario y almacén técnico."]
  },
  almacenes: {
    title: "Almacenes y oficinas industriales", chip: "Almacenes", tipo: "almacen", img: "almacenes", w: 960, h: 720,
    alt: "Render de un edificio prefabricado modular para oficinas y almacén",
    desc: "Módulos ampliables para almacenaje, vestuarios o administración junto a la planta. Se instalan sin interrumpir la actividad.",
    points: ["Estructura y cerramiento adaptados a la carga de uso.", "Acabados para uso diario, no solo para obra.", "Crecimiento por módulos según necesidad."]
  }
};
export const ORDER = ["subestaciones", "salas", "bess", "data-centers", "om", "almacenes"];
export const catalog = CATALOG;

export function setupCard(root) {
  const card = root.querySelector("[data-g3d-card]");
  const backdrop = root.querySelector("[data-g3d-backdrop]");
  if (!card) return null;
  const q = (s) => card.querySelector(s);
  const imgEl = q("[data-card-img]"), titleEl = q("[data-card-title]"), descEl = q("[data-card-desc]"), listEl = q("[data-card-points]");
  const quoteEl = q("[data-card-quote]"), moreEl = q("[data-card-more]"), closeEl = q("[data-card-close]");
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = window.matchMedia("(max-width: 700px)");
  const api = { current: null, onOpen: null, onClose: null, onHint: null, trigger: null };
  let closeTimer = 0;

  function fill(id) {
    const d = CATALOG[id];
    imgEl.srcset = "assets/img/" + d.img + "-600.webp 600w, assets/img/" + d.img + "-1000.webp " + d.w + "w";
    imgEl.sizes = "(max-width: 700px) 100vw, 420px";
    imgEl.src = "assets/img/" + d.img + "-1000.webp"; imgEl.width = d.w; imgEl.height = d.h; imgEl.alt = d.alt;
    titleEl.textContent = d.title; descEl.textContent = d.desc;
    listEl.textContent = "";
    d.points.forEach((p) => { const li = document.createElement("li"); li.textContent = p; listEl.appendChild(li); });
    quoteEl.href = "contacto.html?tipo=" + d.tipo; moreEl.href = "soluciones.html#" + id;
  }
  // tarjetas de solución externas (data-g3d-link="<id>"): se resaltan con la selección y resaltan la pieza al pasar el ratón
  const links = [...document.querySelectorAll("[data-g3d-link]")];
  function mark(id) {
    root.querySelectorAll("[data-g3d-chip]").forEach((b) => b.setAttribute("aria-expanded", b.dataset.g3dChip === id ? "true" : "false"));
    links.forEach((a) => a.classList.toggle("is-selected", a.dataset.g3dLink === id));
  }
  links.forEach((a) => {
    const hint = (id) => { if (api.onHint) api.onHint(id); };
    a.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hint(a.dataset.g3dLink); });
    a.addEventListener("pointerleave", () => hint(null));
    a.addEventListener("focus", () => hint(a.dataset.g3dLink)); a.addEventListener("blur", () => hint(null));
  });
  function focusables() { return [...card.querySelectorAll("a[href], button:not([disabled])")].filter((e) => e.offsetParent !== null); }
  function open(id, trigger) {
    if (!CATALOG[id]) return;
    clearTimeout(closeTimer);
    const was = api.current;
    if (!was) api.trigger = trigger || document.activeElement;
    api.current = id; fill(id);
    card.hidden = false; if (backdrop) backdrop.hidden = false;
    if (mobile.matches) document.documentElement.classList.add("g3d-lock");
    requestAnimationFrame(() => { card.classList.add("is-open"); if (backdrop) backdrop.classList.add("is-open"); });
    card.scrollTop = 0; closeEl.focus({ preventScroll: true });
    if (api.onOpen) api.onOpen(id, was);
    mark(id);
  }
  function close(restore = true) {
    if (!api.current) return;
    api.current = null; card.classList.remove("is-open"); if (backdrop) backdrop.classList.remove("is-open");
    document.documentElement.classList.remove("g3d-lock");
    mark(null);
    const done = () => { if (!api.current) { card.hidden = true; if (backdrop) backdrop.hidden = true; } };
    if (reduce && reduce.matches) done(); else closeTimer = setTimeout(done, 260);
    if (api.onClose) api.onClose();
    if (restore && api.trigger && api.trigger.focus) api.trigger.focus({ preventScroll: true });
    api.trigger = null;
  }
  closeEl.addEventListener("click", () => close());
  if (backdrop) backdrop.addEventListener("click", () => close());
  document.addEventListener("keydown", (e) => {
    if (!api.current) return;
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key === "Tab") {
      const f = focusables(); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (!card.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // clic fuera de la tarjeta (el canvas gestiona sus propios clics)
  document.addEventListener("pointerdown", (e) => {
    if (!api.current) return;
    const t = e.target;
    if (card.contains(t) || (t.closest && (t.closest("[data-g3d-chip]") || t.closest(".grid3d-canvas")))) return;
    close(false);
  });
  root.querySelectorAll("[data-g3d-chip]").forEach((b) => {
    b.addEventListener("click", () => { if (api.current === b.dataset.g3dChip) close(); else open(b.dataset.g3dChip, b); });
    const hint = (id) => { if (api.onHint) api.onHint(id); };
    b.addEventListener("pointerenter", () => hint(b.dataset.g3dChip)); b.addEventListener("pointerleave", () => hint(null));
    b.addEventListener("focus", () => hint(b.dataset.g3dChip)); b.addEventListener("blur", () => hint(null));
  });
  api.open = open; api.close = close; api.panelSide = () => !mobile.matches;
  return api;
}
