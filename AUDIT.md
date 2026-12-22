# Auditoría regla a regla (reglamento rules.txt / terrain.txt / solo.txt)
Estado: en curso. Clasificación: OK / SIMPL (simplificada) / AUSENTE / BUG (corregir).

## Cap. I–VII.2 (reglas.txt líneas 1–800): preparación, secuencia, movimiento
- OK: generales (liderazgo/mano inicial), -1 moral/-1 liderazgo con general caído, despliegue boca abajo y orden, jugador inicial 1d6+liderazgo, victoria por bajas con chequeo 2d6, activar rotas/huidas, marcha forzada (-2/-2), reducido, ampliar máx. 1 por lado (-1 moral c/u).
- BUG-1: movimiento en todas las direcciones (lateral/atrás) debe impedir cargar también a hostigadores (turn.js, `noCharge: !host`).
- BUG-2: ampliar la formación: los hostigadores no deberían poder cargar tras ampliar (solo maniobrables); turn.js usa `exemptReduced` para ambos.
- AUSENTE-1: acortar formación estando trabada (ataque gratuito del enemigo por sección retirada) — engagedOptions no ofrece `ext-`.

## Cap. VII.2.c–3 (800–1130): carga, unidades trabadas, disparo (parte)
- BUG-3: recolocación de 180° no aplica el ataque de 1 dado por marcador de sección propio retirado (turn.js engagedDo 'reloc').
- BUG-4: replegarse — el enemigo trabado debe ELEGIR mantener posición o seguir (turn.js lo decide solo); además si su movimiento máximo es menor que el repliegue debe poder seguir hasta su máximo sin mantener contacto (hoy rompe el contacto sin moverse).
- Pendiente de verificar en combat.js/moves.js: cargas sobre marcadores de sección de unidades ampliadas/envolventes (eliminar + 1 herida), atravesar unidades amigas/rotas, solapamiento temporal, LdV/obstrucción -1/-1.

## Cap. VII.3–6 (1130–1470): disparo, hostigadores, combate, huida (contrastado con combat.js)
- OK: tiradas de impactar/herir (crítico 6, pifia 1, profesionales), 2/4 dados según corta distancia, LdV 180° y obstrucción -1/-1, lado de impacto (-1 flanco, -2 retaguardia/forzada/huida), chequeo de moral (1 siempre éxito), moral por más heridas/empate, combate prioritario/único/simultáneo, mínimo 1/1, -1 moral por herida y -1/-1 cada 3 heridas, huida (completa, atravesar amigas las rompe, no atraviesa enemigos ni formaciones azules ni elefantes en huida, fuera del campo = eliminada), arrollo de elefantes.

## Cap. VII.7 fin de turno, VIII formaciones, IX habilidades, X modificadores, XI eventos/órdenes, XII opcionales
- OK: robo/descarte/3 cartas sin orden, límite de mano = liderazgo; muro (+1/+1 def), falange (+1/+1A con contacto, lanceros vs montadas, prioritario, anula con otro prioritario), cuadro (sin pen. flancos, +2 vs montadas, -1 vs proyectiles), punta/romboidales (+1/+1A al cargar, se pierde tras 1er combate), bravura (+1/+1A, -1/-1 def), embestir (1er ataque, vs infantería, mov. 0.5), mortal/precisión (sin mover)/profesionales/terror/firmeza/impetuosas/lanceros/sarissas/complementarias, flanco/retaguardia/marcha forzada/huida, aliado en combate, bajas, ampliada -1 moral, héroe, sin oficiales, rota; estampida; opcionales (dromedarios, flancos protegidos, unidades reforzadas…).
- SIMPL: Atletas "+1 F al cargar" se interpreta +1/+1 de ataque (el texto es ambiguo).

