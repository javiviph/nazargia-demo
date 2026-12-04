/* Arranque del diorama: tarjeta de detalle inmediata (sin WebGL) y Three.js solo al acercarse la sección. */
import { setupCard } from "./grid3d-card.js";
const box = document.getElementById("grid3d");
if (box) {
  const stage = box.closest(".g3d-stage") || document;
  const card = setupCard(stage);
  const fallback = (e) => { box.classList.add("is-fallback"); if (e) console.warn("Diorama 3D no disponible:", e.message); };
  const load = () => import("./grid3d.js").then((m) => m.mountGrid3D(box, { card })).catch(fallback);
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: "300px 0px" });
    io.observe(box);
  } else fallback();
}
