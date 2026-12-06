# Auditoría de cobertura ONUS! (reglas vs motor)

## Método
Lectura secuencial de rules.txt (2301 líneas), terrain.txt (887), solo.txt (584) y el libro de campañas (/tmp/cbook, CAMP_NOTES.md, data/campaigns.json y scenarios.json) en bloques de ~150 líneas. Una fila por regla verificable en `rules_audit.csv` (id;ref;regla;estado;evidencia). OK solo si se localizó el código concreto (archivo:función) o un test. BUG si el código contradice la regla. Se contrastó con probes de solo lectura (`audit/probe1.mjs`). AUDIT.md no se usó como prueba (al menos una afirmación suya, la ventaja de altura en disparos, es falsa). No se modificó js/. Las filas R-0393..R-0460 cubren cada carta de orden y evento.

Fórmulas: exactitud = OK / (total - N/A - DISEÑO). Optimista = (OK + 0,5·PARCIAL) / mismo denominador. BUG cuenta en el denominador y no suma.

Aviso de límites: las filas PARCIAL de terrain.txt marcadas «sin verificar» se auditaron por lectura, no con test; el estado de esas filas puede mejorar o empeorar con una prueba dinámica.

## Totales

| Documento | Filas | OK | PARCIAL | AUSENTE | BUG | MANUAL | DISEÑO | N/A | Exactitud | Optimista |
|---|---|---|---|---|---|---|---|---|---|---|
| rules.txt | 460 | 379 | 51 | 22 | 8 | 0 | 0 | 0 | 82.4% | 87.9% |
| terrain.txt | 197 | 79 | 72 | 44 | 0 | 0 | 0 | 2 | 40.5% | 59.0% |
| solo.txt | 26 | 5 | 5 | 0 | 0 | 0 | 16 | 0 | 50.0% | 75.0% |
| campaña | 44 | 24 | 14 | 4 | 0 | 0 | 0 | 2 | 57.1% | 73.8% |
| TOTAL | 727 | 487 | 142 | 70 | 8 | 0 | 16 | 4 | 68.9% | 78.9% |

Nota: solo.txt se clasifica DISEÑO salvo la formación del ejército IA (core.soloArmy). El CSV de rules.txt contiene filas heredadas con la columna regla ya normalizada (los ';' internos pasaron a ',').


## BUG (8)