## CORREGIDO en esta pasada (tests: fuzz, climb, siege, rules_fix OK)
- BUG-1 movimiento en todas direcciones: nunca puede cargar (tampoco hostigadores).
- BUG-2 ampliar/acortar: solo Maniobrables cargan después; hostigadores no.
- AUSENTE-1 acortar formación trabada: ahora se ofrece `ext-`; ataque gratuito de 1 dado por sección en contacto retirada (sin eventos, sin moral).
- BUG-3 recolocación 180°: ataque gratuito de 1 dado por marcador de sección propio en contacto.
- BUG-4 replegarse: el enemigo en contacto elige (decisión pendiente `follow`): mantener posición (se retiran marcadores, sin contacto) o seguir; si su movimiento máximo es menor, avanza su máximo y pierde contacto. IA: siempre sigue. UI: modal. Opción solo ofrecida si hay espacio.
## PENDIENTE de auditar: terrain.txt, solo.txt, fort.js/terrain.js/moves.js vs reglas (cargas sobre marcadores, atravesar unidades, solapamiento).

## terrain.txt / solo.txt (revisión por muestreo, sin lectura línea a línea)
- OK (código + tests existentes): bosque x2 y +1/+1 C, colinas (limitado, prioritario, +1/+1A, +1 alcance), montañas/lagos infranqueables, ríos solo por vado/puente, vados (sin formación, pierde embestir, ventaja de orilla), terreno difícil/limitado, zanjas/barricadas, abrojos, villas, fortalezas, torres, asedio, fuego, escalada (test fort/climb/siege/abro OK).
- SIMPL/AUSENTE conocidos: daño a puentes no implementado; combate en puentes/vados parcial; fortalezas con >2 jugadores parcial; atalayas simplificadas.
- Solitario: la IA propia (autoaprendizaje) sustituye al sistema de mazos de solo.txt; existe `soloArmy` para formar el ejército IA.
- No auditado línea a línea: cap. V (asaltos/daños) y VI (escenarios con fortalezas) de terrain.txt.

## terrain.txt cap. V (asaltos/daños), contrastado con fort.js por muestreo
- OK: ariete (4 dados, +1/+1A máx. 5/5, -1 movimiento, no montadas/artillería, se suelta/recoge), caballería no asalta salvo elefantes contra madera, defensores de fortaleza +1 defensa, daño colateral (1 dado por daño vs 2ª defensa), muro/torre con alturas y escalada, artillería en torres.
- SIMPL: pifia doble en disparo contra estructura (fuego amistoso a <2 UD) "no modelada"; atalayas simplificadas.
- Pendiente de revisar con más detalle: críticos en tiradas contra estructura, replegue en murallas, torre atacada desde dentro (pierde +2 C), capítulo VI (escenarios).
- CORREGIDO: críticos contra estructuras (6 = doble impacto / 2 de daño).

## Pasada 3 (orden del usuario: "Implementa todo lo de AUDIT.md como dicen las reglas")
- CORREGIDO Atletas: "+1 F" es movimiento (F = capacidad de movimiento): +1 UD al cargar (moves.chargeOptions), ya no +1/+1 de ataque.
- CORREGIDO +2/+0 C de muralla/torre/atalaya/torre de asedio: es DEFENSA (esquiva +2, armadura +0) del ocupante, no ataque (antes se aplicaba +2 de ataque por error). La torre lo pierde si la atacan desde el interior de la fortaleza (atacante en el lado del defensor, sin escalar ni ariete).
- CORREGIDO pifia doble al disparar contra estructuras: repite el 1 (artillería profesional); segundo 1 = gran error: tirada para herir contra una unidad amiga a <2 UD (se elige la de mayor coste, como elegiría el rival); sin amigas cerca = fallo.
- CORREGIDO cargas sobre marcadores de sección de unidad ampliada por su lateral: marcadores eliminados y 1 herida automática por marcador.
- SIMPL restante: carga sobre marcadores de ENVOLVER de otra unidad (solo ampliación implementada); la pifia elige víctima el motor, no el rival humano; repliegue en murallas (asaltante mantiene/sigue) usa el repliegue general; atalayas; cap. VI de terrain.txt (escenarios) no auditado; combate en vados/puentes parcial.

