# Próxima toma: diseño de la primera versión

Estado: aprobado el 31/12/2026.

Referencia visual y de comportamiento: la maqueta interactiva (`docs/maqueta/primera-version.html`). Es de usar y tirar: se copia lo que hace, no su código.
Lo marcado con **(P)** es propuesta de Claude; el resto lo ha pedido o elegido la persona usuaria.

## Para qué
Saber de un vistazo qué medicación toca hoy, quién la ha tomado ya y cuándo puede ser la siguiente. Sirve para uno mismo, para niños y para mayores. No busca beneficio económico.

## Objetivos
- Ver las tomas de hoy en un reloj y apuntarlas en dos toques.
- Elegir cuándo empezar una pauta de «cada X horas» viendo dónde cae cada toma.
- Llevar a varias personas desde un mismo móvil.
- Funcionar sin conexión y sin cuentas; los datos no salen del dispositivo.

## Alcance de la primera versión
Local e individual: un solo móvil, sin compartir, sin servidor y sin cuentas. En ese móvil se puede llevar a varias personas.

- **No se ve nada de compartir:** ni el icono de cuidadores, ni el estado de sincronización, ni quién dio cada toma. Esas pantallas están en una maqueta aparte, `docs/maqueta/segunda-fase-cuidadores.html`, como referencia para la segunda fase.
- **Sí queda preparado por dentro:** identificadores únicos, fecha de cada cambio y borrados marcados, como se detalla en «Segunda fase: cuidadores». Nada más: no se construye código de sincronización por adelantado.

## Fuera de esta versión
La sincronización, que es la segunda fase. Pautas que cambian solas (bajadas de dosis, 21 días sí y 7 no), dosis según mediciones, cálculo de dosis, interacciones y control de existencias.

## Lo que sería un fracaso
- Que una toma sin apuntar desaparezca al pasar la medianoche.
- Apuntar una toma a la persona equivocada.
- Que la app parezca recomendar una dosis o un intervalo.
- Perder los datos sin haber avisado de que existe la copia de seguridad.

## Fases
Orden aprobado: PWA local, sincronización y Android.

1. **PWA** en GitHub Pages, con repositorio público y ayuda para instalarla en Android y en iPhone.
2. **Sincronización entre cuidadores**, dentro de la PWA (ver su apartado). Lleva su propio diseño técnico antes de construirse.
3. **App de Android** en Google Play: el mismo código empaquetado con Capacitor, con alarmas propias. Requiere la declaración de apps de salud de Google.
4. **iPhone en App Store**, solo si hay demanda.

La PWA y la app no comparten datos: se pasa de una a otra con la copia de seguridad. Los avisos por calendario de la PWA se mantienen sencillos, porque Android tendrá alarmas de verdad.

## Enfoques valorados
| Enfoque | A favor | En contra |
|---|---|---|
| **PWA local (primera fase)** | Gratis, Android y iPhone, sin tiendas | No puede hacer sonar sola una alarma estando cerrada |
| App en tiendas (Android, tercera fase) | Alarmas propias y fiables, instalación conocida | Revisión de las tiendas; en iPhone, 99 $ al año y un Mac |
| Herramienta dentro de Ciudadano Abierto | Reutiliza su base | Descartado: va en un repositorio nuevo |

La lógica se escribe separada de la pantalla para empaquetarla como app en la tercera fase. Los avisos van detrás de una interfaz común: calendario en la PWA, alarmas en Android **(P)**.

## Pantalla única: Hoy
De arriba abajo:
1. **Cabecera:** «Hoy, jueves 31 de diciembre», «7 de 10 tomas hechas» e icono de historial. Las tomas «si hace falta» no cuentan.
2. **Personas:** «Todos» y una por persona, con color e inicial, y botón para añadir. La fila ocupa siempre una sola línea: «Todos», hasta cuatro personas y un último botón, que es «Añadir» o, si hay más de cuatro, «Más». Este abre la lista completa, con lo que le toca a cada una, editar, añadir y buscador a partir de nueve. Si se elige a alguien que no estaba a la vista, ocupa el último hueco. Cada avatar lleva un anillo con la parte del día ya hecha y un punto amarillo si le toca algo. Filtran el reloj, el registro y el historial. Al elegir una se puede editar (nombre y horas de sueño) o quitar con sus medicinas, con opción de deshacer. Con una sola persona la fila se reduce al botón de añadir **(P)**.
   Al añadir o editar una persona se elige color en una rueda, que marca los de las demás y se salta los parecidos, para que no se repitan; se propone uno libre. Todos dejan leer el texto blanco, así que no salen tonos claros. En el círculo va una sola cosa: inicial, icono o foto. La foto se mueve y se acerca hasta encajarla, se reduce y se guarda solo en el dispositivo. El color es el de sus pines; el avatar sale en la fila, la lista y las fichas, no en los pines.
