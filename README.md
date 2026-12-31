# Próxima toma

App para ver en un reloj qué medicación toca hoy, apuntarla y planificar pautas de varias personas. También lleva un registro de temperatura. Funciona en un solo móvil, sin conexión y sin cuentas.

Dirección, cuando se despliegue `main`: https://fdom92.github.io/proxima-toma/

## Qué no es

No interpreta la temperatura ni cambia nada según ella. No calcula dosis, no comprueba si dos medicinas se pueden tomar juntas y no sustituye al médico ni al farmacéutico. Solo repite la pauta que se escribe en ella y avisa si una toma cae demasiado cerca de otra según esa pauta.

Con la app cerrada no suena nada. Para eso lleva las tomas al calendario del móvil, y es el calendario quien avisa.

## Privacidad

Los nombres, las fotos, las medicinas y las temperaturas se guardan en el móvil y no se envían a ningún sitio. No hay estadísticas ni servicios de terceros. Solo salen si la persona guarda una copia, comparte un informe o lleva los avisos a su calendario, que puede tener su propia copia en la nube.

Si se borran los datos del navegador, se pierden: conviene guardar una copia desde el historial.

## Instalarla

- **Android:** menú del navegador, «Instalar app» o «Añadir a pantalla de inicio».
- **iPhone** (iOS 17 o posterior): en Safari, «Compartir» y «Añadir a pantalla de inicio». La app instalada puede empezar vacía: mejor instalarla antes de apuntar nada, o pasar los datos con una copia.

## Informe

Desde el historial se saca un PDF con la pauta, las tomas, las temperaturas y las notas de una persona. Se crea en el móvil y solo sale si se comparte.

## Desarrollo

Requiere Node 22.22.3 o posterior.

```bash
npm ci
npm start        # desarrollo
npm test         # reglas y componentes
npm run e2e      # navegador, sobre la versión construida
npm run servir   # sirve lo construido con «npm run build»
```

- `src/app/dominio/`: reglas, sin pantalla ni reloj propio. `datos/`: guardado y copia. `estado/`: une ambos. El resto, pantallas.
- Diseño: `docs/superpowers/specs/2026-12-31-proxima-toma-design.md`. Maquetas, con datos inventados: `docs/maqueta/`.
- Pendiente en móviles reales: `docs/PRUEBA-AVISOS.md`.
- La lista de medicinas (`src/app/anadir/medicinas.ts`) solo tiene nombres y está pendiente de que la revise un farmacéutico.
