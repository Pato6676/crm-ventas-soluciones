# Control de Ventas y Entregas

Aplicación web **estática** (HTML + CSS + JavaScript vanilla, sin dependencias ni build) para gestionar prospectos, cotizaciones, personalizaciones y entregas de soluciones digitales (Menú QR, Agenda de Citas, Catálogo Express, Landing/Web) a negocios locales. Funciona en celular, iPad y escritorio, se puede instalar como PWA y trabaja sin conexión.

## Funciones

- **Prospectos**: negocio, contacto, WhatsApp/teléfono, giro, solución, etapa, monto (MXN), próximo seguimiento y notas. Alta, edición, eliminación, búsqueda (sin distinguir acentos), filtros por etapa/solución, "seguimiento hoy o vencido" y ordenamiento.
- **Pipeline**: vista **Tablero** por etapas (arrastrar y soltar en escritorio; botones ◀ ▶ en pantallas táctiles) y vista **Lista** (se convierte en tarjetas en el celular).
- **Métricas**: total de prospectos, cotizaciones activas, entregas pendientes y total cobrado / por cobrar.
- **WhatsApp**: mensajes de seguimiento y cierre por etapa, editables, para copiar o abrir directo en WhatsApp.
- **Checklist de entrega** por cliente, con aviso si intentas marcar *Pagado* con pasos pendientes.
- **Datos**: guardado en `localStorage`, exportar/importar JSON (combinar o reemplazar) y datos de ejemplo.
- **Seguridad**: todo texto del usuario se renderiza con `textContent` (nunca `innerHTML`), validación de formularios e importaciones, y una Content-Security-Policy estricta.

## Estructura

```
index.html        Página única
css/styles.css    Estilos (responsivos)
js/util.js        Utilidades: DOM seguro, fechas, dinero, teléfonos
js/store.js       Modelo, validación, localStorage, import/export
js/messages.js    Plantillas de WhatsApp
js/ui.js          Modales, confirmaciones y avisos
js/forms.js       Formulario, detalle + checklist, mensajes
js/app.js         Métricas, tablero, lista, filtros y arranque
manifest.json     Manifiesto PWA
sw.js             Service Worker (offline)
icons/            Íconos
```

## Ejecutar localmente

Basta abrir `index.html`. Para probar el Service Worker y la instalación como PWA se necesita servirlo por HTTP:

```bash
python3 -m http.server 8000
```

y abrir <http://localhost:8000>.

## Publicar en GitHub Pages

1. En el repositorio: **Settings → Pages**.
2. En *Build and deployment* elige **Deploy from a branch**, rama `main` y carpeta `/ (root)`.
3. Abre la URL que GitHub te indica. Todas las rutas son relativas, así que funciona en `https://usuario.github.io/repositorio/`.

Al cambiar archivos de la app, sube el número de versión de `CACHE` en `sw.js` para que los dispositivos actualicen.

## Privacidad

Los datos **nunca salen del navegador**: no hay servidor ni analítica. Cada dispositivo tiene su propia copia; usa Exportar/Importar JSON para respaldar o mover los datos.

## Modelo de datos (JSON exportado)

```json
{
  "app": "control-ventas-entregas",
  "version": 1,
  "firma": "Texto opcional para los mensajes",
  "prospectos": [
    {
      "id": "p_…", "negocio": "", "contacto": "", "telefono": "", "giro": "",
      "solucion": "Menú QR", "etapa": "Nuevo contacto", "monto": 0,
      "seguimiento": "2026-12-01", "notas": "",
      "checklist": { "datos": false, "logo": false, "qr": false, "respaldo": false, "entrega": false },
      "creado": "ISO", "actualizado": "ISO"
    }
  ]
}
```