3. **Reloj de 24 horas** del día natural, con el mediodía arriba y el sueño de la persona en oscuro (el de «Yo» si se ve a todos).
   Con una persona elegida, el reloj se tiñe de su color, claro para el día y oscuro para la noche. Con «Todos», o si solo hay una persona, usa el azul genérico.
4. **Línea de mañana:** con qué toma empieza el día siguiente **(P)**.
5. **Pendientes de otros días:** aviso amarillo encima del reloj, solo si hay. Con una, dice cuál y abre su ficha; con varias, abre la lista, donde cada una lleva su día («ayer», «lun 4»).
6. **Registro de hoy y Temperatura:** dos secciones plegables, como pestañas; abrir una cierra la otra. El registro dice cuántas quedan. Empiezan plegadas y recuerdan cómo se dejaron **(P)**. Al abrir una, la pantalla sube hasta ella.
7. **Añadir medicación:** único botón principal, siempre a la vista.

### Tamaño
Con el uso normal, Hoy cabe entera desde 360 × 640, sin desplazarse: el reloj ocupa el alto que dejan los demás elementos sin reducir su letra. Puede haber que desplazarse si hay más de ocho grupos de tomas, tomas sin apuntar de antes, notas o el registro abierto. En las hojas largas de medicación, «Guardar» queda siempre a la vista.

### Pines
- Llevan nombre de la medicina, hora y persona. El color es siempre el de la persona.
- Hueco, pendiente; relleno y con ✓, tomada; gris y con ✕, no tomada. En oscuro, lo hueco deja ver el fondo, con letra blanca y el borde aclarado para que se distinga. En las listas, la barra de color sigue la misma regla. El amarillo avisa de lo que toca o falta por apuntar; el verde queda para lo tomado y los botones de apuntar.
- Estado sin depender del color: ✓ tomada, ✕ no tomada, borde amarillo si toca ahora, «desde 17:38» si es repetible.
- Las tomas a menos de 30 minutos de la primera del grupo comparten cuadro, con una franja por toma. Se ven hasta 3 líneas; si hay más de 3, dos y «N más». Al tocarlo, lista con detalle.
- Los cuadros no se solapan: se separan por el borde, pero la punta sigue en su hora.
- Tocar un hueco del reloj abre «Añadir medicación» con esa hora.

### Centro del reloj, por prioridad
Toca ahora, cuánto falta para la siguiente, ya se puede repetir, todo listo. Solo habla de hoy. La excepción es una pendiente de otro día en «cada X horas» que esconde una toma de hoy: sale tras «toca ahora», para no dar a entender que no falta nada.

Si anuncia algo pendiente, tocarlo abre esa toma o la lista. Si no, no hace nada.

## Apuntar sin abrir la ficha
- En el registro y en la lista de un grupo, cada toma que toca hoy lleva el botón «Apuntar», que la apunta a la hora actual. Si hay avisos, se movería el plan o han pasado más de 2 horas, abre la ficha.
- En la lista de un grupo, «✓ Tomadas 3» apunta juntas las de una misma persona que no necesiten la ficha. Se deshacen de una vez.

## Ficha emergente de una toma
- **Pendiente:** «Tomada ahora», «Fue a otra hora», «No se tomó» y «Dejar de tomar esta medicina». Muestra cuándo fue la última. Las repetibles no tienen «No se tomó».
- **Pendiente de un día anterior:** pregunta «¿Se tomó ayer a las 21:15?», con «Sí, a su hora», «Se tomó a otra hora» (que incluye «Tomada ahora») y «No se tomó». Así no se confunde con la de hoy.
- **Apuntada:** corregir la hora, nota («vomitó»), borrar.
- **Avisos antes de apuntar:** si hay otra toma, anterior o posterior, a menos tiempo del intervalo (también en el mismo minuto), si es más de 1 hora antes de una toma por días, o si se supera el máximo en cualquier tramo de 24 h que incluya la toma. Se puede apuntar igualmente: el registro debe reflejar lo ocurrido.
- **Toma desplazada 30 minutos o más en «cada X horas»:** pregunta si contar X horas desde la toma real o mantener el plan, con la hora resultante de cada opción.
- Toda acción se puede deshacer.

## Añadir medicación
La medicina se elige en un selector a pantalla completa: buscador que no distingue tildes, las ya usadas en casa arriba con quién las toma, y unas 60 habituales por grupos. Si no está, se usa lo escrito. La lista solo tiene nombres, sin dosis ni indicaciones; no incluye insulina ni anticoagulantes, que quedan fuera de esta versión. Conviene que la revise un farmacéutico antes de publicar en Google Play **(P)**. Si esa persona ya la tomaba, se propone la misma cantidad que se apuntó.

