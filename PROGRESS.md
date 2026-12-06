# ONUS! digital — estado del proyecto (no publicar artefactos hasta que el usuario lo diga)

## Hecho
- Datos extraídos del mod TTS "ONUS! todas las expansiones + TRAIANUS" (Despertaferro/Draco Ideas):
  - data/units.json: 130 unidades (stats leídos por OCR/plantillas de glifos; coste por voto de OCR; habilidades por iconos)
  - data/generals.json: 46 generales (+ Sine Nomine) con habilidad (campo fx)
  - data/actions.json: 28 órdenes, 40 eventos, mazo de 97 cartas de acción
  - img/u/*.webp (arte y carta completa), img/g/*.webp (retratos)
- Reglas leídas: reglamento (52 págs.). PENDIENTE leer: modo solitario (12 págs.) y libro Terrenos y Fortalezas (32 págs.).

## Pendiente (orden)
1. geom.js + engine.js (reglas fieles: activación, movimiento, carga/secciones, disparo, combate, moral, huida, fin de turno, victoria)
2. IA: 3 niveles + autoaprendizaje (self-play en Node -> weights.json; adaptación en navegador con localStorage)
3. UI canvas adaptable (PC/móvil/tablet), estilo BGA/Rally the Troops: registro de partida, sombreado de acciones del rival
4. PWA (manifest, service worker, iconos) para pantalla de inicio del iPhone 14 Pro
5. Terrenos y fortalezas (fase posterior)
## Reglas de trabajo del usuario
- Seguir el libro al pie de la letra; lo ambiguo, según la filosofía del diseño. No publicar artefactos hasta que lo pida.

## Sesión (continuación)
- UI móvil: barra de fases compacta (solo fase actual con etiqueta) en <560px.
- test/flow3.py: partida completa por UI (despliegue, órdenes, eventos, descarte, fin de turno) sin errores JS.
- Entrenamiento CEM en curso (/tmp/train.log -> data/ai_weights.json). Pendiente: validar hard>medium.
- Pendiente: terreno/fortalezas, reglas solo/opcionales, relanzar torneos, tablet/landscape.
- Terreno básico (js/terrain.js, opción "Terreno" en preparación): bosque (mov x2, +1/+1 C), colina (subir x2, +1/+1 A en melé desde lo alto), lago (infranqueable). Simétrico por semilla. Pendiente: línea de visión por bosque, prioridad desde colina, ríos/vados/puentes, villas, fortalezas/asedio (no implementados), IA consciente del terreno.
- IA: entrenamiento CEM (6 partidas/candidato) dio pesos peores (hard 2-12 vs medium) -> movido a data/ai_weights.rejected.json; el navegador usa DEFAULT_W. Medium ahora noise .6/skip .15: medium>easy 13-7, pero hard≈medium (8-12). Pendiente: mejorar heurística de hard (más partidas por candidato, rival fijo, o búsqueda a 1 jugada) para que sea claramente superior.
- Verificado tablet (820x1180) y móvil horizontal (852x393; dock compacto). Entrenamiento 2 en /tmp/train2.log -> data/ai_weights.candidate.json (14 partidas/cand.).
- Entrenamiento 2 (10 gen): validación entrenado 0.633 = por defecto 0.633 -> sin mejora, no se adopta. Hard≈medium; mejora real requiere cambios estructurales (lookahead/evaluación de combate).
- Arte del mod de Steam (2 .7z nuevos: bosques, colinas, ríos, puentes, murallas, torres, villa, torre de asedio, ariete, abrojos...) extraído en scratchpad/new1,new2. Usadas texturas de bosque/colina/lago en assets/terrain (render.js, sw cache v2). Disponible para futuras fases: ríos, puentes, fortalezas.
- IA: hard con noise 0.3 -> hard>medium 17-7 (24 partidas), hard>easy 8-4; medium .6/.15 ; medium>easy 13-7. Sin pesos entrenados.
- Terreno: LdV por bosque (>1 UD bloquea no parabólicos; parabólicos -1B), prioridad desde colina (combat.js). 
- Veteranos/Élites: repetir evento aleatorio (K.canRedraw, acción {t:'event',redraw:true}, botón en modal, IA lo usa). test/vet.mjs. Pendiente Élite: 2º evento aleatorio a elegir / 2 eventos de mano.
- Siguiente: Élite extras, pisoteo de elefantes, reglas solo/opcionales (solo.txt), ríos/vados/puentes, villas, fortalezas.
- Validación hard vs medium: 22-10 en 32 partidas (semillas 2000-2115). OK.
- Arrollo por elefantes en huida implementado (combat.js trample, test/ele.mjs). Pendiente: Élite extras, 'combatir elefantes en huida' (opción del arrollado), matar elefantes con moral exacta, solo/opcionales, ríos/vados/puentes, villas, fortalezas.
- Élite implementado (2º evento aleatorio con elección / 2 eventos de mano; combat.js eliteOptions, UI y IA). Siguiente: opcionales (rules.txt ~1874), solo.txt, elefantes (combatir/matar), ríos/vados/puentes, villas, fortalezas.
- Opcionales en preparación: General siempre activado, Sin evento aleatorio, Visibilidad limitada (>2UD -1, >6 imposible). Pendiente opcionales: varios generales, niebla de guerra, novato.
- Modo solitario: ejército IA según solo.txt (core.soloArmy, opción 'Ejército IA según Modo Solitario' en preparación). La IA digital sustituye el resto de las reglas de juego en solitario (decisiones). Pendiente: despliegue por secciones (opcional), elefantes (combatir/matar), ríos/vados/puentes, villas, fortalezas, niebla de guerra, varios generales.
- Opcionales añadidos: Unidades reforzadas (+2 vidas, C() con u.reinf), Dromedarios intimidantes (terrorOf). Pendiente opcionales: varios generales, niebla de guerra, flancos protegidos, avance en línea, vet/élite al preparar (+30/+50% coste), 3-6 jugadores. Pendiente terreno: ríos/vados/puentes, villas, fortalezas, asedio; elefantes (combatir/matar).
- Río con vado y puente (opción 'Río con vado y puente'): terrain.js riverBlocked, cruces x2 coste, arte river/ford/bridge. Pendiente: reglas de combate en vado/puente (ventaja de orilla, secciones por ancho), villas, fortalezas/asedio, elefantes (combatir/matar), niebla, varios generales, flancos protegidos, avance en línea.
- Villas (terreno: +1/+1 C melé, +2/+2 proyectiles, mov x2) y opcional Flancos protegidos (+1 moral por flanco protegido) implementados. Pendiente: avance en línea, niebla de guerra, varios generales, vet/élite al preparar, combate vado/puente, fortalezas/asedio, elefantes (combatir/matar), 3-6 jugadores.
- Niebla de guerra (opción, 6 UD): engine.fogUpdate, unidades ocultas (hidden) hasta ver o disparar; render usa hid. Falta verificar visualmente en UI y que el panel no revele cartas ocultas. Pendiente: avance en línea, varios generales, vet/élite al preparar, combate vado/puente, fortalezas/asedio, elefantes (combatir/matar), 3-6 jugadores.
- Vet/Élite al preparar: botón ☆/V/É por carta seleccionada (+30%/+50% coste), cfg.players[i].vet. Verificado setup en pantalla. Pendiente: avance en línea, varios generales, combate vado/puente, fortalezas/asedio, elefantes (combatir/matar), 3-6 jugadores, comprobar niebla en UI.
- Niebla verificada en UI (enemigo oculto, estrella de general oculta). 
- test/fuzz.mjs: 24 partidas con opciones aleatorias (terreno/río/niebla/etc.) sin fallos. Pendiente real: fortalezas/asedio, avance en línea, varios generales, 3-6 jugadores, combate vado/puente, elefantes (combatir/matar).
- ESTADO: juego base completo + terreno básico (bosque/colina/lago/río/vado/puente/villa) + opcionales (siempre activado, sin evento, visibilidad, reforzadas, dromedarios, flancos protegidos, niebla, ejército solitario, vet/élite al preparar) + IA 3 niveles.
- NO implementado aún (documentado, requiere subsistemas grandes): fortalezas/muros/torres/asedio/fuego (terrain.txt cap. IV-V; texto en 2 columnas intercaladas, leer por bloques), avance en línea, varios generales, 3-6 jugadores, combate específico vado/puente (secciones por ancho, ventaja de orilla), combatir/matar elefantes en huida (decisión del jugador), niebla para la IA.
- Zanjas y barricadas (opción): +1/+1 C melé pegada (<0.35UD), cruzar x2, artillería no cruza, arte. Falta: perder Embestir al cruzar, activar para eliminar obstáculo, regla de envolver/zanja encarar. FORTALEZAS siguen sin implementar (plan: js/fort.js).
- FORTALEZA (versión mínima, js/fort.js, opción 'Fortaleza (el rival defiende)'): línea amurallada del jugador 2 con muros, puerta y 2 torres (madera/piedra, Dureza/Resistencia del libro). Bloquean movimiento (poseFree y sweepOK). Solo se dañan con artillería (disparo; no a la puerta) y elefantes (cuerpo a cuerpo, madera/puerta); impactar > Dureza y repetir > Dureza = 1 daño; derrumbe al llegar a Resistencia. Botones 🏰 en UI, IA (struct) y fase de combate si hay ataque a estructura. Artillería solo existe como Mercenarios (Balistas/Scorpiones/Onagro).
  NO implementado: escalada (marcadores Escalar/Escalado), ocupación de muros y torres por unidades, alturas/+2/+0 C, abrir la puerta/salir, arietes, torres de asedio, atalayas, fuego/incendio, abrojos, solapamiento interior, unidades ocultas, escenarios históricos. Por tanto sin artillería/elefantes el asedio no se puede resolver (partida por turnos).
- test/fort.mjs, test/fuzz.mjs (con fort aleatorio) sin fallos.
- Embestir se pierde tras cruzar vado/zanja/barricada con movimiento (u.crossed; no cubre cargas que cruzan). Pendiente fortaleza: escalada/ocupación/alturas/arietes/torres de asedio/fuego.

## Fortaleza fase 2 (guarnición y escalada)
- fort.js: autoGarrison (torres/muros ocupados por el defensor al empezar), climbOptions/startClimb/advanceClimbs (un nivel por turno sin activar; muro 1, torre 2), ocupación al llegar arriba si está vacía o enlace de combate si hay ocupante; derrumbe: torre mata al ocupante, muro/puerta lo baja.
- core.defStats: +1/+1 a unidades en guarnición. moves: unidades en guarnición/escalando no se mueven. AI: escala si puede.
- Tests: fuzz 20/20 OK; test/climb.mjs (la IA escala, sin errores).
- Pendiente: +2/+0 de ataque del defensor y defensor golpea primero en enlace de asalto, arietes, torres de asedio, fuego, abrir puerta/salida, UI para guarnición/escalada (botón struct 'climb'), reglas opcionales (avance en línea, varios generales, 3-6 jugadores), vado/puente.
- Defensor en guarnición: +2 ataque (C) en asalto (core.attackStats).
- UI: botón Escalar y insignias 🏰/⇧n en render (fase 3 parcial). Falta: defensor golpea primero, arietes, torres de asedio, fuego.
- Defensor en estructura golpea primero en enlaces de asalto (combat.prio). Falta: arietes, torres de asedio, fuego.
- Arietes: assignRams (2 unidades de infantería del atacante, -1 F, 4 dados, +1/+1 máx 5, no disparan), insignia 🐏. Falta: torres de asedio, fuego, soltar/recoger ariete, vado/puente, reglas opcionales.
- Fuego: fireTargets/attackFire/applyFire (madera, n-1 dados, daño al final de cada turno de cada jugador, escaladores bajan), botón Incendiar, 🔥. test/fire.mjs verifica el calendario del daño. Falta: apagar fuego, torres de asedio, soltar/recoger ariete, vado/puente, opcionales.
- Apagar fuegos: douseTargets/douse (1 foco por turno), botón y IA. Falta: torres de asedio, soltar/recoger ariete, vado/puente, opcionales.
- Vado: pierde formación al entrar; defensor en la orilla golpea primero y +1 A frente a quien sale del vado (core.attackStats/combat.prio). Falta: ancho del puente (1-2 secciones), daño a puentes, torres de asedio, soltar ariete, opcionales.
- Puente: contacto máx. 2 secciones (moves.addLink). Falta: daño a puentes, torres de asedio, soltar ariete, opcionales (avance en línea, varios generales, 3-6 jugadores).
- General novato: casilla +25% de puntos por jugador en setup (ui.limOf). flow3.py OK. Pendiente: varios generales (comandante en jefe, sustituto, penalización solo sin generales), torres de asedio, soltar ariete, daño a puentes. 'Avance en línea' no figura en el texto de reglas disponible.
- Valor del ejército (victoria por bajas) cuenta vet +30% / élite +50%. Varios generales: pendiente de diseño (modelo actual de un solo General por bando).
- Ariete: soltar/recoger (fort.ramOptions/dropRam/pickRam, s.rams, botones, 🐏 en el campo). Fuzz 20/20. Falta: torres de asedio, daño a puentes, huida de elefantes (opción del rival), niebla para la IA, varios generales.
- Torre de asedio: pieza móvil del atacante (2 alturas, 6A/7B), se aborda con Escalar, mueve 2 UD con ocupante activado, asalto con +1/+1 y primer golpe, fuego aplicable; IA la mueve/asalta si está dentro (no la busca). test/siege.mjs. Falta: daño a puentes, huida de elefantes, niebla para la IA, varios generales, coste 100 pts de torre/ariete.
- Niebla/IA: las posiciones de fichas boca abajo son públicas en mesa; la IA solo usa posiciones al decidir movimiento (aceptable). Pendientes reales: combatir elefantes en huida (opción del arrollado), daño a puentes, varios generales, coste 100 pts torre/ariete, IA que busque la torre de asedio.
- Combatir elefantes en huida: el arrollado que puede y quiere (heurística: atacante ok no tirador con A+1>=defensa del elefante, héroe o general) se planta; el elefante se detiene ante él y combaten sin eventos, quedando trabados. test/ele2.mjs. Decisión por heurística también para humanos (sin modal). Pendiente: modal de decisión para humano, daño a puentes, coste 100 pts torre/ariete, varios generales.

## Estado a 2026-11-10 (decisiones)
- Fortaleza: escenario fijo (muralla, puerta, 2 torres; el atacante lleva 1 torre de asedio y 2 arietes) sin compra de puntos: decisión de diseño, el libro valora la fortaleza aparte (630 pts madera, +100% piedra; torre asedio 100; ariete 40).
- Daño a puentes: no implementado (solo artillería podría dañarlos; uso raro).
- Captura móvil 393x852 con fortaleza verificada (torre de asedio visible).
- Quedan: modal para decidir combatir elefantes en huida (humano), varios generales, 3-6 jugadores, IA que use la torre de asedio.
- IA/torre: una unidad de infantería del atacante empieza dentro de la torre de asedio (assignRams); la IA la mueve y asalta (climb2.mjs: 3 movimientos y 2 asaltos en seed 1).

## Cierre de la ronda automática (2026-11-10)
- Combatir elefantes en huida: queda con heurística automática (también para el humano); un modal exigiría pausar la fase de huida a mitad de movimiento.
- Varios generales y 3-6 jugadores: NO implementados (el modelo actual es un General por bando, carta única; el libro no define la carta del segundo general).
- Daño a puentes: no implementado.
- Todo lo demás del libro base, terreno, fortaleza (muros, torres, puerta, guarnición, escalada, arietes, torres de asedio, fuego, apagar) y opcionales (siempre activado, sin aleatorio, visibilidad, reforzadas, dromedarios, flancos, niebla, novato, veteranos/élite) está implementado y pasa fuzz 20/20.
- N jugadores (3-6) con equipos: core.teamOf/isFoe/sameTeam, s.team/s.order, zonas por tramos, despliegue alterno, turnos aliados, victoria por bando, IA y moves/combat por equipos. test/multi.mjs N (3,4,5,6) 0 errores; fuzz 2 jugadores 20/20. Falta: UI de preparación N jugadores/equipos, barra superior, colores, varios generales por jugador.

## Varios generales por jugador (regla opcional)
- Cada jugador puede llevar un General principal + hasta 3 adicionales (UI: "General adicional"). Cada unidad general tiene su carta (`u.gcard`) y estado (`u.gstat`).
- Jefe = general activo de mayor liderazgo; si cae, lo sustituye otro. -1 al moral/liderazgo solo si no queda ninguno operativo. La partida termina por muerte solo cuando mueren todos los generales del bando.
- Radios de efectos no acumulativos (basta uno en radio). Valor de ejército suma el % de cada general.
- Pendiente: avance en línea, daño a puentes, modal elefante en huida, compra de puntos de fortaleza, pruebas de pantalla de la fortaleza.

## Avance en línea y daño a puentes
- Regla opcional «Avance en línea» (casilla en preparación): botón en activación, descarta 2 cartas, valida la línea (todas libres de combate, conexión flanco a flanco < 1 UD, una unidad por flanco, continua) y activa todas; el movimiento de cada una queda limitado al de la más lenta (`u.lineCap`). Test: test/line.mjs. No se fuerza la misma dirección (el jugador la respeta).
- Puentes (madera 6/7, piedra 7/8) son estructuras con Dureza/Resistencia: la artillería puede dispararles (test/bridge.mjs). Daño colateral a la unidad encima; si cae, la unidad vuelve a su orilla y el cruce deja de existir (el río bloquea).
- Pendiente: modal elefante en huida, compra de puntos de fortaleza, pruebas de pantalla fortaleza/vado/puente, fortaleza para más de 2 jugadores.

## Elefantes en huida y compra de fortaleza
- Ajuste «Elefantes en huida» (Ajustes): Automático / Siempre / Nunca para decidir si tus unidades plantan cara al elefante que las arrolla.
- Fortaleza con compra de puntos: material (piedra ×2), tramos, torres, torre de asedio (100) y arietes (40, máx. 5); el coste se descuenta del ejército del defensor/atacante en la preparación; máx. 2 artillerías defensoras. Test: test/fortcfg.mjs.
- Pantalla (393x852) probada: preparación con fortaleza+río, botón «Disparar a puente», corregido bug de botones duplicados en fase de disparo (test/setup_ui.py, test/struct_ui.py).
- Pendiente: botones de escalada/ariete en pantalla (fase de combate); fortaleza con más de 2 jugadores; avance en línea para la IA.

## Fortaleza multijugador, IA con avance en línea, pantalla de combate
- Las piezas de fortaleza pertenecen a un bando (`q.owner` = índice de bando, 0 atacante / 1 defensor): guarniciones, arietes, torre de asedio, fuego y escalada funcionan con 3–6 jugadores (test/multifort.mjs 3/4/6 sin errores).
- La IA usa Avance en línea (línea de ≥3 unidades libres con mano ≥5, o ≥2 como último recurso). Test: test/lineai.mjs.
- Pantalla 393x852 en fase de combate: «Atacar muralla (4d)», «Escalar», «Soltar ariete» funcionan (test/combat_ui.py).
- Pendiente: repaso final regla a regla frente a rules.txt/terrain.txt.

## Repaso de reglas: terreno y variantes
- Montañas: infranqueables como lagos y bloquean línea de visión (se generan aleatorias con Terreno). Abrojos (con «Zanjas, barricadas y abrojos»): movimiento terreno difícil, 1 dado por sección al cruzar/terminar (6 = herida + chequeo de moral, 1 vez por turno), artillería no puede pasar, botón «Retirar abrojos» (consume el turno). Test: test/abro.mjs.
- Atalayas (casilla en preparación, sin fortaleza): 2 torres de madera neutrales simétricas; se escalan como torres y pertenecen al bando de su ocupante. Test: test/atal.mjs. Simplificación: se ocupan escalando (2 turnos) en vez de movimiento limitado.
- Turnos alternos entre bandos (casilla con >2 jugadores): A1, B1, A2, B2… Test: test/multi.mjs 4 alt.
- Turno aliado «fase por fase» implementado (ver más abajo).

## Cierre del repaso final
- Revisados: opcionales (novato, siempre activado, varios generales, sin eventos, visibilidad, flancos, avance en línea, dromedarios, reforzadas), partidas 3–6 jugadores, resumen de reglas importantes, ataque de oportunidad y todas las habilidades de las cartas (todas con efecto en el código).
- Estado: digitalización completa según el reglamento.
- Fuzz 20/20; tests fort/climb2/siege/multi/multifort/line/lineai/bridge/abro/atal sin errores. Artefactos NO publicados (pendiente de que el usuario lo diga).

## Todos contra todos, atalayas con movimiento limitado y avance en línea con dirección común
- Todos contra todos (casilla con ≥3 jugadores): cada jugador es su propio bando (`s.team`), con lado físico del tablero alterno (`s.side`: arriba/abajo, zonas por flancos). Un bando eliminado (liderazgo, bajas con general caído, aniquilación o muerte de todos sus generales) retira sus unidades y se salta su turno (`loseTeam`, `advanceTurn`); gana el último en pie. Los puntos pactados se reparten entre todos los jugadores (como en 4/6 jugadores, según el reglamento). Fortaleza desactivada en este modo. Probado 3 y 4 jugadores con IA (eliminaciones sucesivas y ganador único).
- Atalayas y torres de asedio: entrar y salir con movimiento limitado (botones «Entrar en/Salir de», la unidad puede disparar ese turno, no carga); escalar solo si la atalaya está ocupada por el enemigo. Salir elige la dirección más cercana al enemigo. La IA mete tiradores en atalayas libres. Test: test/atal2.mjs.
- Avance en línea: la primera unidad que mueve fija la dirección común; las demás solo pueden mover dentro de ±20° de esa dirección (giros libres permitidos para alinearse), con distancia máxima la de la más lenta. Test: test/line.mjs.

## Turno aliado fase por fase
- Casilla «Turno aliado fase por fase» (partidas por bandos con aliados): los aliados juegan cada fase uno tras otro (activación, movimiento, disparo, hostigadores, combate) antes de pasar a la siguiente; la huida se resuelve para todos a la vez y el fin de turno es individual (cada uno roba). `s.tp = {mates, i}`; `openTurn`/`advanceTurn`/`nextPhase` en turn.js. Las fases con actividad de cualquier aliado no se saltan. Comprobado en trazas con 4 jugadores (T1: J4 y J2 activación, J4 y J2 movimiento, …) y test/multi.mjs 4 fase.
- Pruebas de pantalla 393x852 hechas: preparación con 4 jugadores (selector de general adicional, casillas nuevas, Todos contra todos sin botones de bando), despliegue FFA, botón «Entrar en atalaya» y «Retirar abrojos» (test/new_ui.py, test/atal_ui.py).
- Pendiente solo de verificación manual: botones de torre de asedio (mover/asaltar) y cruce real de vado/puente en pantalla.

- Atalayas: ahora se colocan siempre (si no hay hueco central se busca en cualquier parte del campo; 60/60 partidas con río y defensas).

## IA con autoaprendizaje (v2)
- Navegador: `learn()` es ahora un (1+1)-ES por nivel: cada partida la IA juega con una variante perturbada de sus pesos; si su resultado (victoria + 0.3·margen) supera su media móvil se acerca a esa variante, si no se aleja un poco; pesos acotados a [D/3, 3D]. Historial por nivel en localStorage `onus_hist` (victorias, últimas 20), mostrado en Ajustes. "Olvidar" lo borra todo.
- Offline: `node test/selflearn.mjs [iter] [partidas] [puntos]` — campeón vs aspirante perturbado (duelos pareados con asientos cambiados), adopta solo si gana ≥60% y fit>0.62; valida al final contra DEFAULT_W (16 semillas) y solo escribe data/ai_weights.json si ≥60%. Campeón intermedio en data/ai_weights.champion.json.
- Ejecución offline 20 iteraciones: campeón vs defecto 15/32 (no supera 60%) -> no se adopta; la IA usa DEFAULT_W + aprendizaje en navegador.
- Lookahead a 1 jugada evaluado y descartado: las cargas y movimientos no cambian el material hasta la fase de combate/disparo, así que simular solo la acción no aporta señal; haría falta simular el turno completo (coste alto, sin garantía). La IA queda con heurística + ruido por nivel + autoaprendizaje en navegador. Digitalización completa según reglamento.
- Ajustes > Confirmación: «Confirmar mis acciones» (off por defecto). act() muestra resumen con Confirmar/Cancelar antes de ejecutar cualquier acción humana (también 2 jugadores local); test/confirm_ui.py.
- Reglamento completo consultable: data/rules.json (texto de los 3 PDFs: reglas 52 pág., terrenos 32, solitario 12) con lector en menú «📖 Guía rápida» y en menú de partida: pestañas por libro, índice, paginación y búsqueda global con resaltado; cacheado offline (sw v3). Guía rápida sigue accesible. test/rules_ui.py.
- FAQ contextual: botón ❓ en el tablero (y ❓ FAQ en el diálogo de confirmar) abre un pop-up con los apartados del reglamento que aplican a la acción/opción seleccionada, fase o carta (texto de la carta + secciones extraídas de data/rules.json, con enlace a la página). Volver reabre la confirmación. test/faq_ui.py.
- Resaltado en vivo del turno del rival (👁 activado): halo en unidades que mueven/disparan/combaten, pulso + etiqueta de la acción (Mueve, Marcha forzada, Carga, Disparo, Es atacada, Huye, Rota, Baja…) ~2,6 s, y durante todo el turno flecha de trayectoria con fantasma/punto de origen, flechas de disparo y ⚔ de combates (render.drawLiveTurn, ui.flashLog). test/live_ui.py.
- Varias IA: el resaltado en vivo usa el color y el nombre de cada jugador (etiqueta «Jugador N: acción»), aviso «Turno de X» al empezar cada IA, y el rastro del turno anterior se conserva por jugador (s.prevMarksBy) para ver las jugadas de todos los rivales/aliados IA. test/live3_ui.py.
- Offline completo: sw.js precachea TODA la app (386 archivos, ~12 MB: código, datos, reglamento, 260 imágenes) a partir de precache.json y sirve caché-primero; Ajustes muestra el estado. IMPORTANTE: tras cualquier cambio de archivos ejecutar «python3 tools/gen_sw.py» (regenera precache.json y la versión de caché). Probado con la red cortada: test/offline_ui.py.
- Móvil horizontal (ancho>alto y alto≤540): clase body.land → mapa a pantalla completa, HUD flotante translúcido, dock oculto, botón «☰ Acciones (n) ▾» con desplegable que lista las acciones disponibles (herramientas de unidad, fin de fase, cartas en mano, FAQ, panel); confirmar/cancelar de vista previa y órdenes siguen visibles abajo. Vertical sin cambios. Se aplica al girar el móvil (resize/orientationchange). test/land_ui.py.

## Partida en línea (WebRTC P2P, sin servidor)
- js/net.js: clase Link (RTCPeerConnection + canal de datos, STUN públicos, sin trickle: oferta/respuesta comprimidas "ONUSRTC:…", mensajes troceados) y hashState().
- Modo lockstep: ambos navegadores ejecutan el mismo motor determinista (RNG en el estado). Cada acción local se envía {a, fe (elefantes en huida), h (hash)}; el receptor la aplica y compara el hash; si difiere pide/envía 'sync' (estado completo del anfitrión). El rival se modela como jugador con ai='remote' (aiStep no actúa; se reutiliza toda la lógica de vsAI: manos ocultas, giro de tablero, resaltado del rival).
- Flujo: menú «🌐 Jugar en línea» → anfitrión genera código → invitado lo pega y devuelve respuesta → anfitrión la pega → conectados → anfitrión configura (2 jugadores) y empieza; el invitado recibe el estado. Reconexión: si cae, «Reconectar» repite el intercambio y el anfitrión re-sincroniza; las partidas en línea se guardan (meta.online) y «Continuar» ofrece reconectar.
- Corregido bug previo: save()/exportar eliminaban players[].ai (JSON replacer) → al continuar/importar la IA desaparecía; ahora solo se quita s.ai y hay fallback para guardados antiguos.
- Tests: test/online_ui.py (dos páginas, conexión real, estado idéntico) y `python3 test/online_ui.py rc` (reconexión). Limitación: redes que bloqueen P2P (algunas 4G/empresa) exigirían un servidor TURN, no incluido.

## Auditorías IA vs IA y autoentrenamiento (2026-11-10)
- test/audit.mjs [partidas] [semilla0]: partidas variadas (2–6 jugadores, FFA, terreno, río, defensas, atalayas, fortaleza, opciones de turno, 2º general) con invariantes (coordenadas, bordes, heridas, trabazones, solapes, cartas), determinismo (misma semilla → mismo hash), ida y vuelta JSON a mitad de partida y lista de partidas sin final. DBG=1 / DBGSEED=n / DBGTRACE=n para depurar.
- Bugs hallados y corregidos: (1) autoDeploy en equipos apilaba unidades en el mismo hueco (slots sin comprobar ocupación) y, con la franja llena, dejaba unidades sin colocar → bucle infinito de la IA en el despliegue (3–6 jugadores); ahora usa solo huecos válidos y cae a la franja del bando / hacia el centro / por detrás. (2) La IA no cruzaba ríos (se quedaba parada frente al río): `passageGoal` la dirige al vado/puente más cercano. (3) Puntos muertos: «impaciencia» (tras >4 turnos sin cargas/combates sube adv/charge/aggr y baja safety/keep).
- Resultado tras correcciones (28 partidas): 0 violaciones de invariantes (salvo INFO solape con unidades en huida), determinismo 6/6, JSON ida y vuelta 6/6, 0,02 % de acciones rechazadas por el motor. Sin final en el tope de turnos: 9/28, casi todas con fortaleza (la IA atacante no logra asaltar: se queda a ~2 UD de la muralla) o multijugador con muchos bandos; pendiente de mejorar la IA de asedio.
- Autoentrenamiento (test/selflearn.mjs 40 it × 12 partidas + validación 32): ningún aspirante superó el 60 % (campeón vs defecto 16/32) → se mantienen los pesos por defecto; los pesos no mueven el resultado, la mejora debe ser estructural (asedio, rutas).

## Asalto a fortalezas por la IA atacante (corrección)
- Causa raíz: los portadores de ariete quedaban a 0,505 UD de la puerta (la colisión no deja acercarse más) y el umbral de contacto era 0,5, así que nunca podían atacar la estructura. Umbral de contacto estructural (melee/escalada/apagar/entrar) = 0,52 UD.
- IA: los portadores de ariete se dirigen a la puerta (o al muro más cercano) y apenas temen el fuego (threat ×0,15); impulso por inactividad por unidad.
- Resultado (fl.mjs, 6 semillas, 70 turnos): ataques a estructura 0 → hasta 10 por partida; puertas rotas; 3 de 6 partidas acaban por moral/general en vez de bloquearse.
- Pendiente conocido: la caballería atacante tarda en aprovechar una puerta rota.

## IA que se adapta al estilo del jugador (modelo del rival)
- `oppObserve` cuenta las acciones del humano (cargas/combates, disparos, movimientos) desde el registro; `oppComposition` mide su proporción de tiradores y montados.
- Perfil persistente `onus_opp` (media móvil) + observación en vivo; `adaptW` modifica los pesos de la IA (medium ×0,6, hard ×1; fuerza crece con las partidas vistas): rival pasivo → presionar; agresivo → aguantar/apoyo/contraatacar; mucho disparo → cerrar distancia/flanquear; mucha caballería → formación y cohesión. `effW()` se usa en `aiStep`; no contamina los pesos aprendidos (`learn` sigue igual).
- Ajustes: la tarjeta de IA muestra "Tu estilo"; "Olvidar lo aprendido" borra también el perfil. Test: test/opp_ui.py.
- Límite: ganar siempre es imposible (dados, cartas, información oculta); se adapta, no garantiza.

## Pulido de interfaz (aspecto comercial)
- Menú: iconos SVG, escudo/emblema con brillo, entrada escalonada de botones, viñeta; pantallas con transición.
- Preparar batalla: reglas opcionales en desplegable con contador e interruptores (switch) en vez de casillas.
- Modales: desenfoque de fondo, animación, hoja inferior en móvil vertical; estados táctiles/focus, respeto a reduce-motion; degradado de scroll en la mano de cartas.

## Iconos de partida, sonido y háptica
- js/sfx.js: efectos sintetizados con WebAudio (clic, carga, disparo, combate, baja, huida, dados, victoria/derrota, error) y vibración; ajustes: sonido, volumen, vibración (Ajustes > Sonido y vibración).
- Botones del tablero con iconos SVG; splash con emblema al arrancar; interruptores en Ajustes.
- 404 de data/ai_weights.json es esperado (fichero opcional).

## Vista 3D seleccionable
- render.js: cámara 3D (proj/unproj, pitch/yaw), suelo = mapa 2D completo proyectado con malla de triángulos (conserva rastros, selección, zonas), fichas verticales que miran a cámara con peana y frente, murallas/torres/atalayas/villas en volumen, árboles y montañas; picking por ficha (standAt) y por suelo.
- ui.js: botón 3D/2D en el tablero, giro ±30° e inclinación, ajuste 'Vista del tablero' (persistente). Sin librerías (no hay red para three.js). Test: test/view3d_ui.py.

## 3D estilo Tabletop (mod de TTS)
- Análisis del mod: sin modelos 3D; unidades = Custom_Tile (fichas planas, grosor 0,1-0,2) sobre Custom_Board (tapete 8192x5006, escala 1,636) con Sky_Sunset y Table_None.
- assets/terrain/mat.jpg: tapete oficial del mod (girado y recortado a 14x18 UD, 1120x1440). Se usa también en 2D.
- 3D por defecto = Tabletop: fichas planas con grosor, sombra, canto del color del jugador, arte proyectado sobre la ficha; cielo de atardecer. Opción 'Fichas verticales' (miniaturas) en Ajustes > Vista del tablero. No publicado.

## 3D completo
- Terreno con volumen: bosque (árboles con copa), colina (ladera con el arte del mod), villa (edificio), montaña, lago/río/vado (brillo y olas), puente (tablero y barandillas), empalizada (estacas), zanja (hundida), abrojos; murallas con almenas y cantos, puerta, torres/atalayas con tejado, torre de asedio con ruedas, arietes (en el suelo y llevados por la unidad).
- Fichas con elevación sobre colinas/puentes y levantadas al seleccionar; botones del tablero reajustados en horizontal.
- Probado: vertical, horizontal, 4 jugadores, fortaleza+río+zanjas, bosques/lagos. Tests: test/view3d_ui.py, test/view3d_full.py. Pendiente: publicar (a petición).

## Escenarios (data/scenarios.json)
- Selector «Escenario» al inicio de «Preparar batalla»: 23 preajustes (libre, 15 batallas históricas, 4 asedios con fortaleza —Betar, Sarmizegetusa, fortaleza recomendada del manual 2000 pts/5×3/4 torres, fortín—, y variantes: atalayas, río, campamento).
- Cada escenario fija facciones y generales, puntos, terreno/río/defensas/atalayas, fortaleza, victoria y jugador inicial (`cfg.first`; en asedios empieza el atacante, regla del manual de fortalezas p.29).
- Nota: los PDFs/mod disponibles no incluyen el cuaderno de escenarios históricos, solo remiten a él; los históricos están basados en la batalla real con las facciones y generales del juego, sin sus reglas especiales propias.
- Test: test/scen.mjs, test/scen_ui.py.

## Modo campaña (data/campaigns.json)
- Botón «Campaña» en el menú: 5 campañas (dacias, púnica, Egeo–Persia, Roma en Oriente, fronteras) que encadenan los escenarios; eliges bando (héroe o contrario). Progreso en localStorage `onus_camp`; la derrota concede +25 % de puntos (regla de novato) en la siguiente batalla; se gana con mayoría de victorias.
- Reconstrucción propia: el «Libro de Campañas» que cita el reglamento no está entre los archivos. Test: test/camp_ui.py.

### Ajuste de campañas al Libro de Campañas oficial
- Según la tienda de Draco Ideas, el «Libro de Campañas» (112 págs., 40 escenarios) tiene 6 campañas: Hispania (2ª Púnica), Guerras Médicas, Guerras Griegas, El ascenso de Macedonia, Guerras Macedónicas y Guerra de los Gladiadores. El libro no está en los archivos; se reprodujeron esas 6 campañas con batallas históricas (34 escenarios en total) y las 3 anteriores quedan como «extra».

## 3D: mejora visual (terreno y entorno)
- Colinas como montículos con terrazas suavizadas, hierba, arbustos y rocas; montañas con base rocosa y picos facetados con nieve dentada; lagos con orilla, profundidad y reflejos; bosques con suelo oscuro y mezcla de pinos y frondosas.
- Mesa de madera con veta bajo el tapete (canto visible), bruma de horizonte y viñeteado.
- En móvil vertical con tablero apaisado, la cámara 3D gira 90° y sube la inclinación para llenar la pantalla (se respeta el giro manual).
- Corrección de estilo 3D: se abandona el relieve «de dibujo animado» generado; el terreno usa el arte ilustrado del mod (bosque, colina, lago, aldea) sobre losetas con grosor y contorno oscuro; árboles y montañas se dibujan con formas planas y contorno del mismo estilo; el mapa plano 3D ya no pinta rellenos azules/verdes bajo las losetas.
- 3D «Tabletop Simulator» realista: suelo de hierba procedural (textura repetible) con niebla de horizonte, mesa de madera rojiza con veta y canto, tapete con canto; colinas y montañas como relieve real (geometría + sombreado y color por pendiente horneados sobre la textura del tapete, luz fija respecto a la pantalla; montañas con roca y nieve); bosques con copas de follaje denso y sombra; lagos y ríos como agua con degradado y reflejos. Fondo estático cacheado por cámara.

## Vista: se elimina el 3D (2026-11-10)
- Quitado el 3D procedural (hierba, mesa, relieve, árboles, agua, fichas verticales, giro de cámara). Queda «2D con perspectiva»: el mapa 2D original (arte del mod) inclinado (pitch 52) con las fichas planas originales; botones Persp./2D y inclinar ±. Código muerto de render.js eliminado.
- Perspectiva calibrada con la foto de TTS: inclinación 45° y convergencia lejos/cerca = 0.78 (distancia de cámara = 2.86 × profundidad del tablero, v.D3). Botón Persp. más compacto.
- Texturas revisadas contra los archivos del mod (38 imágenes): coinciden mat, bosque, colina, lago, río, vado, puente, villa, zanja, barricada, muros y torres. Añadidas las que faltaban: abrojos, ariete (antes un emoji) y torre de asedio (antes usaba la torre normal). No hay imagen original de montaña (se mantiene el relleno).
- Eliminada la vista 2D cenital: la partida arranca siempre en perspectiva (sin botón ni ajuste de vista). Quedan las flechas de inclinación.
- Rotación del mapa: botones ↺/↻ (30°) y giro con dos dedos (A.view.setYaw ajusta la distancia de cámara). Zoom/pan/giro fluidos: redrawCam() recompone solo la proyección con malla reducida (~18 ms frente a ~50 ms) reutilizando el mapa plano y las fichas; el redibujado completo llega 140 ms después del último gesto.
- Cámara por modos: botones «Mover» (arrastrar desplaza el mapa) e «Inclinar» (arrastrar arriba/abajo cambia la inclinación 28–80°), excluyentes y alternables; sin ninguno activo el arrastre no mueve nada (solo toques, zoom y giro con dos dedos). Quitados los botones de inclinación ±. test/cam_ui.py.
- Giro: ya no es con dos dedos; tercer modo excluyente «Girar» (arrastrar a izquierda/derecha, 0.4°/px). Quitados ↺/↻. Con dos dedos solo zoom.
- Inclinar también a los lados: View.roll (balanceo ±30° sobre el eje de profundidad, proj/unproj exactos con sistema lineal 2x2); en modo Inclinar el arrastre horizontal balancea y el vertical cambia el cabeceo; «Centrar» restablece el balanceo.
- Botón único «Orbitar» (Inclinar+Girar): arrastre vertical inclina, horizontal gira; quitado el botón Girar y el balanceo lateral por arrastre. Modos: Mover / Orbitar.

### Auditoría de reglas (pasada 1: cap. I–XII de rules.txt)
- Ver AUDIT.md. Corregidos: movimiento en todas direcciones sin carga (incl. hostigadores), ampliar/acortar (solo maniobrables cargan), acortar trabada con ataque gratuito, recolocación 180° con ataque gratuito, replegarse con decisión del enemigo (mantener/seguir; pending 'follow', modal en UI).
- Pendiente: terrain.txt, solo.txt, cargas sobre marcadores, atravesar unidades. NO publicado (esperando "Publica").
- Auditoría pasada 3: Atletas = +1 UD de movimiento al cargar; +2/+0 C de estructuras pasa a defensa (torre lo pierde si la atacan desde dentro); pifia doble en disparo a estructuras (fuego amigo); críticos vs estructuras; cargas sobre secciones ampliadas (herida por marcador). Sin publicar.
- Auditoría pasada 4: carga sobre marcadores de envolver, repliegue en murallas, vados (sin giros ni formaciones; giros de 45º en terreno difícil), victoria de fortalezas (75% defensor, mazo agotado 2/3 veces, sin defensores). Sin publicar.
- Escenarios oficiales Draco Ideas + reglas de ejército por escenario (ver AUDIT.md). Sin publicar.

## Campañas oficiales (libro de campañas)
- 7 campañas en data/campaigns.json (generadas por tools/gen_camps.py): Púnica, Hispania (escalera), Médicas, Griegas (ramas), Macedonia, Macedónicas, Gladiadores.
- Lógica en js/campaign.js (ejército persistente, 3 montones de bajas, PV, reemplazos, ascensos, generales caídos, rendición, finales); `grants` (fuerzas fijas/levas), `levy` (leva forzosa si el ejército no cubre el escenario).
- Pruebas: `node test/camp.mjs <id> <semilla>` (campaña completa IA vs IA) y `python3 test/camp2_ui.py <id>` (hub UI).
- Pendiente / manual (se muestra en "A mano"): emboscadas y unidades ocultas, dados de terreno/eventos, despliegues especiales, Batallón Sagrado y Toracitas (sin carta), datos de Calcino/Apulia por confirmar, reemplazos de la Púnica (supuestos 150/300).

### Campañas — eventos y despliegues exactos (29-nov)
Cartago Nova (grupos 2d6 por muralla, lago/puerto, descabalgada), Sagunto (caballería hispana en muros), Leuctra (dos despliegues), Trasimeno (Roma primero, margen 2 UD), Baécula (zonas 3 UD / 4 UD de separación), Hidaspes (2 puentes). Ver CAMP_NOTES.md.

- Cartas Batallón Sagrado de Tebas/Toracitas añadidas y habilidades corregidas (ver AUDIT.md). camp.mjs: fallos 0. Sin publicar.

- Exactitud campañas: popup de evento previo, colocación por el jugador, terreno colocado, Platea refugiados, Cartago Nova balista, Pidna elefantes. Regresión OK. Sin publicar.
- Auditoría: dado terreno griego, Esfacteria/Nemea/Cinoscéfalas/Pidna/Baécula corregidos; `minHeavyPts` (tope por disponibilidad); atalaya colocable. Macedónicas/Griegas/Hispania: 0 fallos. Sin publicar.

## IA: colocaciones con autoaprendizaje (js/place.js)
- Terreno (`terr`), despliegue (`autoDeploy` con `plan`), elección de unidad del General y unidades que aparecen (`evplace`) ya no usan heurística fija ni azar: se puntúan con 31 pesos nuevos (PLACE_W) incluidos en DEFAULT_W, por lo que `train.mjs`/`selflearn.mjs` y la adaptación en el navegador los entrenan igual que el resto. Muestreo softmax con ruido determinista que no toca el RNG de la partida (seguro en línea).
- Con los pesos por defecto el despliegue reproduce el anterior (caballería a los bordes, pesada al centro, proyectiles detrás).
- Betis p.29 / Queronea: revisados los mods de TTS (PDF de reglas de ONUS, modo solitario, terrenos y fortalezas y otros juegos): no contienen esos datos; se mantienen los valores anteriores.
