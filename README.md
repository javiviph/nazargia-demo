# Nazargia — demo de rediseño

Maqueta estática (HTML + CSS + JS, sin build) de una propuesta de rediseño UX/UI para
nazargiarenewables.es.

> **Demo conceptual no oficial.** No está afiliada a Nazargia. Los datos de contacto,
> los casos de proyecto y sus cifras son ficticios o ilustrativos. Las cifras
> corporativas provienen del sitio original y deben validarse antes de publicar.

## Estructura

- `index.html` — inicio
- `soluciones.html` — las seis familias de solución
- `proyectos.html` — casos de ejemplo
- `contacto.html` — formulario (desactivado en la demo)
- `creditos.html` — créditos de imágenes, aviso legal, privacidad y cookies

## Local

Cualquier servidor estático sirve:

```bash
npx serve .
# o
python -m http.server 8087
```

## Notas

- Tipografías Alexandria e Inter autoalojadas (SIL OFL).
- Imágenes de Wikimedia Commons (CC) y Unsplash; autoría en `creditos.html`.
- `robots.txt` bloquea la indexación: es una demo, no la web oficial.
