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
  const grid = root.querySelector(".grid3d");
  if (!card) return null;
  const local = root.hasAttribute("data-g3d-local"); // en soluciones.html "Ver solución" baja a la fila correspondiente
  const q = (s) => card.querySelector(s);
  const imgEl = q("[data-card-img]"), titleEl = q("[data-card-title]"), descEl = q("[data-card-desc]"), listEl = q("[data-card-points]");
  const quoteEl = q("[data-card-quote]"), moreEl = q("[data-card-more]"), closeEl = q("[data-card-close]");
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = window.matchMedia("(max-width: 700px), (max-height: 520px)"); // hoja inferior
  const api = { current: null, onOpen: null, onClose: null, onHint: null, trigger: null, el: card };
  const links = [...document.querySelectorAll("[data-g3d-link]")];
  let closeTimer = 0, scrollTimer = 0, openedAt = 0;

  function fill(id) {
    const d = CATALOG[id];
    imgEl.srcset = "assets/img/" + d.img + "-600.webp 600w, assets/img/" + d.img + "-1000.webp " + d.w + "w";
    imgEl.sizes = "(max-width: 700px) 100vw, 420px";
    imgEl.src = "assets/img/" + d.img + "-1000.webp"; imgEl.width = d.w; imgEl.height = d.h; imgEl.alt = d.alt;
    titleEl.textContent = d.title; descEl.textContent = d.desc;
    listEl.textContent = "";
    d.points.forEach((p) => { const li = document.createElement("li"); li.textContent = p; listEl.appendChild(li); });
    quoteEl.href = "contacto.html?tipo=" + d.tipo; moreEl.href = (local ? "#" : "soluciones.html#") + id;
  }
  function mark(id) {
    links.forEach((a) => { const on = a.dataset.g3dLink === id; a.classList.toggle("is-selected", on); a.setAttribute("aria-expanded", on ? "true" : "false"); });
  }
  function focusables() { return [...card.querySelectorAll("a[href], button:not([disabled])")].filter((e) => e.offsetParent !== null); }
  function open(id, trigger) {
    if (!CATALOG[id]) return;
    clearTimeout(closeTimer);
    const was = api.current;
    if (!was) api.trigger = trigger || document.activeElement;
    api.current = id; openedAt = performance.now(); fill(id);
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
  // abrir desde una tarjeta externa: en escritorio, si el 3D no se ve entero, primero se desplaza hasta él
  function openFrom(id, trigger) {
    clearTimeout(scrollTimer);
    if (!mobile.matches && grid) {
      const r = grid.getBoundingClientRect();
      if (r.top < 84 || r.bottom > window.innerHeight) {
        grid.scrollIntoView({ behavior: reduce && reduce.matches ? "auto" : "smooth", block: "center" });
        api.trigger = trigger;
        scrollTimer = setTimeout(() => open(id, trigger), reduce && reduce.matches ? 0 : 600);
        return;
      }
    }
    open(id, trigger);
  }
  closeEl.addEventListener("click", () => close());
  // el "click" fantasma que sigue a un toque cae sobre el fondo recién mostrado: se ignora un instante
  if (backdrop) backdrop.addEventListener("click", () => { if (performance.now() - openedAt > 500) close(); });
  moreEl.addEventListener("click", (e) => {
    if (!local) return;
    e.preventDefault(); const id = api.current; close(false);
    const t = id && document.getElementById(id);
    if (t) { t.scrollIntoView({ behavior: reduce && reduce.matches ? "auto" : "smooth", block: "start" }); if (history.replaceState) history.replaceState(null, "", "#" + id); }
  });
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
  // toque fuera de la tarjeta (el canvas y las etiquetas gestionan sus propios toques)
  document.addEventListener("pointerdown", (e) => {
    if (!api.current || performance.now() - openedAt < 500) return;
    const t = e.target;
    if (card.contains(t) || (t.closest && (t.closest("[data-g3d-link]") || t.closest(".g3d-label") || t.closest(".grid3d-canvas")))) return;
    close(false);
  });
  links.forEach((a) => {
    const id = a.dataset.g3dLink;
    a.addEventListener("click", () => { if (api.current === id) close(); else openFrom(id, a); });
    const hint = (v) => { if (api.onHint) api.onHint(v); };
    a.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hint(id); });
    a.addEventListener("pointerleave", () => hint(null));
    a.addEventListener("focus", () => hint(id)); a.addEventListener("blur", () => hint(null));
  });
  api.open = open; api.close = close; api.panelSide = () => !mobile.matches;
  return api;
}