## Pasada 4 (orden: implementar SIMPL/pendientes)
- HECHO carga sobre marcadores de ENVOLVER: `hitWrapMarkers` (turn.js): al cargar por lateral/retaguardia, los marcadores de envolver de la unidad cargada (reconstruidos con `wrapRects`) que solapa la huella del cargador se eliminan, 1 herida automática por marcador.
- HECHO repliegue en murallas: la unidad en muralla/torre puede replegarse (sale de la estructura, sin solape con amigas); el asaltante solo puede seguir si ya está a su altura (no si sigue escalando).
- HECHO vados: no se puede girar dentro/hacia un vado; no se adopta formación en un vado; terreno difícil (bosque, villa, abrojos) limita los giros a 45º y el giro sigue costando 1 UD (no se duplica). Ventaja de orilla (+1A, prioritario) y pérdida de Embestir ya estaban.
- HECHO cap. VI fortalezas: el defensor de una fortaleza chequea liderazgo a partir del 75% de bajas (atacante 50%); el atacante gana si no quedan defensores sin huir; el defensor gana si se agota el mazo de acción 2 veces (3 si >1500 pts). Atacante empieza (ya estaba).
- Puentes: máx. 2 secciones de ancho y movimiento limitado ya estaban; el daño a puentes (`bridgeHit`) existe.
- SIMPL restante: despliegue oculto del defensor (cartas bocabajo) y compra de puntos de fortaleza en la UI son de decisión de diseño previa; colateral por puentes parcial.

## Escenarios oficiales (Draco Ideas, página «Escenarios»)
Implementados con sus ejércitos, límites y primer turno: Bagradas, Ercte, Tesino, Trebia, Trasimeno, Cannas, Dertosa, Baécula, Zama (cat. «Oficiales», marcados 🏅). Reglas de ejército data-driven (`ra`/`rb`: caballería máx., sin mercenarios, solo ciertos tipos, elefantes mín/máx, proyectiles máx.; `mul` +% puntos; `lims` puntos fijos) validadas al empezar y respetadas por «Auto». Campañas: «Primera Guerra Púnica» (Bagradas, Ercte) y «Aníbal desde los Alpes a Zama» (Tesino, Trebia, Trasimeno, Cannas, Dertosa, Baécula, Ilipa*, Zama). *Ilipa no es oficial.
No automatizado (se muestra en el texto «Reglas» del escenario): reservas ocultas (Trebia, Ercte), despliegue en columna y victoria por cruce (Trasimeno), objetivos de Ercte, 3-4 jugadores de Cannas/Baécula/Zama, mínimo 2/3 de infantería romana pesada en Zama, mazo con solo 1 unidad de elefantes (se exige 1). Puntos base no indicados por la fuente: valores por defecto razonables. Fracciones de caballería contadas por nº de unidades.

## Auditoría de campañas (29-nov-2026)
- Motor: `events` (reserve/groups/spawn/late), `zoneSet` (zonas múltiples con orientación hacia el centro), `zoneTrim`, `lakes`, `dism`/`dismWall` (caballería descabalgada: mov. 3, esquiva 4), `river:2` (2 puentes + vado).
- Verificado: `camp.mjs` (hispania, punica, medicas, griegas, macedonia, macedonicas) sin errores ni violaciones de REGLAS; tests fort, siege, fire, ele, abro, line, rules_fix, scen_rules, smoke OK; recarga a mitad de batalla (JSON) determinista; UI hub/prep sin errores.
- Pendiente de datos del usuario: Betis (p. 29), cartas Batallón Sagrado y Toracitas. Pendiente de decisión: Elefante romano de Pidna.


## Habilidades y cartas añadidas (sin publicar)
- Habilidades de las 130 cartas corregidas: iconos de la carta (reconocidos por visión) ∪ etiquetas de ONUS Commander; solo iconos para Caballería Númida, Equites y Kardakes. 42 cartas cambiaron. 'cuadro' añadido al vocabulario.
- Añadidas Batallón Sagrado de Tebas (240) y Toracitas (160) con datos de ONUS Commander (el mod de Steam no las incluye); imágenes generadas con tools/gen_cards.py. Mantinea 362 exige 2 Batallón Sagrado.
- Pendiente: contrastar con el libro p.29 (Betis) y la regla de elefantes en Pidna.