Después: para quién, cantidad en texto libre y una de tres formas:
- **Una toma:** ya tomada o prevista. Opcional: horas mínimas para repetir y máximo en 24 h. Si esa persona ya tiene esa medicina suelta, se apunta en ella, con sus avisos.
- **Cada X horas (3 a 24):** aparece el reloj. La primera toma se mueve de 15 en 15 minutos arrastrando una pastilla, tocando una hora de la esfera o con botones − y + (mantener pulsado sigue avanzando); las demás la siguen. La primera destaca por tamaño y lleva flechas. Muestra cuántas caen durante el sueño, el inicio que menos molesta, «Empiezo ahora» y «La primera ya está tomada». Si X no divide 24, avisa de que el horario cambia a diario.
- **Por días:** todos, alternos, cada N días o días de la semana, con una o varias horas. Cada hora puede llevar su cantidad. Sin reloj de planificación.

Las dos últimas admiten duración. Una medicina se puede editar: el cambio vale desde ese momento y no altera lo apuntado.

## Reglas de cálculo
- «Cada X horas» cuenta horas transcurridas, también con cambio de hora. «Por días» sigue la hora local.
- Siguiente toma: última toma + X; si se saltó o se eligió mantener el plan, hora prevista + X.
- Duración de N días: desde la primera toma hasta N × 24 h después, sin incluir ese instante.
- Cada apunte guarda la hora real y la prevista. El día cambia a las 00:00 locales, aunque la app esté abierta.

## Avisos
- Al guardar se ofrece un archivo de calendario (.ics) con un aviso por toma. «Por días» usa repeticiones; «cada X horas», una entrada por toma hasta el final o, sin fin, los próximos 14 días **(P)**.
- Si el plan se mueve o se edita, la app dice que los avisos del calendario han quedado antiguos y ofrece el archivo nuevo. No promete que se borren los anteriores.
- Con la app abierta, aviso visible y sonido si el navegador lo permite.
- **Riesgo principal:** iPhone y Android importan estos archivos de forma distinta. Es lo primero que se prueba en móviles reales.

## Historial y copia
- Días anteriores por persona, con corrección y notas.
- Copia de seguridad en un archivo, exportar e importar, dentro del historial. Importar pide confirmación porque sustituye los datos.
- Se recuerda guardar una copia a partir de 10 apuntes y, después, cada 30 días si hay cambios sin copiar. Se puede posponer.
- Si falla el guardado, se avisa: nunca se da por apuntado algo no guardado.

## Segunda fase: cuidadores
- **Compartir:** se elige a qué personas, y el otro móvil escanea un código de un solo uso que caduca a los 10 minutos. Sin cuentas. El resto de personas no se comparte.
- **Cifrado de extremo a extremo:** la clave va en el código; el servidor solo guarda datos que no puede leer.
- **Autoría:** cada toma dice quién la dio. En la maqueta todos los cuidadores pueden apuntar y cambiar pautas; si conviene limitar a algunos (abuelos, canguros) a solo apuntar, se decide en esta fase.
- **Unirse:** si ya existe alguien con ese nombre, pregunta si es la misma persona y une o separa.
- **Sin conexión:** aviso amarillo con la hora de la última actualización, y otro antes de apuntar. Lo propio sale como «Sin enviar».
- **Coincidencias:** dos apuntes de la misma medicina, de cuidadores distintos y a menos de 30 minutos, hacen que pregunte si son la misma toma. Hasta responder cuentan como dos.
- **Dejar de compartir:** cada móvil conserva lo apuntado hasta entonces.
- **Por decidir en su diseño:** servicio en la nube y su coste, política de privacidad (datos de salud, también de menores), qué pasa si se pierde un móvil y si se aprovecha el servidor para avisos con la app cerrada.
- **Desde la primera fase:** cada persona, medicina y apunte lleva un identificador único, desde qué dispositivo y cuándo se cambió, y los borrados se marcan en vez de eliminarse.

## Cómo se hace (P)
- Angular con señales, TypeScript, sin servidor ni analítica. Datos en IndexedDB, con versión para poder migrarlos.
- Tres partes: reglas de tomas (funciones puras, sin leer el reloj del sistema por su cuenta), almacenamiento y pantalla.
- Tests de las reglas: medianoche, cambio de hora, retrasos, máximo en 24 h, duración, días alternos y varias personas.
- Accesible: teclado, lector de pantalla, objetivos de 44 px, tema claro y oscuro.
- Letras alojadas en la app, para que funcione sin conexión desde la primera visita.
- La app empieza vacía, solo con «Yo».

## Orden de construcción
1. Prueba del archivo de calendario en móviles reales.
2. Reglas de tomas con tests.
3. Hoy: reloj, ficha y registro.
4. Añadir y editar, con el planificador.
5. Personas, historial y copia.
6. Instalación, uso sin conexión y avisos.

La sincronización y la app de Android tienen cada una su propio plan.

## A decidir por quien construya
Nombres internos, estructura de carpetas, librerías menores y ajustes visuales que no cambien lo anterior.
