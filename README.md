# Próxima toma

App para ver en un reloj qué medicación toca hoy, apuntarla y planificar pautas de varias personas. Funciona en un solo móvil, sin conexión y sin cuentas.

En preparación: todavía no hay nada que instalar.

- Diseño aprobado: `docs/superpowers/specs/2026-12-31-proxima-toma-design.md`
- Plan de construcción: `docs/superpowers/plans/2026-12-31-pwa-local.md`
- Maquetas, con datos inventados: `docs/maqueta/`

No calcula dosis ni sustituye al médico o al farmacéutico.

## Desarrollo

Requiere Node 22.22.3 o posterior.

```bash
npm ci
npm start        # desarrollo
npm test         # reglas y componentes
npm run e2e      # navegador, sobre la versión construida
```