## Exactitud: mecánicas añadidas
- Eventos de escenario en dos tiempos y colocación por el jugador; terreno colocado por el jugador; refugiados de Platea; maxUnits/unitZone en Cartago Nova; elefantes romanos en Pidna. Tests: camp (todas), fuzz 20/20, climb, atal, multifort, scen_rules, rules_fix, smoke sin fallos.
- Élite (2.º evento) y daño a puentes ya estaban implementados.

## Auditoría frase a frase (1-dic-2026): resultado y correcciones
Informe completo en audit/SUMMARY.md y audit/rules_audit.csv (727 normas: 487 OK, 142 parciales, 70 ausentes, 8 BUG → exactitud estricta 68,9 %, 78,9 % contando parciales a medias; reglas base 82,4 %, terreno 40,5 %, campaña 57,1 %).
Corregido tras la auditoría:
- BUG: −2 moral al atacar a unidades en marcha forzada/huida (cuerpo a cuerpo y disparo); combate único con un solo chequeo; herida de Emboscada cuenta para la moral; huida: la unidad que empieza a huir ese turno no mueve en la misma fase; trabada y bloqueada que se recupera sigue trabada; Embestir: movimiento adicional sin poder cargar.
- AUSENTE: altura en disparos (+1 UD de alcance corto, +1B a corta distancia); Montaraces/Montañeses/Anfibios; −1/−1 al disparar a oculta; rendición voluntaria; regalar cartas entre aliados; recuperación con elección de orientación y de matar elefantes; unidad rota puede adoptar formación; atravesar amigas rotas; activaciones gratis de generales (Mardonio, Susagus) y de «General siempre activado».
- PARCIAL: bajas incluyen el coste del General; Defensa firme solo del defensor; Romboidales se pierden tras el primer combate; oculta se revela solo con impacto; cuadro sin pen. de moral por flanco; Bravura sin bonus de disparo; retirada organizada por lado físico; Impetuosas no cargan estructuras; Falange+Lanceros acumulan contra montadas.
Siguen pendientes: complementarias apiladas, villa como estructura, ocultas en fortaleza, puerta abrible, piedras, fuego incendiario y propagación, solape en fortalezas/temporal, despliegues exactos de los diagramas de campaña, varias decisiones de popup (cambia el viento, repetir tirada, carga con Impetuosas con varios objetivos).

## Lote "Hazlo todo" (1-dic-2026)
Implementado: unidades complementarias (apilado en despliegue — humano con ventana, IA con peso aprendible `dStack/dSplit` —, activación conjunta, +1 UD, daño compartido, separación total e irreversible, la huida separa); defensores ocultos en fortaleza (−1/−1 al ser disparados, se revelan con un impacto, al subir a muralla/torre o al mover >1 UD); puerta abrible por los defensores (movimiento limitado, se cierra, bloqueada si hay enemigo en contacto); piedras 1(0) de defensores sin proyectiles contra quien asciende (+1/+1 por altura); disparo incendiario de tiradores contra madera (−1 dado, marcadores de fuego); la villa pierde su bono si el atacante en villa ataca a un enemigo también en villa; sustitución de unidades no usables en campaña (jugador: ventana; IA: automática).
Nuevo mecanismo de decisiones del jugador a mitad de resolución (`engine.run`/`K.ask`): repite la acción de forma determinista con las respuestas; ventanas «Repetir tirada» (tras ver el resultado, una sola vez), «Cambia el viento» (el defensor elige unidad), «Impetuosas» (varios objetivos, elige el propietario) y «Activar unidad rota» (chequeo opcional). La IA decide con pesos aprendibles (`rrThr, windSt/windCh, impDice/impNear, rallyYes/rallyNo, fireShoot/fireNo`).
Pendiente (no implementado): villa como estructura dañable/incendiable, solapamiento de unidades dentro de fortalezas, altura en LdV (T-0004..0006), diagramas exactos de despliegue de campaña (C-0025), elegir comandante en empate, Esperad como ventana.