### Reglas base y cartas
- R-0099 (l.665): Atacada en marcha forzada: -2 a la moral (como por retaguardia)  _[core.moralValue: 'if (u.forced) {}' no resta nada y combat.resolveMelee/finishShot pasan sidePen sin considera]_
- R-0196 (l.1184): Ataque a distancia por retaguardia, marcha forzada o huida: -2/-2 y -2 moral  _[combat.finishShot: moral usa solo lado (tgeo.side), si target.forced no se resta el -2 de moral (en huida no h]_
- R-0216 (l.1292): En combate único la unidad atacada solo hace un chequeo de moral  _[combat.resolveMelee hace applyMoral tras el ataque único (línea r1.w) y luego de nuevo en el bloque 'chk' (got]_
- R-0238 (l.1422): Fase de huida: para cada unidad en huida (activada o no) que no haya iniciado su huida en este turno: chequeo y movimiento  _[turn.runFlightPhase: fledTurn solo se fija tras la primera fase de huida, así que la unidad que empezó a huir ]_
- R-0242 (l.1437): En huida, trabadas y bloqueadas también chequean, si superan no se mueven ni giran pero retiran marcadores  _[turn.runFlightPhase: tras recuperar una unidad bloqueada ejecuta dropLink de todos sus enlaces (se destraba) e]_
- R-0292 (l.1640): Si el defensor huye o muere tras embestir el atacante puede mover la mitad de su capacidad pero no volver a cargar  _[turn.pursue usa moves.chargeOptions (crea un nuevo enlace 'persigue y carga'): permite cargar de nuevo contra ]_
- R-0320 (l.1766): Marcha forzada o huida: todos los lados son retaguardia (-2/-2 y -2 moral), se ignora por dónde recibe el ataque  _[core.defStats aplica -2/-2 pero la moral no resta -2 por forced (ver R-0099), en huida no chequea]_
- R-0337 (l.1846): La herida de Emboscada se considera hecha en el combate y computa para el chequeo de moral  _[combat.resolveMelee: woundsBefore se toma después de aplicar la herida de emboscada, por lo que no entra en go]_

## AUSENTE (70)

### Reglas base y cartas
- R-0042 (l.457): Rendición voluntaria de un bando  _[no hay acción de rendirse en engine.apply ni botón en ui (solo rendición automática de campaña cfg.auto)]_
- R-0050 (l.484): Se pueden desplegar con secciones ampliadas  _[deployUnit solo acepta form, ext no se fija en despliegue]_
- R-0075 (l.593): Si la que atraviesa está rota (moviendo en fase de movimiento) la atravesada se rompe  _[turn.doOption no marca rotas a unidades atravesadas (solo fleeMove)]_
- R-0077 (l.601): Una unidad que atraviesa una Unidad Rota pasa también a Rota  _[no hay código: sweepOK/doOption no cambian el estado del que atraviesa]_
- R-0080 (l.613): Solapamiento temporal permitido si ambas activadas y la segunda mueve fuera antes de acabar la fase  _[poseFree rechaza cualquier pose solapada con unidad actual aunque sea temporal]_
- R-0087 (l.613): El jugador puede cambiar la orientación de la unidad recuperada  _[recoverFlee/activateUnit no ofrecen reorientar (solo la orden Reorganización)]_
- R-0240 (l.1432): Recuperación: chequeo de moral, si supera se queda con la orientación que desee su propietario  _[combat.recoverFlee no permite elegir orientación (u.a se mantiene)]_
- R-0252 (l.1475): Elefantes en huida: si la tirada de recuperación iguala exactamente la moral el jugador puede optar por que los conductores los maten (unidad destruida)  _[combat.recoverFlee solo contiene comentario vacío para ese caso]_
- R-0257 (l.1504): Jugadores del mismo bando pueden regalarse cartas de Acción  _[sin acción de intercambio de cartas en engine/turn/ui]_
- R-0285 (l.1614): Montaraces: sin penalizaciones de movimiento, posicionamiento o combate en bosque  _[sin código: "montaraces" solo en lista ABIL y tooltip ui.js. terrain.js moveFactor/inForest no lo consulta]_
- R-0286 (l.1617): Montañeses: sin penalizaciones en terrenos inclinados o montañosos  _[sin código: "montañeses" solo en ABIL y tooltip. moves/terrain no lo consultan]_
- R-0287 (l.1621): Anfibios: ríos como vados sin penalización al entrar, transitar y salir  _[sin código: "anfibios" solo en ABIL y tooltip. terrain.riverBlocked no lo considera]_
- R-0312 (l.1727): Complementarias: pueden empezar apiladas en el despliegue (auxiliar debajo, principal encima)  _[ninguna función establece u.stackWith/u.stack (solo se lee en moves.poseFree y core.movePoints), 4 cartas afec]_
- R-0313 (l.1730): Complementarias: activar la principal activa ambas y pueden separarse moviéndolas  _[sin lógica de pareja principal/auxiliar]_
- R-0314 (l.1733): Complementarias apiladas: +1 UD al movimiento de la principal  _[core.movePoints lee u.stack pero nunca se asigna]_
- R-0315 (l.1735): Complementarias: en c/c se usan los valores de la principal, daños los reciben ambas mientras estén juntas  _[sin implementación]_
- R-0316 (l.1739): Complementarias: la auxiliar puede disparar y usar Lanzad jabalinas desde debajo  _[sin implementación]_
- R-0317 (l.1742): Complementarias: al separarse no pueden volver a unirse, conservan sus heridas  _[sin implementación]_
- R-0350 (l.1886): Si el general ya activa su unidad siempre, la regla permite activar otra unidad adicional cada turno  _[turn.beginTurn no concede activación extra]_
- R-0357 (l.1898): Varias facciones: un general por facción en unidad de su facción, su liderazgo solo favorece a su facción y su muerte penaliza a su facción  _[core.inRadius/genDown actúan por jugador, no por facción]_
- R-0358 (l.1901): Asignar cada general a las tropas de una zona del despliegue  _[sin asignación general-zona]_
- R-0367 (l.1938): Disparo contra unidad oculta: -1/-1 al ataque a distancia  _[combat.resolveShoot no considera d.hidden]_

### Terreno y fortalezas
- T-0001 (l.80): Altura en disparos: unidad a mayor altura +1B impactar y herir y +1 UD alcance a corta  _[combat.js resolveShoot/canShoot no usan altura. core.attackStats solo onHill en melee (l.269). AUDIT.md lo da ]_
- T-0002 (l.86): Ejemplo onagro en torre: alcance máx 8 UD, corta 5 UD vs menor altura  _[sin bonus de alcance por altura (combat.js:372 shortR = rng/2)]_
- T-0005 (l.102): Disparo parabólico desde mayor altura: obstáculo más cerca del atacante = sin penalización  _[sin modelo de altura en LdV (combat.js geo)]_
- T-0012 (l.111): Movimiento limitado: Hostigadores -1F  _[sin penalización especial hostigadores en moveFactor/mvBudget]_
- T-0018 (l.134): Solapamiento de unidades amigas dentro de fortaleza sin romperlas  _[moves.poseFree rechaza cualquier solape. Sin solape temporal ni capas]_
- T-0030 (l.181): Colina: disparo a objetivo inferior +1 alcance y +1B corta  _[ver T-0001. sin implementar]_
- T-0036 (l.213): Vado: enemigo no encarado, el atacante se encara igualmente sin ventaja  _[sin lógica de encarar defensor al salir del vado]_
- T-0041 (l.209): Fichas de envolver al acabar en medio del puente  _[sin marcador. Pose bloqueada por ancho]_
- T-0042 (l.213): Al salir del puente se encara con todas sus secciones aunque solape al río  _[sin solape permitido (poseFree)]_
- T-0045 (l.246): Espacio estrecho con defensor parcial: carga atravesando con M.L.  _[chargeOptions rechaza solape con estructura]_
- T-0046 (l.247): Atacante en estrecho con 2 defensores: encarar a uno obligatoriamente  _[sin regla]_
- T-0050 (l.260): Villa: 1 altura LdV, incendiable, Dureza7/Resistencia7 por mitad  _[terrain.js villa solo terreno. Sin dur/res, sin daño ni fuego (fort.allPieces solo fort+bridge)]_
- T-0052 (l.271): Villa: ocupar al contactar, sin flancos ni retaguardia  _[sin ocupar/colocar dentro de la marca. inVilla solo bonus]_
- T-0053 (l.275): Villa: dos unidades no ocupan el mismo espacio, se puede pasar sobre propia sin romperla  _[sin solape]_
- T-0055 (l.286): Dos enemigos en la villa: solo hay combate si el activo lo desea y sin bono  _[sin regla]_
- T-0056 (l.284): Fortaleza: unidades defensoras ocultas boca abajo hasta recibir disparo o mover a muralla/torre  _[fort.js sin ocultas (hidden solo del opts.fog)]_
- T-0057 (l.288): Ocultas: disparo parabólico -1B/-1B  _[combat.resolveShoot revela sin -1/-1]_
- T-0058 (l.291): Ocultas siguen mientras muevan max 1 UD  _[sin regla]_
- T-0059 (l.294): Solapamiento: solo ataca/defiende la unidad encima, el jugador elige cuál  _[sin solape]_
- T-0060 (l.304): Defensores solapados: daño colateral a todas las unidades en contacto  _[collateral() solo ocupante]_
- T-0061 (l.311): Solapada solo dispara si tiene sección libre  _[sin solape]_
- T-0062 (l.314): Unidad de encima destruida o huye: combate inmediato con la de debajo  _[sin solape]_
- T-0069 (l.312): Salir de estructura y atacar con fichas de envolver  _[sin fichas de envolver estructura]_
- T-0076 (l.359): Llegar a muralla por interior = arriba y abajo  _[sin regla]_
- T-0077 (l.361): Solape en muralla: defiende solo la de encima  _[sin solape]_
- T-0079 (l.377): Defensores descienden descolgándose por el exterior (movimiento completo)  _[fort.exitOptions solo interior/torre. Sin descolgarse]_
- T-0082 (l.404): Muro con puerta destruida: Triarii entra parcialmente, anula bono y flanco  _[sin entrada parcial ni flanco por brecha]_
- T-0084 (l.402): Si hay otro defensor en el lateral, nuevo combate (ataque lateral)  _[sin combate adicional lateral]_
- T-0085 (l.416): Ataque lateral: mover por la muralla lateralmente M.L. y cargar lateral  _[sin carga lateral en muralla]_
- T-0086 (l.422): Muro en esquina: ocupa una sección, defiende ambos lados sin flanco  _[genBox no genera muros esquina separados, torres en esquina. Sin regla de no-flanco]_
- T-0092 (l.450): Torre: altura superior +1B y +1UD alcance a corta  _[sin altura en disparos]_
- T-0100 (l.450): Defensores atraviesan puerta con M.L. y se cierra tras ellos  _[sin puerta abrible. Pieza viva/destruida]_
- T-0101 (l.489): Hostigador abre puerta, dispara y vuelve  _[ídem]_
- T-0123 (l.550): Envuelto a la vez: se anula ventaja del obstáculo  _[sin comprobar por sección. nearDefense aplica a toda la unidad]_
- T-0124 (l.558): Zanja: encararse sin cruzar (sin combate), el defensor puede cruzar sin modificadores  _[sin opción encarar sin combate]_
- T-0126 (l.584): Barricada: sirve a ambos según el jugador activo. Atacar optativo  _[nearDefense es del defensor, sin dependencia del turno activo ni optativo]_
- T-0137 (l.642): Defensor sin proyectiles lanza piedras 1(0)B contra los que ascienden  _[sin ataque 1(0) en fort.js]_
- T-0138 (l.646): Piedras con +1/+1B por mayor altura salvo mismo nivel  _[ídem]_
- T-0144 (l.644): Artillería no encarada a muralla  _[sin regla]_
- T-0162 (l.692): Ariete: resuelve como melee con evento aleatorio y del atacante  _[attackStruct sin eventos]_
- T-0169 (l.731): Disparo incendiario: 1 dado menos, marcador fuego no daño  _[sin modo fire en shoot]_
- T-0176 (l.743): Apagar en contacto cuerpo a cuerpo: recibe ataque y no devuelve  _[douse sin lógica de combate]_
- T-0181 (l.760): Fuego se propaga al derrumbarse a estructuras en contacto, a partes iguales  _[applyFire pone q.fire=0 sin repartir]_
- T-0185 (l.758): Defensor despliega unidades boca abajo en interior  _[sin ocultas]_

### Campaña y escenarios
- C-0004 (l.5): Sustituir unidades no usables por otras de igual o menor coste  _[sin opción en newCampaign]_
- C-0006 (l.8): Unidad obligatoria no disponible reduce el ejército y cambia victoria contraria  _[battleAt lims fijos]_
- C-0025 (l.CN): Posiciones exactas de despliegue de los diagramas del libro  _[CAMP_NOTES: no se modelan]_
- C-0034 (l.CN): Vesubio: Roma defensa 4/4 en todas, campamento espiral, unidad boca abajo  _[sin regla especial de defensa fija]_

## PARCIAL (142)

### Reglas base y cartas
- R-0001 (l.270): Movimiento en UD (1 UD=5 cm), se puede mover cualquier distancia intermedia hasta el máximo  _[moves.js moveOptions discretiza en pasos de 0,5 UD (step=0.5) y giros 30/45/60/90/135/180]_
- R-0036 (l.449): Chequeo si bajas superan el 50% del valor inicial del ejército incluyendo al General  _[turn.casualties usa suma de coste de unidades, no incluye bono % del general ni sobrecoste de veteranía]_
- R-0082 (l.598): Activar rota no trabada: puede hacer un chequeo de moral con modificadores  _[turn.activateUnit siempre tira el chequeo (la regla dice 'podrá', sin opción de no hacerlo)]_
- R-0092 (l.637): Varios giros siempre hacia el mismo lado (sin zigzag)  _[moveOptions solo genera un bloque de giro (mismo lado) por movimiento: no admite giro-avance-giro-avance (vari]_
- R-0104 (l.701): Mover en cualquier dirección (incluso atrás) manteniendo orientación, cualquier unidad no trabada  _[moves.freeOptions solo 8 direcciones a 45º en un único tramo recto, no admite variar de dirección en cada paso]_
- R-0109 (l.730): Hostigadoras: giro libre al inicio, durante o al final del movimiento normal, gastando 1 UD, pueden cargar  _[unitOptions0 solo ofrece 'free' si !modeNow||reduced: tras un movimiento normal en fase de movimiento ya no pu]_
- R-0119 (l.771): Una unidad rota puede adoptar formación especial  _[turn.unitOptions0 excluye st==='broken' de las formaciones (la regla solo excluye las que huyen)]_
- R-0129 (l.813): El cargador puede girar para acercarse gastando UD y luego se alinea automática y gratuitamente por el lado que más le interese  _[moves.chargeOptions cobra el giro y la distancia hasta la pose ya alineada (turns=ceil(|Δa|/90º)+dist a pose f]_
- R-0135 (l.855): Cargar contra varias unidades: al tropezar con otra unidad la unidad cargadora se adapta para alinearse  _[moves.chargeOptions descarta poses que solapan con otra unidad (poseFree ignore solo el objetivo), no hay adap]_
- R-0136 (l.868): Cargar sobre marcador de sección ampliada por lateral/retaguardia: marcador eliminado y 1 herida automática por marcador  _[turn.doOption charge: elimina todo t.ext[side] del lado cargado sin comprobar solape geométrico]_
- R-0138 (l.869): También se elimina cualquier sección que quede separada de la carta tras el ataque  _[turn.doOption charge/hitWrapMarkers solo marcadores solapados, no hay comprobación de secciones separadas]_
- R-0145 (l.907): Se colocan marcadores como al cargar  _[turn.engagedOptions solo ofrece envolver si la unidad tiene exactamente 1 enlace (links.length===1)]_
- R-0147 (l.919): Retirar marcador en contacto: ataque de 1 dado por marcador de la unidad enemiga en contacto, sin eventos  _[turn.freeAttack tira 1 dado/sección sin eventos pero ignora Profesionales (repetir 1) y Mortal/críticos de hab]_
- R-0151 (l.941): Recolocación 90º: el enemigo mantiene las mismas secciones frontales en contacto (con nuevos marcadores de envolver si hace falta)  _[turn.engagedDo reloc: contacto = min(contacto,k) sin crear los marcadores de envolver necesarios para conserva]_
- R-0152 (l.944): Recolocación 90º: sin solapar unidades ni marcadores  _[turn.engagedDo reloc comprueba poseFree de la carta pero no solape con marcadores de sección de otras unidades]_
- R-0153 (l.938): Recolocar 90º/180º con la unidad trabada con un solo enemigo o varios  _[turn.engagedOptions solo ofrece reloc si links.length===1, el motor elige el lado/posición (best) en vez del j]_
- R-0154 (l.961): Recolocación 180º: misma posición, solo cambia la orientación  _[turn.engagedDo reloc busca la pose de contacto (cp) que más se parezca, puede desplazar la carta en vez de rot]_
- R-0155 (l.962): Recolocación 180º: marcadores de sección propios trabados se retiran con 1 dado de ataque enemigo por marcador, sin eventos  _[turn.engagedDo reloc: mk=max(0,sección en contacto-4) aproximación del nº de marcadores, ataque vía freeAttack]_
- R-0156 (l.964): Recolocación 180º: los marcadores del enemigo quedan en su sitio  _[turn.engagedDo reloc rehace el enlace con addLink/touch nuevo, no conserva los marcadores existentes]_
- R-0166 (l.1022): Retirada: ataque sin réplica con tantos dados como secciones enemigas en contacto y sin eventos  _[turn.engagedDo retire tira n dados por sección enemiga en contacto sin eventos, ignora Profesionales/Mortal]_
- R-0168 (l.1027): Tras retirarse puede moverse, girar..., movimiento hacia atrás reducido salvo hostigadores  _[turn.engagedDo retire fija modo reducido y noCharge para cualquier dirección (la regla solo reduce el movimien]_
- R-0175 (l.1077): El jugador declara unidad y objetivo sin medir previamente, si no alcanza se pierde el ataque  _[turn.shootTargets solo ofrece objetivos válidos y mide por el jugador: no existe declarar un blanco fuera de a]_
- R-0184 (l.1120): No pueden aplicarse eventos repetidos en un mismo ataque  _[combat.evTable deduplica por id+lado, el mismo evento puede aplicarse a lados distintos o desde mano y aleator]_
- R-0197 (l.1186): Lado de impacto: línea desde el centro del frente del atacante al punto más cercano, esquina -> lado más cercano, si igual decide el defensor  _[combat.shootGeometry: en empate de esquina usa regla fija ('front' si lf>0) en vez de elegir el defensor el la]_
- R-0229 (l.1368): Si se desbloquea en el mismo turno por otro combate huye inmediatamente  _[combat.endFight suelta el enlace de la unidad en huida desbloqueada pero no ejecuta su fleeMove inmediato (esp]_
- R-0230 (l.1371): Movimiento inicial de huida inmediato tras el combate, con todo el movimiento, giros libres, hacia sus líneas  _[combat.fleeMove avanza en línea recta hacia la retaguardia con desvío lateral máx. ±3 UD, no es el camino más ]_
- R-0232 (l.1403): Huida voluntaria tras combate o disparo en el que haya sufrido al menos una herida  _[engine.apply 'flee': exige owner===s.active y wounds total>=1 (no herida de ese ataque, ni en turno del rival)]_
- R-0239 (l.1422): El jugador activo elige el orden de las unidades en huida  _[turn.runFlightPhase recorre s.units en orden fijo]_
- R-0243 (l.1440): Movimiento de huida a plena capacidad con todos los giros (como hostigadora) por la vía más corta a su línea de retaguardia  _[combat.fleeMove (ver R-0230)]_
- R-0253 (l.1486): Unidad a punto de ser arrollada (enemiga o aliada) puede optar por combatir al elefante (sin eventos, sin envolver, quedan trabados)  _[combat.trample 'wants' decide con preferencia global fightEle (always/never/auto con heurística) en vez de pop]_
- R-0270 (l.1553): Falange tiene la habilidad Lanceros con modificadores acumulables contra montadas  _[core.attackStats: (lanceros||sarissas||falange) concede un solo +1/+1 vs montadas, no se acumula si la unidad ]_
- R-0275 (l.1575): Cuadro: sin penalización de flanco/retaguardia  _[core.defStats pen=0 para cuadro pero la moral sigue restando ctx.sidePen (core.moralValue, combat.resolveMelee]_
- R-0282 (l.1591): Romboidales: como Punta de Flecha más giro libre gratuito una vez por turno  _[combat.endFight solo retira 'punta': Romboidales no se pierde tras el primer combate (la regla dice mismas car]_
- R-0283 (l.1599): Bravura: +1/+1 de ataque y -1/-1 de defensa mientras está activa  _[core.attackStats/defStats aplican +1/+1 y -1/-1, pero el bonus de ataque también se suma al disparo (la regla ]_
- R-0303 (l.1685): Si hay varios enemigos a distancia de carga elige el jugador propietario  _[turn.startPhase elige automáticamente (mayor nº de secciones, menor coste) sin preguntar]_
- R-0304 (l.1687): Impetuosas no se aplican contra unidades dentro de estructuras  _[moves.chargeOptions no excluye objetivos con garr, startPhase tampoco]_
- R-0343 (l.1858): Cambia el viento: el defensor elige la unidad amiga del atacante a la que se desvía  _[combat.resolveShoot elige automáticamente la de mayor coste (el defensor no elige)]_
- R-0352 (l.1891): En empate de liderazgo se elige comandante al inicio  _[core.genUnit ordena por (activo, liderazgo) sin elección del jugador]_
- R-0355 (l.1894): Fin de partida por muerte del general: deben morir o huir todos  _[combat.kill loseTeam solo si todos muertos (genStatus dead), huir no cuenta]_
- R-0364 (l.1930): Unidades ocultas mueven normal y se voltean al acercarse a menos de N UD incluso a mitad de movimiento  _[engine.after/fogUpdate se ejecuta tras cada acción, no durante un movimiento]_
- R-0368 (l.1940): Unidad oculta que recibe disparos solo se revela si recibe al menos un impacto  _[combat.resolveShoot d.hidden=false siempre al disparar, haya impacto o no]_
- R-0371 (l.1963): Línea: mismo sentido de movimiento y tantas UD como la más lenta  _[turn.lineAligned tolerancia 20º, cap = mín movimiento, pero no obliga a recorrer la misma distancia]_
- R-0389 (l.2097): Cambios de formación solo al principio o al final del movimiento  _[turn.unitOptions0 permite cambiar formación entre tramos de movimiento reducido]_
- R-0399 (l.carta): ORDEN Retirada organizada: liderazgo unidades que solo mueven hacia atrás a su zona de despliegue  _[turn.towardHome usa u.owner===0 en vez del lado físico (sideOf) y solo comprueba dirección en y]_
- R-0402 (l.carta): ORDEN Organizar unidades: activa rotas o en huida para chequear con +1, si pasan dejan de estarlo  _[turn.playOrder organizar-unidades solo chequea (+1) y marca ordered: no las activa (act) ni concede movimiento]_
- R-0406 (l.carta): ORDEN Paso ligero: combinada con otra de activar, esas unidades +1 UD e incluso cargar  _[turn.playOrder paso-ligero afecta a todas las unidades activas propias, no solo a las de la orden combinada]_
- R-0422 (l.carta): EVENTO Ataque combinado: sumar el ataque de otra unidad que ataque al mismo enemigo, que no puede participar en otro combate, el defensor decide a quién ataca  _[combat.buildEffects: suma ataque de la primera unidad aliada trabada y marca fought=true pero doFight no impid]_
- R-0426 (l.carta): EVENTO Defensa firme (defensor): no hay combate este turno  _[combat.buildEffects cancel no comprueba que lo juegue el defensor (el atacante podría cancelar su propio ataqu]_
- R-0433 (l.carta): EVENTO Cambia el viento: el disparo falla y se desvía a una unidad amiga del atacante a <1 UD  _[ver R-0343 (el motor elige la víctima)]_
- R-0438 (l.carta): EVENTO Repetir tirada: repetir una tirada completa de impactar o herir tras ver el resultado  _[combat.attackRoll repite automáticamente si hits<n/2 o w<hits/2 (heurística): el jugador no decide tras ver el]_
- R-0455 (l.carta): EVENTO Esperad: el defensor evita el combate sumando 1 herida y sin chequeo  _[combat.resolveMelee lo aplica automáticamente también si sale como evento aleatorio (la regla dice 'puede')]_

### Terreno y fortalezas
- T-0003 (l.93): Altura en melee: +1/+1A y daño prioritario contra quien trata de alcanzar su altura  _[core.attackStats:269 onHill +1/+1 y combat.js:466 prio solo colinas y muralla garr. Vado/puente/zanja prio par]_
- T-0004 (l.80): LdV con altura distinta: obstáculo que oculta por completo da -1B y solo arqueros/onagros  _[combat.js:157-164 obstructed solo por bosque/montaña. Sin alturas ni unidades como obstáculo]_
- T-0006 (l.108): Obstáculo más cerca del objetivo que del atacante = sin LdV y -1B  _[combat.js:162-163 solo bosque >1 UD con parab: marca obstructed (-1B) pero no compara distancias]_
- T-0011 (l.109): Movimiento limitado: máx mitad del movimiento y puede cargar  _[terrain.moveFactor x2 en subida de colina/estructuras, equivalente a mitad. Sin figura M.L. explícita]_
- T-0013 (l.115): Mov. limitado permite disparar y cargar pero reducido previo anula carga  _[turn.js reduced bloquea carga. Disparo tras limitado no distinguido]_
- T-0016 (l.125): Encararse a torre/muro/villa/río/zanja/barricada/puente sin coste y envolverla  _[moves.js poseFree permite contacto. Encarar gratis solo en fort/ford. Sin envolver estructura]_
- T-0017 (l.124): Asalto: cuerpo a cuerpo solo si mismo nivel. Sin proyectiles entonces  _[fort.js links.fort. Excepción proyectiles recién encarado a muralla (l.391) no modelada]_
- T-0019 (l.139): Estructuras y flancos: unidades en torre/muralla/villa sin flancos si atacante exterior  _[core.js:261 garr contacto. Flanco por muralla no revisado en villa]_
- T-0027 (l.167): Colina: sobre ella si el centro de la carta está en zona superior  _[terrain.onHill usa rect completo, sin diferenciar ladera y cima]_
- T-0028 (l.170): Subir a colina requiere movimiento limitado. Bajar/mover en lo alto sin penalización  _[terrain.moveFactor x2 al ascender (no mitad exacta)]_
- T-0031 (l.179): Ríos infranqueables salvo vados/puentes. Encararse sin coste  _[terrain.riverBlocked OK. Encarar gratis no modelado]_
- T-0032 (l.196): Vado: encararse sin coste, centrarse y mover como terreno difícil  _[terrain.moveFactor ford x2. Centrado/encarar gratis no implementado]_
- T-0034 (l.204): Vado: sin formaciones y se pierde Embestir  _[turn.js:482 u.crossed pierde embestir. Formación en vado sin comprobar]_
- T-0035 (l.208): Vado: defensor encarado a la orilla en altura, golpea antes y +1A  _[combat.js prio ford solo si crossed. +1A no confirmado]_
- T-0039 (l.203): Cruzar puente: movimiento limitado  _[moveFactor bridge x2 (mitad exacta no)]_
- T-0040 (l.204): Contacto en puente: lucha con 1-2 secciones según ancho  _[moves.js ancho puente restringe poses, links por secciones]_
- T-0043 (l.236): Espacios estrechos: fichas de sección para puente/portón  _[links con na/nb. Sin fichas separadas]_
- T-0044 (l.241): Espacio estrecho sin defensor: movimiento limitado  _[gate/bridge moveFactor, no limitado exacto]_
- T-0051 (l.263): Villa: entrar y salir con movimiento limitado, atravesar con M.T.D.  _[moveFactor villa x2 (sin entrar/salir limitado)]_
- T-0065 (l.326): Salir de torre: M.L. por interior, todo el movimiento por exterior  _[fort.exitOptions/exitPoses l.300-310, coste no verificado]_
- T-0066 (l.328): Ocupar o salir con M.L. permite disparar/atacar  _[sin comprobar tras enter/exit]_
- T-0068 (l.335): Montadas encaradas a estructura pueden incendiarla y recibir ataques  _[fireTargets no excluye montadas. Recibir ataque defensor no revisado]_
- T-0070 (l.339): Defensor huye en fortaleza: hacia su despliegue hasta muro no derrumbado  _[combat.fleeMove usa blocksPose muros. Sin quedar inmóvil hasta reorganizar]_
- T-0072 (l.345): Unidad que huye sobre amiga la rompe en fortaleza  _[ver R-0075 (rota no rompe amigas)]_
- T-0075 (l.356): Encararse a muralla automático, ajustado a la marca  _[turn encarar a pieza. Ajuste a marca no]_
- T-0078 (l.363): Defender muralla vs escalador: +1/+1A y ataca primero  _[core.attackStats:261 altura. prio fort en combat.js:466. +1/+1A por verificar]_
- T-0080 (l.391): Recién encarado a muralla puede disparar/recibir proyectiles  _[structTargets contacto. Disparo entre unidades con muralla no restringido]_
- T-0081 (l.397): Brecha parcial: atravesar y entrar con movimiento limitado  _[blocksPose por pieza viva. Sin parciales]_
- T-0088 (l.422): Torre: ancho 2 secciones, una unidad, sin flancos  _[garr una unidad. Sin flancos exacto]_
- T-0091 (l.436): Disparar desde torre: alcance medido desde la mitad del lateral más cercano  _[fort.structDist. Medir desde torre no verificado en combat.geo]_
- T-0097 (l.467): Puerta siempre madera: incendiable, ariete, elefante  _[structTargets elefante madera or gate. fireTargets exige mat madera (puerta de piedra no arde)]_
- T-0098 (l.471): Marcadores de daño comunes a muro y puerta. Puerta cae a 5 (6)  _[genFort/genBox piezas separadas gate y wall sin daño compartido]_
- T-0099 (l.473): Superar Resistencia del muro: sección completa retirada  _[pieza gate propia, no hay muro+puerta unidos en una sección]_
- T-0105 (l.497): Torre de asedio: se mueve si la ocupa una unidad y no acaba de ocuparse  _[fort.siegeMoveOptions l.225 comprobar justo ocupada]_
- T-0106 (l.499): Torre de asedio se mueve 2 UD y gira por cualquier esquina del marcador  _[fort.doSiegeMove l.239 dist 2. Giro por esquina no]_
- T-0107 (l.504): Torre de asedio: movimiento reducido 1 UD de lado, diagonal, atrás  _[siegeMoveOptions solo avance/otros no confirmados]_
- T-0108 (l.508): Artillería puede ir sobre torre de asedio fija. Otros suben/bajan con M.L.  _[fort.assaultOptions. Artillería inicial sobre torre: sin comprobar]_
- T-0111 (l.530): Torre de asedio melee: 2 dados por lado, se encara a muralla como unidad  _[fort.doAssault l.251]_
- T-0113 (l.509): Torre de asedio: disparo 4/2 dados si no movió, sin flancos  _[core canShoot sin comprobar movimiento torre]_
- T-0114 (l.536): Disparar a la base de la torre de asedio: sin altura  _[structTargets sin base separada]_
- T-0116 (l.554): Abrojos: sin eventos, daño antes del combate, moral si hiere  _[turn.js abrojos moral. Orden respecto al combate no verificado]_
- T-0117 (l.557): Abrojos: daño de nuevo si acaba encima y vuelve a atravesar, no si no mueve  _[sin verificar]_
- T-0119 (l.538): Zanjas y barricadas +1/+1C melee. Atravesar con M.L.  _[core.defStats:285 nearDefense +1/+1. M.L. como x2]_
- T-0125 (l.567): Zanja: combate normal +1/+1C y el defensor daña antes  _[prio nearDefense? combat.js:466. Falange simultáneo: sin comprobar]_
- T-0130 (l.615): Al empezar asalto puede ampliar formación pero no formaciones específicas  _[startClimb pone u.ext 0 y form null (no permite ampliar)]_
- T-0134 (l.617): Torre atacada desde interior: sin escalar, defensor pierde +2/0C y daña antes  _[core.js:290 pierde bono. Sin ataque directo/daña antes comprobado]_
- T-0136 (l.625): Defensor puede atacar al asaltante a su altura o disparar a encarados  _[turn.js reacción defensiva no exacta]_
- T-0139 (l.627): Repliegue defendiendo muralla. Asaltante mismo nivel mantiene contacto  _[turn.engagedDo retire/fallback. Específico muralla no]_
- T-0140 (l.630): Defensores en murallas pueden ampliar formación, sin formaciones  _[garr form no bloqueada explícitamente]_
- T-0142 (l.638): Artillería en torre: fija, tiro 360º  _[fort.js garr artillería. Sin comprobar 360]_
- T-0143 (l.641): Artillería dentro de fortaleza no sube a torres  _[fort.enterOptions excluye art? sin verificar]_
- T-0148 (l.666): Pifia: elige el contrario entre varias amigas  _[attackStruct elige la más cara (no elige el contrario)]_
- T-0150 (l.651): Disparo a estructuras: cualquier sección de muralla/torre/atalaya/villa/puente/torre de asedio  _[structTargets: villa no existe como pieza]_
- T-0154 (l.680): Artillería fija defiende dejando caer proyectiles con valor de disparo  _[ver piedras: no implementado salvo artillería]_
- T-0155 (l.690): Ariete al inicio: no montada ni artillería, -1F aunque hostigadores  _[fort.assignRams l.168. -1F: moveFactor/mvBudget u.ram no verificado]_
- T-0161 (l.689): Con ariete sin formaciones. Ataque no incendiario  _[fireTargets !u.ram. Formación con ariete no bloqueada]_
- T-0164 (l.698): Movimiento reducido con ariete: mitad del movimiento con -1F  _[sin verificar mvBudget]_
- T-0167 (l.715): Una sección en contacto no basta. 2 secciones = ataca ambos muros -1 dado  _[fireTargets dice-1 por pieza, no múltiple muros]_
- T-0168 (l.727): Solo máquinas, arietes y elefantes dañan. Proyectiles incendiarios en madera  _[fort.fireTargets solo melee. Disparo incendiario ausente]_
- T-0170 (l.709): Eventos: defensor sin evento, aleatorio solo si no referencia unidad  _[attackStruct sin eventos nunca]_
- T-0174 (l.727): Destruida por fuego: efectos colaterales y chequeo moral a ocupantes  _[applyFire torre mata ocupante, muro occ.garr=null sin colateral ni moral]_
- T-0179 (l.755): Torre o estructura cerrada destruida: unidad dentro destruida  _[torre OK, villa no existe]_
- T-0180 (l.757): Tramos destruidos delante: se pierde bono defensor y prioridad  _[blocksPose y garr ligado a pieza, pero bono por sección parcial no]_
- T-0183 (l.750): Atacante a partir de 40-45 cm de la muralla  _[zones fortaleza def/atk aproximadas]_
- T-0184 (l.753): Defensor compra fortaleza y marcadores. Máximo 2 artillería  _[fortCost. Máximo 2 art no confirmado]_
- T-0187 (l.770): Victoria atacante: defensor falla liderazgo con bajas >=75% puntos  _[turn.js checkVictory. umbral 75% con fort sin verificar]_
- T-0188 (l.777): Atacante vence si no hay defensores dentro o huyen  _[sin comprobar regla]_
- T-0189 (l.781): Defensor vence agotando el mazo 2 veces (3 si >1500 pts)  _[turn.js deckLimit sin verificar]_
- T-0190 (l.790): Defensor vence si el atacante falla liderazgo al perder >50%  _[verificación escenario]_
- T-0195 (l.856): Costes: muralla 40, esquina 20, puerta 30, torre 80, atalaya 90, asedio 100, ariete 40  _[fortCost sin muralla esquina 20/atalaya 90. Solo 40/30/80/100/40]_
- T-0196 (l.856): Tabla: M.R. 1/2F sin cargar, M.L. 1/2F cargar, M.T.D. F doble  _[ver filas de movimiento]_
- T-0197 (l.878): Resumen: abrojos pequeño 20 grande 40, barricada 20, zanja 40, villa 100  _[costes de terreno no aplicados en compra]_

### Solo
- S-0002 (l.27): Distancia: B>=A y no cuentan unidades con icono especial  _[core.soloArmy c.shooter && rng[0]>=att[0]. Exclusión por icono no comprobada]_
- S-0004 (l.30): Excluir máquinas de asedio salvo que el escenario lo indique  _[kind() devuelve null para art. Sin excepción por escenario]_
- S-0008 (l.43): Total de puntos incluye al General del jugador  _[soloArmy usa points del jugador, sin sumar coste del General]_
- S-0009 (l.46): General IA: Sine Nomine o elegido o aleatorio, con +% de coste  _[escenarios con general fijado. Elección aleatoria de general IA en UI sin verificar]_
- S-0016 (l.118): Eventos de la IA: 2 cartas, elige la mejor para su situación  _[ai.respondEventAI evUtility elige evento con mano real (IA tiene cartas)]_

### Campaña y escenarios
- C-0001 (l.5): Campaña: ejército secreto inicial hasta límite de puntos (4000 general)  _[campaign.newCampaign/initialArmy. Secreto entre jugadores no aplica (IA)]_
- C-0003 (l.5): Límite de unidades: no más que las existentes en el juego o por escenario  _[campaign.availMap/pickUids sin límite de mazo estricto]_
- C-0020 (l.CN): Diagramas de ramificación (Macedonia, Hispania, Gladiadores, etc.)  _[data/campaigns.json nextNode. CAMP_NOTES: Apulia/Silario ramas con dudas. Calcino/Calicino p.100 marcado REVIS]_
- C-0021 (l.CN): Reemplazos del libro (Macedónicas 600/300, otras en data)  _[data/campaigns.json repl. Púnica y otras: libro no da reemplazos, valores propios]_
- C-0022 (l.CN): Betis p.29 (despliegue): sin texto del libro  _[CAMP_NOTES: se usan valores del diagrama de campaña]_
- C-0023 (l.CN): Baécula: colinas y atalaya para ambos bandos  _[CAMP_NOTES: aproximación del motor]_
- C-0024 (l.CN): Cinoscéfalas: número de colinas de Macedonia (3)  _[CAMP_NOTES: supuesto]_
- C-0026 (l.CN): IA coloca terreno y reservas con heurística propia  _[CAMP_NOTES: no autoaprendida]_
- C-0027 (l.CN): Hidaspes: río con máximo de vados + 2 puentes anchos  _[data/scenarios río=3 (pendiente según CAMP_NOTES)]_
- C-0028 (l.CN): Atenas 199: fortaleza decorativa con puerta, huida por puerta  _[cfg.cityGate/fleeGate. Muralla solo decorativa]_
- C-0030 (l.CN): Calcino (p.101-102): Mac 1000 Perseo, Roma 1000, victoria 60%/70%  _[CAMP_NOTES: contrastar con libro]_
- C-0031 (l.CN): Despliegues históricos opcionales (Gránico, Issos, Gaugamela, Erigón, Queronea)  _[data/hist.json solo escenarios libres y botón. Colocación automática izquierda-derecha]_
- C-0032 (l.CN): Guerra de los Gladiadores: Rebelión armería (+2/+2 ataque, 0/+2 def al acabar turno sobre atalaya)  _[CAMP_NOTES. Sin verificar efecto en motor]_
- C-0033 (l.CN): Gladiadores: esclavos 100 pts por unidad escapada, unidades conservadas aunque huyan  _[cfg.refugeTo/escape. Sin verificar todos los casos]_

## MANUAL (0)
