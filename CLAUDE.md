# CLAUDE.md — Instrucciones del proyecto

## 🛡️ REGLA DE ORO — Identidad visual del estudio

**JAMÁS** se utilizan assets, favicons, logos, branding, badges o "Made with…" de **Lovable** (ni de ninguna otra plataforma generadora) en este proyecto. Cualquier referencia a Lovable que aparezca en el código, HTML, manifest, metadata o assets debe eliminarse de inmediato.

El favicon, los logos, el OG image y todo elemento visible al usuario **deben provenir exclusivamente del manual de marca del estudio** (carpeta `Manual de marca/`).

### Favicon oficial

- Archivo: [public/favicon.svg](public/favicon.svg) — monograma **MR** blanco sobre fondo navy `#0a1929`, con esquinas redondeadas para máxima visibilidad en la pestaña.
- Para Safari, Google y los lectores de links que no toman SVG: [public/favicon.ico](public/favicon.ico) (16, 32 y 48 px) y [public/favicon-96x96.png](public/favicon-96x96.png), sacados del mismo SVG.
- Apple touch icon: [public/apple-touch-icon.png](public/apple-touch-icon.png) — 180×180, monograma blanco sobre navy a sangre (iOS redondea las esquinas). Mismo diseño en `icon-192.png` e `icon-512.png` ([public/site.webmanifest](public/site.webmanifest)); `icon-512.png` es también el `logo` del JSON-LD.
- Está enlazado desde [index.html](index.html) con `rel="icon"` (ico, SVG y PNG), `rel="apple-touch-icon"` y `rel="manifest"`.

### Imagen al compartir el link (WhatsApp, redes)

- [public/og-marcorossi.jpg](public/og-marcorossi.jpg) — 1200×630, isologo vertical blanco del manual (`Manual de marca/SVG/Isologo vertical blanco.svg`) centrado sobre navy. Centrado a propósito: WhatsApp a veces la recorta en cuadrado.
- Si se cambia, usar **otro nombre de archivo**: Caddy la cachea una semana y WhatsApp y Facebook guardan la vista previa por URL.
- `meta name="theme-color"` debe quedar alineado con el navy del favicon (`#0a1929`).

Si se rediseña el favicon, debe seguir tres principios obligatorios:
1. **Monograma MR del estudio** (nunca otro símbolo).
2. **Alto contraste** (fondo de marca + monograma claro) para que sea el más notorio posible en la pestaña, incluso a 16×16 px.
3. **Provenir del manual de marca oficial** (`Manual de marca/SVG/Monograma*` o `Manual de marca/PNG/Monograma solo/`).

### Si el sitio sigue mostrando el favicon viejo

Es caché del navegador o del CDN. Forzar refresh: hard reload (Cmd+Shift+R) y/o redeploy con purga de caché. **No** volver a poner el favicon de Lovable como "fix temporal".