## Actualización (2026-12-01)
Implementado y probado (sin publicar): Esperad como ventana de decisión; comandante en empate (popup); altura en línea de visión; villa como estructura (daño, fuego, colateral, destrucción mata ocupante, una unidad por mitad, LdV); solape de unidades amigas dentro de fortalezas (popup "cuál queda encima", la de abajo no es objetivo, se libera al caer/huir la de arriba; pesos IA topStrong/topMover); solape temporal (R-0080) solo humano en UI, sin prueba automática.
Pendiente: posiciones exactas de los diagramas de despliegue de campaña (C-0025): se mantienen las zonas aproximadas por escenario (los diagramas son imágenes sin texto); datos sin resolver: Betis p.29, Queronea.

2026-12-01 (2): escenarios sueltos Trebia (2 unidades ocultas desde el turno 2) y Trasimeno (columna de marcha romana) automatizados vía `eng` en scenarios.json. Betis: el texto de despliegue (p.29) falta en el escaneo del libro; solo hay diagrama (campamentos de Publio/Cneo vs Magón/Asdrúbal). Ercte (propuesta de foro) sigue con refuerzos 3d6×10 pts sin automatizar.

2026-12-01 (3) Auditoría frase a frase de Púnica/Hispania (agente + comprobación): corregido Cissa (empieza Cartago; fin al acabarse un mazo → gana Cartago), Hispania (sin mercenarios de infantería gala), Trebia (las 2 unidades ocultas entran a la vez), Guadalquivir C.V. Roma +150, chequeo de liderazgo "con 50 %" (>=). Pendiente por falta de fuente o ambigüedad: Trasimeno (victoria romana por escape >50 % y geometría del margen), Baécula (huida de Cartago por cualquier lado sin penalización), Betis (p.29 y p.38 ausentes del escaneo), Cannas (segundo jugador Sine nomine), Zama (décima parte de caballería), Ilipa/Guadalquivir (tabla del libro con cifras que contradicen el texto), Trebia (elección de las 2 unidades reservadas por popup).

2026-12-02: IA — decisiones opcionales por muestreo con pesos aprendibles (nuevos: pos, hold, bait, sac, obj, defObj, wrapYes/No, relocYes/No, retireYes/No, bravYes/No; rally, esperad, repetir tirada, viento, impetuosas, apilado, fuego, villa): movimiento, carga y disparo se eligen por softmax, no por argmax. Cámara que sigue a la IA (×1/×½), repetición del último turno rival (🎬), deshacer en el turno propio (↩ con aviso 🎲; el azar no se conserva), visor de PDFs (reglas, solitario, terrenos, campaña) con desplegable y buscador. Pendiente: reentrenar pesos nuevos (selflearn), hojas de ayuda/playbook (no hay PDFs de ese tipo en el material).

## UI móvil/tablet/PC (sin publicar)
- Layout vertical móvil: fila de botones inferior, menú ⋯, panel acoplado, cartas más anchas, objetivos táctiles 44px, texto grande opcional, cinta de acciones de la IA.
- Rendirse movido al menú Partida. Páginas de PDF (docs/*.jpg) fuera de la precaché (caché perezosa).
- Regresión: smoke, decide, UI new2/new3/ux2 sin errores.

## Auditoría por autojuego (2026-12-06)
- 60 partidas IA vs IA (2-6 jugadores, fortaleza/terreno/río/opciones variadas, `test/audit.mjs 60 2000`): 27.861 acciones, determinismo 12/12, ida y vuelta JSON 12/12; fuzz 40/40 sin fallos.
- Corregido: escalador de fortaleza se trababa con una unidad aliada que ya ocupaba la estructura (ahora cancela la escalada con aviso). Corregido: la IA jugaba «Paso ligero» sin una activación ordenada previa (3 acciones ilegales → 0).
- Falsos positivos de la auditoría (pares Complementarias apiladas y unidades cubiertas en fortaleza) ahora exentos.
- 18/60 partidas alcanzan el tope del arnés (40+8·jugadores turnos) sin final: la IA no siempre cierra la batalla; no es incumplimiento de reglas.
- Autoaprendizaje corto (12 it × 6 partidas): ningún campeón supera el 60 % de validación (16/32) → se mantienen los pesos por defecto.

## IA: impaciencia en puntos muertos (2026-12-06)
- Autoaprendizaje largo (40 it × 12 partidas): validación 14/32 → no se adoptan pesos; se mantienen los de defecto.
- Cambio estructural en js/ai.js: la impaciencia arranca a los 2 turnos sin combate (antes 4), rebaja más la seguridad/mantenimiento, baja el umbral de carga y activa también unidades de baja prioridad cuando nadie combate.
- Comparación 20 partidas hard vs hard (semillas 3000+): turnos medios 38,5 → 31,4; sin final 4 → 5 (ruido); 0 ilegales, 0 violaciones.

## Segundo oráculo independiente (2026-12-21)
Informe completo en tools/RULESAUDIT.md. `audit/oracle.mjs` recalcula desde el TEXTO del libro (data/*.json + p.52 «Resumen de Modificadores») y no importa el motor; `audit/run_oracle.mjs` (PLAIN/RAND/NOEV/SKIPORD/WORLD), `audit/oracle_probe.mjs` (17 sondas) y `audit/mutate.py` (14 mutantes).
- Fallos reales del motor corregidos (6): mano inicial 1 carta corta; «otros enemigos atacando» −1 contado por atacante y mezclado con forzada/huida; Movilización con General herido daba 3 (es Liderazgo−1); evento aleatorio con dos iconos duplicaba el efecto; fuego de apoyo desde unidades en huida/marcha forzada; dados de melé mostrados sin la bonificación.
- Resultado: 0 violaciones en ~100 partidas (PLAIN/RAND/SKIPORD y 14 mundos variados WORLD=1), SLOW 0; sondas 17/17; regresión completa y test/audit.mjs sin fallos.

## Oráculo ampliado (2026-12-22)
Detalle en tools/RULESAUDIT.md. Nuevos: modelo de formaciones/habilidades/terreno/fortaleza/General, 72 sondas dirigidas, oráculo de escenarios de campaña, modo WORLD. 7 fallos reales más corregidos (el 7.º, vínculo copiado al guardar/continuar en combate pendiente): unidades «a caballo» no montadas, villa (réplica), vado (+1/+1), zanja (prioridad y ataque directo), montaña (sin disparo), «otros enemigos» en todos contra todos.

## Ampliación del oráculo (2026-12-22, 2ª)
Cubre ahora fortalezas (daño a estructuras, fuego, escalada, colateral), puentes, coste de movimiento por terreno difícil, abrojos, visibilidad limitada, niebla de guerra, flancos protegidos, dromedarios y eventos compuestos; escenarios con re-OCR. Siete fallos reales del motor corregidos (puentes, fuego de la infantería, puerta de piedra, escalada, terreno difícil/cargas, elefantes y camellos, secciones de abrojos). Detalle en `tools/RULESAUDIT.md`.

## Oráculo 3 (2026-12-22)
Tercer oráculo independiente (invariantes, monotonía, repetición determinista y simetrías giro 180°/espejo, opciones completas). Detalle, IDs y límites en tools/RULESAUDIT.md y en `FUERA3` de audit/oracle3.mjs. Cinco fallos reales del motor corregidos (giros de 180° dependientes del redondeo, muestreo del terreno difícil, bordes de terreno, conteo de giros, tolerancia de solape).

## Oráculo 4 (2026-12-22)
Robustez por perturbación (acciones ilegales, atomicidad, solidez de opciones, orden interno, guardar/cargar). Dos fallos de dependencia del orden del array corregidos. Detalle y límites en tools/RULESAUDIT.md y `FUERA4` de audit/oracle4.mjs.
