# Oráculo de reglas ONUS! (auditoría frase a frase)

Ejecutar: `node audit/run_oracle.mjs [N] [seed0]` (env: PLAIN=1, RAND=1, NOEV=1, SKIPORD=n, WORLD=1, TURNS). Sondas: `node audit/oracle_probe.mjs`. Mutación: `python3 -I audit/mutate.py [nombre]` (MUTN, MUTS).

## Qué verifica (IDs)
ORD-MANO/CONTADOR/DOBLE/LIMITE · FIN-ROBO/ROBO-MAZO/TOPE/GENERAL/BAJAS · INI-MANO · DISP-ACTIVA/TURNO/ARMA/HUIDA/FORZADA/ALCANCE/DADOS/IMPACTOS/HERIDAS/2ªTIRADA/APLICA/ELIM · MORAL-RESULTADO/VALOR/FALTA/SOBRA · CC-ENLACE/DADOS/TIRADAS/2ªTIRADA/IMPACTOS/HERIDAS/APLICA/ELIM/MORAL-QUIEN (incl. Terror) · MOV-AJENA/NOACTIVA/HUIDA/DISTANCIA · VIDA · TRABAZON-MUERTA · HUIDA-FORMACION/SECCIONES · FASE-ORDEN · LIDER-2D6/VALOR/RETIRADA. Reforzadas (+2 vidas, p.46) incluidas.

## Fallos reales corregidos
1. Mano inicial = Liderazgo−1 (General aún sin colocar).
2. «Otros enemigos» −1 por atacante en vez de una vez (p.52) y mal combinado con forzada/huida (−2 + −1).
3. Movilización con General herido activaba 3 (debe ser Liderazgo−1).
4. Evento aleatorio con espada+escudo duplicaba el efecto.
5. Fuego de apoyo desde unidades en huida/marcha forzada.
6. Registro de dados de melé sin bonificación de impactos.

## Falsos positivos del oráculo (corregidos en el oráculo)
Pares Complementarias apiladas; lead con `post.active`; varios logs de melé por acción; Terror; forzada+otros; `dioses===0`; montadas por nombre; disparos concedidos por evento; reforzadas; LIDER-RETIRADA con 3+ equipos; dados con terreno/dromedarios.

## Ampliación (2026-12-22): todo lo que estaba «sin verificar»
**Modelo del oráculo** (`audit/oracle.mjs`, escrito desde rules.txt / terrain.txt / p.52, sin importar el motor): formaciones (Muro, Falange, Cuadro, Punta de flecha, Romboidales, Bravura), habilidades (Lanceros, Sarissas, Embestir, Mortal, Profesionales, Terror), terreno (bosque, colina, villa, vado, zanja, barricada, montaña), muralla de fortaleza, altura en disparos, General (bonos y estado), rota/herida (−1/−1), prioridad de combate (quién golpea primero, ataque único, réplica con la moral perdida), Buen/Mal Augurio y ¡Por todos los dioses!, fase aliada, piedras desde estructuras (terrain p.24).
**Sondas dirigidas** (`audit/oracle_probe.mjs`, 72 comprobaciones): multi-atacante (mismo bando y todos contra todos), 24 escenarios de melé, 12 de disparo, 9 eventos (carga terrible, muchas bajas, disparos certeros/imposibles, a cubierto, recarga rápida, grito de batalla, defensa firme, a favor del viento), 6 de terreno exótico, disparo a muralla y montaña.
**Escenarios** (`audit/oracle_scen.mjs`): cifras de campaña (puntos, umbrales de liderazgo, reemplazos) contra el libro de campañas.
**Cobertura aleatoria**: `WORLD=1 PLAIN=1 EXACT=1 NOEV=1 node audit/run_oracle.mjs N seed` (2–6 jugadores, terreno, río, fortaleza, reforzadas…).

### Fallos reales del motor corregidos en esta ampliación
7. «Arqueros a Caballo», «Arqueros Nobles a Caballo», «… Esteparios», «Hostigadores a Caballo» y «Comagenos y Oshroenos» no contaban como montadas (Lanceros/Cuadro/Embestir/fortaleza).
8. Villa: el atacante conservaba su bonificación al recalcular la defensa en la réplica (terrain p.12).
9. Vado: la altura daba +1 solo a impactar; el libro da +1/+1 A (terrain p.5, p.9).
10. Zanja: el defensor no golpeaba primero, y zanja/barricada valían aunque hubiera ataque directo (envolver) o el obstáculo no estuviera entre ambos (terrain p.21-22).
11. Montaña: solo penalizaba −1; el libro dice que impide la línea de visión y no se puede disparar (terrain p.7).
12. «Otros enemigos atacando» solo contaba a los del bando del atacante; en todos contra todos cuenta cualquier enemigo (p.52).
13. Guardar/continuar (y partida en línea) a mitad de un combate con evento pendiente: el combate pendiente llevaba una COPIA del vínculo (JSON) y `fresh`/`fought0` se escribían en la copia; ahora se reenlaza con el vínculo real (hallado por `test/audit.mjs` semilla 2007, ida y vuelta JSON).
(Más: el log de melé prioritario ahora lleva las tiradas para poder auditarlas.)

### Falsos positivos corregidos en el oráculo
Jabalinas (dos disparos, un solo chequeo de moral); moral tras melé en la misma acción; piedras desde estructuras (1(0) B, sin activar); fase aliada; réplica tras rotura previa (la moral fallida antes de replicar deja rota −1/−1); heridas por reforzadas.

### Pruebas de mutación (todas detectadas salvo lo indicado)
31 mutantes (`python3 -I audit/mutate.py`): moral, críticos/pifias, heridas, alcance, robo, límites de órdenes, flanco, 12 formaciones/habilidades/terreno, 5 eventos, 5 terreno y los 7 fallos reales corregidos (re-rotos a propósito). Todos DETECTADOS por el oráculo o las sondas.

## Segunda ampliación (2026-12-22): fortalezas, terreno, opciones, eventos y escenarios
**Nuevo en `audit/oracle.mjs`**: tabla de estructuras (Dureza/Resistencia de muralla, torre, puerta, torre de asedio, puentes), ataque a estructuras (ST-ATACANTE/ARIETE/PUERTA-DISPARO/DADOS/ALCANCE/IMPACTOS/2ªTIRADA/DAÑO/ACUMULA/DERRUMBE/COLATERAL), fuego (ST-FUEGO-MATERIAL/ATACANTE/DADOS/TIRADA/MARCA/TURNO, ST-APAGAR, ST-FUEGO-PIEDRA), escalada (ST-ESCALA-*), coste de movimiento por terreno difícil (MOV-COSTE-TERRENO), abrojos (TER-ABROJOS-*), visibilidad limitada (DISP-VIS-ALCANCE, penalización −1/−1 a más de 2 UD), niebla de guerra (FOG-VISIBLE, FOG-REOCULTA, FOG-DISPARA, −1/−1 contra oculta), flancos protegidos (+1 de moral por flanco en MORAL-VALOR) y dromedarios (Terror solo a caballos y carros, chequeo obligatorio).
**Sondas** (`audit/oracle_probe.mjs`, 108): 11a–11i fortalezas (ariete, artillería, elefantes, fuego, escalada, colateral, puentes), 12 coste de terreno y carga, 13a–13e opciones, 14 abrojos, y 10 eventos compuestos (Romper línea, Quebrar moral, Terreno inestable, Héroes, Veteranos, Sin cuartel, Aguantad, Bajas de oficiales, Perros de guerra, Emboscada).
**Escenarios** (`audit/oracle_scen.mjs`): re-OCR a 300 ppp de las págs. del PDF; ya se verifican Cartagena (liderazgo/rendición) e Ilipa (liderazgo): 35 cifras, 0 fallos. Lo que el libro no trae (Betis y Guadalquivir sin página de despliegue en el PDF, premio de reemplazo romano en Cartagena, reemplazos de las batallas púnicas, el resto de campañas) está **dentro del oráculo** (lista `SIN_FUENTE`, 5 entradas, cada una recontrastada con el texto del libro).
**Reglas fuera del oráculo, declaradas en el propio oráculo** (`FUERA`, impreso en cada informe de `run_oracle.mjs`): FORT-ASALTO-MELE, FORT-MOV-TORRE, FORT-REPLIEGUE, PUENTE-MOV, OPT-LINEA, EV-COMBINADOS, ESC-SIN-LIBRO.

### Fallos reales del motor corregidos (14–20)
14. Puentes: Dureza/Resistencia de madera 7/7 y piedra 8/8 (tenían los valores de muralla).
15. Fuego: la infantería nunca podía incendiar (los blancos dependían de arietes/elefantes).
16. La puerta de piedra no se incendiaba aunque «la puerta siempre es de madera».
17. Escalada: quien ya estaba arriba seguía «subiendo» a niveles inexistentes.
18. Terreno difícil: se doblaba TODO el movimiento en vez de solo el tramo dentro, y las cargas ignoraban el coste del terreno.
19. Dromedarios: los elefantes también se asustaban (el libro dice «caballos, incluyendo carros»).
20. Abrojos: contaba mal las secciones afectadas (muestreo por la línea central); ahora cruza o contacta cualquier sección.

### Mutantes
+13 de estructuras, +4 de movimiento, +8 de opciones, +3 de abrojos y +11 de eventos: todos DETECTADOS (varios solo tras añadir una sonda: «fuego daña antes de tiempo», «carga sin terreno», «emboscada con una sola unidad», «romper línea también en empate»).

## Sin verificar (lo que sigue fuera del oráculo)
Ver la lista `FUERA` de `audit/oracle.mjs` (asalto cuerpo a cuerpo desde escalada/torre de asedio contra ocupantes de muralla o torre, movimiento de torres, repliegue en fortaleza, movimiento sobre puentes, «Avance en línea», eventos de elección como Repetir tirada/Suerte/Testudo) y `SIN_FUENTE` de `audit/oracle_scen.mjs` (cifras que el libro no trae).
- Habilidades de General con efecto especial (fx): el oráculo las omite en el cálculo exacto.
- La definición de «montada» es por nombre de carta (el libro no da lista).

## Rendimiento
SLOW 0. ~4–8 s por partida del oráculo; las sondas tardan ~2,5 min (108); cada mutante ~4 min.

## Oráculo 3 (2026-12-22): independiente de los otros dos, de otra clase
`audit/oracle3.mjs` + `audit/run_oracle3.mjs` (`WORLD=1 PLAIN=1 NOEV=1 node audit/run_oracle3.mjs N semilla`). No recalcula tiradas ni reglas: comprueba propiedades que cualquier partida correcta debe cumplir, así que no hereda los errores de lectura del libro de los oráculos 1 y 2.
- **A (invariantes de estado, tras cada acción)**: A-NUM (sin NaN/Infinity), A-CARTA-DUP/CONSERVA/BAJA (cada carta en un solo sitio y total constante), A-MANO, A-ID, A-ESTADO, A-HERIDAS, A-MUERTA-ENLAZADA, A-FUERA-MAPA, A-DUEÑO, A-VINCULO*, A-SOLAPE (penetración por SAT), A-FASE/ACTIVO.
- **B (monotonía)**: turno, final, nadie resucita, heridas solo suben (salvo órdenes de curación), veteranía, cartas, dueño, general, ejército.
- **C-REPLAY**: rejugar la acción sobre un clon del estado previo da exactamente el estado posterior (determinismo, sin estado oculto).
- **D (metamórficas)**: D-GIRO180 (girar el campo 180° e intercambiar bandos) y D-ESPEJO (reflejar izquierda/derecha) deben dar el mismo resultado transformado; D-OPCION compara la opción elegida y D-OPCION-CONJUNTO **todas** las opciones de la unidad; D-PERSIGUE la persecución tras embestir. E-LOG-HERIDAS: el registro cuadra con las heridas.
- **Mutantes** (`python3 -I audit/mutate3.py`): carta duplicada, heridas que se reinician, flanco derecho doble, una dirección menos en el movimiento libre: 4/4 detectados.
- **Fallos reales del motor hallados por el oráculo 3 y corregidos**: (1) los giros de ±180° sobre el sitio dependían del redondeo del ángulo (opción legal o no según 1.571 vs π/2): ahora vale cualquiera de los dos sentidos y el muestreo del barrido es más fino y robusto; (2) el coste por terreno difícil se muestreaba cada 0.05 UD (diferencias de 0.02 entre un campo y su reflejo): ahora 0.02; (3) tocar el borde de un terreno contaba o no según el ruido de coma flotante: ahora el borde no es «dentro» (±1e-6); (4) el número de giros de 90° dependía del redondeo del ángulo a 3 decimales (coste ±1): tolerancia 5e-3; (5) `rectsOverlap` con solape exactamente igual a la tolerancia: +1e-6.
- **Fallos del oráculo (falsos positivos) corregidos**: estructuras de fortaleza, líneas de marcha, últimos movimientos y zonas de fortaleza no se transformaban; el id de persecución `pm0` es un índice, se remapea por pose; baseline de cartas por partida.
- **Límites**: lista `FUERA3` dentro de `audit/oracle3.mjs` (el runner la imprime). Resumen: sin giro de 180° con fortaleza (geometría fija por propietario), cargas automáticas con desempate no simétrico, solapes tras huida, bordes exactos de presupuesto/cono de línea (todo INFO, no violación).

## Oráculo 4 (2026-12-22): robustez por perturbación
`audit/oracle4.mjs` + `audit/run_oracle4.mjs` (`WORLD=1 PLAIN=1 NOEV=1 node audit/run_oracle4.mjs N semilla`; ~8 min por 3 partidas; env NOFUZZ/NOPERM para acelerar). Cuarta clase, distinta de las otras tres: no calcula reglas ni simetrías, perturba el motor.
- **G1** acciones ilegales fabricadas (opción de unidad enemiga, id inventado, carta/pieza/unidad inexistente, modo inventado, acción desconocida): deben lanzar error (G1-ILEGAL-ACEPTADA) y no dejar el estado a medias (G1-NO-ATOMICA).
- **G2** solidez: las opciones que el propio motor ofrece (hasta 6 por acción) deben poder aplicarse (G2-OPCION-RECHAZADA) y dejar la unidad en la pose ofrecida (G2-POSE).
- **G3** el resultado no depende del orden interno del array de unidades (si la acción no gasta dados).
- **G4** pureza (aplicar sobre un clon no toca el original), **G5** guardar/cargar JSON en mitad de la partida da el mismo resultado, **G6** toda partida terminada tiene motivo.
- **Mutantes** (`python3 -I audit/mutate4.py`): error que deja el estado a medias, acepta opción inexistente, dependencia del orden del array, pose distinta de la ofrecida: 4/4 detectados.
- **Fallos reales del motor hallados y corregidos**: (1) al cruzar a la vez una unidad Rota y otra en buen estado, el resultado dependía del orden interno del array (ahora se procesa por id); (2) las cargas obligatorias de las impetuosas se resolvían en el orden del array (ahora por id).
- **Observación**: `unitOptions` escribe una caché derivada `ign` en la unidad (se recalcula siempre); se ignora al comparar.
- **Límites** (lista `FUERA4` dentro del oráculo): el orden de las cargas impetuosas lo decide el motor (por id) y no el jugador (el libro no lo aclara; falta ventana de elección); el despliegue automático empareja auxiliares por orden de aparición; solo se prueban 6 opciones por acción.


## Oráculo 5 (2026-12-23): contrato de plataforma (`audit/oracle5.mjs`, `run_oracle5.mjs`, `scen5.mjs`, `mutate5.py`)
IDs: H1-DESINCRONIA/H1-HASH/H1-PREVIA (dos copias, una por navegador, con las mismas acciones por JSON), H2-DESHACER/H2-REPETIR (deshacer y repetir), H3-W-ILEGAL/H3-DETERMINISTA/H3-PESOS/H3-PESO-MUERTO (IA y pesos), H4-ATASCO (vivacidad), H5-AJUSTE-PREVIO/H5-ELEFANTE/H5-ASK-ESCAPE (decisiones del jugador).
Fallos reales corregidos:
- «Plantar cara» a un elefante en huida se decidía con un ajuste previo global (`fightEle`) que cada navegador aplicaba distinto (desincronía online) y que contradice la norma de popup en el momento. Ahora: popup `ele-stand` para el humano; la IA decide por autoaprendizaje (pesos `eleYes`/`eleNo`). Ajuste de la interfaz eliminado. Test: `test/elestand.mjs`.
- `engine.apply` solo protegía una lista cerrada de acciones frente a decisiones humanas: `flee` no estaba y la excepción interna escapaba. Ahora protege todas.
Mutantes: 8/8 detectados. Los límites están dentro del oráculo (`FUERA5`).

## Oráculo 6 (2026-12-23): integridad de datos, activos y habilidades de General (`audit/oracle6.mjs`, `run_oracle6.mjs`, `scen6.mjs`, `mutate6.py`)
`node audit/run_oracle6.mjs [raíz]`. IDs: D1 (integridad referencial: ids únicos, escenarios, campañas y batallas embebidas, despliegues históricos, mazo de pares [orden, evento]), D2 (coherencia de cartas, generales y textos), D3-NO-IMPLEMENTADO (toda habilidad, efecto de General, orden y evento de los datos debe aparecer en el motor), D4 (precaché, imágenes de unidades y generales, referencias a activos), D5 (docs), D6 (cada facción forma un ejército válido), D7-ID-NUMERICO (`u: Number(` sobre ids de unidad, que son cadenas) y D7-GENERALES (`scen6.mjs`: un escenario construido por cada habilidad de General).
Fallos reales corregidos:
- 11 de los 46 Generales tenían la habilidad solo escrita en el texto y sin efecto en el motor: Escipión (+1 UD al cargar), Agesilao II (repetir 1 dado por turno), Ganna (repetir toda la tirada por turno), Adelmar (Lanzad Jabalinas gratis), Scathach (1 Héroe por 500 puntos, popup), Hidarnes (movimiento libre en su radio), Calgacos (moral automática una vez), Osroes I (activar todas una vez), Sauromates I (reclutar Sármatas), Sanatruces (+2 dados a arqueros), Shimon ben Koseba (Hostigadores despliegan tras el rival y 1 UD más cerca). Implementadas en motor, UI (popups/botones) e IA (pesos autoaprendibles).
- ui.js: el botón de activación gratuita enviaba `Number(id)` y los ids son cadenas ('a1' → NaN).
- Los Generales mercenarios (Hidarnes, Sauromates I, Shimon, Espartaco) no se podían elegir con ninguna facción: ahora se ofrecen a todas.
Mutantes: 11/11 detectados. Límites dentro del oráculo (`FUERA6`): pesos entrenados `data/ai_weights.json` no distribuidos (activo opcional), Sármatas de Sauromates sin límite de mercenarios, IA de despliegue sin la UD extra de Shimon, escenarios de D7 con semillas fijas.

## Oráculo 7 (2026-12-23): comportamiento carta por carta (`audit/oracle7.mjs`, `run_oracle7.mjs`, `scen7.mjs`, `mutate7.py`)
`node audit/run_oracle7.mjs`. Los oráculos anteriores solo comprobaban que el nombre de 18 órdenes y 11 eventos aparecía en el código; este los juega en escenarios construidos y compara el resultado con el TEXTO de la carta.
- **E1-ORDEN**: las 28 órdenes (a quién activan, cuántas, límites del texto, curaciones, Augurios ±2 solo en mi turno, Estampida a 4 UD con animales propios y ajenos, Juntar Unidades, Traslado del General, Coordinar Oficiales al fin de turno, Retirada Organizada solo hacia atrás, etc.).
- **E2-EVENTO**: modificadores de los 11 eventos sin cobertura previa (Ataque Combinado, Ataque en Profundidad, Cambia el Viento, Lanzad Jabalinas, Repetir Tirada, Picas contra Monturas, Trampas, General Herido, Testudo, Bien Coordinados, Sin Sorpresas) leídos con `inspectEffects` (nueva función de solo lectura en combat.js).
- **E3-COBERTURA**: toda carta del mazo debe ejercitarse en algún oráculo dinámico.
- **E4-HABILIDAD**: Montaraces, Montañeses (movimiento y combate), Anfibios, Firmeza, Atletas, Profesionales.
- **E5-HABILIDAD-INEXISTENTE**: toda cadena que el motor pasa a `hasAb()` debe ser una habilidad real.
Fallo real corregido: **Montañeses nunca tenía efecto**: `moves.js` buscaba la habilidad «montañeses» (con ñ) y las cartas usan «montaneses»; las 5 unidades con la habilidad (Cohors Cantabrorum, Catafractos Armenios, Dacios con Falx, Dacios Jabalineros Pesados, Sogdianos Montañeses) pagaban la penalización de colina. Además, siguiendo el texto del libro («ninguna penalización relativa al combate en terrenos inclinados»), el rival en lo alto de una colina ya no obtiene +1/+1 de ataque ni combate prioritario contra Montañeses.
Mutantes: 24/24 detectados. Límites dentro del oráculo (`FUERA7`): E2 compara modificadores, no recomputa el combate; azar de Exploradores/Cuestión de Suerte; moral de Organizar Unidades; ambigüedad abierta de Ataque Combinado («el defensor decide a quién ataca»).

## Oráculo 8 (2026-12-23): contra las cartas impresas (`audit/oracle8.mjs`, `run_oracle8.mjs`, `cards_check.py`, `cartas_verificadas.json`, `mutate8.py`)
`node audit/run_oracle8.mjs`. Fuente independiente de los datos JSON: las imágenes de las cartas (`img/u/*-full.webp`, `img/g/*-full.webp`). Las 132 unidades y los 45 Generales con imagen se leyeron a ojo (hojas de contraste imagen + datos) y el resultado se guarda en `audit/cartas_verificadas.json` con el SHA-1 de cada imagen.
IDs: F1-ICONOS (nº de iconos de habilidad = nº de habilidades, detector de círculos OpenCV), F2-IMAGEN (la imagen cambió desde la verificación), F3-CARTA (coste/ataque/alcance/defensa/moral/vidas/movimiento), F4-GENERAL (ataque, defensa, moral, radio, liderazgo, %), F5-TEXTO-GENERAL (texto/efecto), F6-EFECTO (los dos Generales corregidos hacen lo que dice su carta).
Fallos reales hallados en los datos y corregidos:
- **Emboscadores Nocturnos (Germanos)**: la carta imprime 85 puntos y los datos decían 35.
- **Rasparaganus**: la carta da «+1 UD [movimiento] a todas las unidades de su radio»; los datos daban +1 de defensa. Ahora +1 UD de movimiento (`move_plus1_radius`).
- **Mebarsapes**: la carta da «+1/+0 [escudo = defensa]» a las unidades de su radio; los datos daban +1/+0 de ataque. Ahora +1/+0 de defensa (`def_plus1_0_radius`).
El resto (131 unidades, 43 Generales) coincide con su carta. Mutantes: 13/13 detectados. Límites dentro del oráculo (`FUERA8`): lectura a ojo con huella de imagen (no OCR; Tesseract no lee las cifras junto a los iconos), la identidad de cada icono no se verifica automáticamente (~90 % con plantillas), sin imagen de Sine Nomine ni de órdenes/eventos.

## Oráculo 9 (2026-12-23): escenarios, despliegues históricos y campañas (`audit/oracle9.mjs`, `run_oracle9.mjs`, `mutate9.py`)
`node audit/run_oracle9.mjs` (≈5 min: juega los 45 escenarios; `O9_JUEGO=id1,id2` limita G7 a esos escenarios). Los oráculos 1-8 verificaron código, cartas y datos de cartas; este verifica que cada escenario impone lo que dicen sus notas oficiales y que arranca y se juega. El esperado es una tabla escrita a mano desde el texto de las notas (`ESPERADO`), con una clasificación de unidades propia (por nombre) y predicados propios, sin reutilizar `checkRules`.
IDs: G1-NOTA-DATOS (restricciones, puntos, multiplicador, primer jugador y `lims` de los 9 escenarios oficiales = nota), G2-ARMADA (12 ejércitos de IA por bando cumplen el predicado de la nota, `checkRules` no los rechaza y no superan el presupuesto), G3-SENSIBILIDAD (un ejército que viola la nota SÍ lo rechaza `checkRules`: 22 violadores), G4-PUNTOS, G5-HIST (6 despliegues históricos: cartas existentes, cantidades, fila/ala, facción del bando, puntos del título ±35 %), G6-REFS (generales, filtros `only/ban/mercOnly`, escenarios, despliegues y facciones de las 10 campañas), G7-JUEGO (los 45 escenarios arrancan como la interfaz y la IA juega 120 acciones sin error), G8-CLASE (mi clasificación de unidades = la del motor).
Fallo real corregido: **la IA elegía «Retirada Organizada» sin ninguna unidad elegible** (había unidades rotas pero todas ya ordenadas); el motor rechazaba la acción («sin objetivos») y la partida perdía la jugada. Salió en los despliegues históricos de Queronea-Esparta y Gaugamela; corregido en `js/ai.js`.
Falsos positivos propios ajustados: clasificación de caballería («a caballo», cataphractarii, carroballistae), filas `b` con ala L/C/R en los despliegues, `hero` de campaña = lista de facciones.
Aviso de rendimiento (SLOW): Baécula (terreno + defensas) tarda ≈30 s en 120 acciones de IA (el perfil lo dominan `touches`/`inR` de terrain.js); Queronea-Esparta ≈45 s para 250. No es error, pero es el punto más lento del motor.
Mutantes: 19/19 detectados. Límites dentro del oráculo (`FUERA9`): el esperado resume las notas, no el libro de campañas (docs/campana es imagen); reglas de escenario no automatizadas (Ercte: refuerzos 3d6×10, victorias especiales); Tesino admite caballería hispana; Zama exige 1 elefante (el mazo solo tiene 1); G7 no juega hasta el final; los nodos de campaña no se juegan enteros aquí.

## Oráculo 10 (2026-12-23): reglas de campaña frente al libro de campañas (`audit/oracle10.mjs`, `run_oracle10.mjs`, `mutate10.py`)
`node audit/run_oracle10.mjs` (<1 s). Fuente independiente: el texto OCR del libro de campañas (`docs/campana/text.json`, págs. 4-8 «Reglas de campaña» y las fichas de Púnica e Hispania). El esperado está escrito a mano desde el libro; las batallas terminadas se fabrican (sin jugar) para probar la contabilidad exacta.
IDs: J0-CLAVES/J0-TIPOS (claves y tipos de unidad de las reglas de ejército que el motor conoce), J1-PV (ganador 10; perdedor por la tabla de diferencia de pérdidas, 55 casos), J2-BAJAS (eliminadas, huidas fuera del área y 1-2 de vida cuentan como pérdidas; el General no), J3-REEMPLAZO (½ coste redondeado a la decena superior, eliminadas y nuevas a coste completo, los puntos no se acumulan), J4-ASCENSO (2 unidades del vencedor, a su elección), J5-FIN (rendición, esenciales, táctica solo con diferencia >20, desempate por batallas y luego por ejército), J6-LIBRO/J6-PRESUPUESTO (Púnica e Hispania: puntos iniciales, orden, límites, reemplazos, ventajas, generales y restricciones por batalla; el ejército de IA usa ≥60 % del presupuesto), J7-CAMINOS (todas las secuencias de resultados de cada campaña terminan bien), J8-EXPERIENCIA (coste de reclutar sin recargo por experiencia; General muerto no vuelve).
Fallos reales corregidos:
- **Desempate de campaña**: el libro dice «empate a PV → más batallas ganadas → ejército mayor en puntos»; el motor, en empate total, daba siempre el bando 0. Ahora compara los puntos de ejército (`finalByPoints(st, D)`).
- **Ascensos «a su elección»**: el libro deja elegir al vencedor qué 2 unidades ascienden; el motor las elegía por coste. Ahora hay popup de elección para el jugador (`CP.promoOptions`, `settle(..., { promoPick })`); la IA sigue eligiendo las de mayor coste.
- **Betis Superior**: los mercenarios cartagineses son solo númidas e íberos (máx. 6); los datos permitían cualquiera.
- **«A pie» incluía arqueros a caballo**: `kindOf` miraba antes «dispara» que «montada»; Sagunto (Cartago solo a pie y asedio) admitía Palmirenos y similares, y Tesino (todo caballería) rechazaba a los arqueros a caballo. Ahora lo montado va primero.
- **Eretria**: el tipo «mount» no existe (es «mont»): Persia no podía llevar ninguna unidad montada. Corregido en los datos.
- **Ejércitos de IA/Auto muy por debajo del presupuesto**: la reparación de reglas solo quitaba unidades (Cissa: Roma con 2-4 unidades de 1000 puntos; Cannas, Zama, Tesino al 15-50 %). Ahora «misma cantidad de romanas y mercenarias» añade la unidad que falta y, tras reparar, se rellena con unidades que mantengan las reglas.
Mutantes: 28/28 detectados. Límites dentro del oráculo (`FUERA10`): Betis solo por el diagrama (OCR), el resto de campañas no tiene ficha de libro legible, Generales del libro sin carta se juegan como Sine nomine, Zama 15 % de caballería (el libro: «aproximadamente 1/10»), condiciones de victoria por ficha, estados de batalla fabricados.

## Oráculo 11 (2026-12-23): Modo Solitario y condiciones de victoria (`audit/oracle11.mjs`, `run_oracle11.mjs`, `mutate11.py`)
`node audit/run_oracle11.mjs` (segundos). Fuentes independientes: `docs/solo/text.json` (Modo Solitario) y `docs/reglas/text.json` (condiciones de victoria).
IDs: P1-CLASE (clasificación de unidades del libro: a distancia / montada / ligera / pesada, incl. el ejemplo del libro), P2-CONTEO (cartas por tipo = las del jugador), P3-DADO (1d6 por tipo: 1 → −1, 6 → +1), P4-RELLENO (se roba de uno en uno de los 4 mazos hasta igualar o superar el objetivo, sin recortar), P5-ASEDIO (balistas/onagros/scorpiones fuera), P6-FACCIÓN, P7-OBJETIVO (la UI pasa el valor del jugador incluido el General), V1-MUERTE-GENERAL, V2-BAJAS-GEN (la opción «Muerte del General» no hace chequeo por bajas), V3-AZAR (dado de victoria 1-2 bajas, 3-4 aniquilación, 5-6 General), V4-FICHAS (`genDeath` de las fichas de campaña).
Fallos reales corregidos:
- **Faltaba la 3.ª condición de victoria del libro, «Muerte del General»**, y el motor terminaba SIEMPRE la partida al morir el General. Ahora solo termina con esa opción o cuando la ficha de campaña lo indica (`genDeath` por bando); en las demás partidas continúa. Botones «Muerte del General» y «Al azar» (dado) en la UI.
- **Clasificación del ejército solitario**: las unidades con jabalinas contaban como «a distancia»; la comparación B≥A era por primer valor (ahora por suma).
- **El ejército de la IA se recortaba al 115 %** y excluía mal el asedio; ahora se rellena de uno en uno sin recortar y sin balistas.
- **La UI pasaba los puntos nominales** en vez del valor del jugador (incluido su General).
Mutantes: 20/20 detectados. Límites dentro del oráculo (`FUERA11`): despliegue/actitud del libro solitario no implementados a propósito (la IA decide por autoaprendizaje), icono perdido en el OCR interpretado como jabalinas, mercenarios del ejército IA a elección, huida de Darío no implementada, fichas de campaña sin texto legible.

## Oráculo 12 (2026-12-23): Avance en línea, partidas de 3-6 jugadores y fortalezas (`audit/oracle12.mjs`, `run_oracle12.mjs`, `mutate12.py`)
`node audit/run_oracle12.mjs` (~3 min por las partidas IA de 3 y 5 bandos; `O12_SOLO=L|M|T` ejecuta un grupo). Cubre lo que los oráculos 1-11 listaban sin verificar: la regla opcional «Avance en línea» (reglas pág. 45), los turnos de 3 a 6 jugadores (pág. 46-47) y la tabla de costes y modificadores del libro de terrenos (págs. 28-31).
IDs: L1-DEFINICION (qué es una línea; ejemplo A-B-C-D/X/Y del libro, hueco «inferior a 1 UD», una conexión por flanco, sin trabadas/activadas/ajenas), L2-COSTE, L3-ACTIVACION, L4-MOVIMIENTO(-OFERTA) (tope de la unidad más lenta; el doble en marcha forzada), L5-ACCIONES (cargar tras la línea), M1-ORDEN (aliados seguidos, alternos, fase por fase con IA), M2-DOS-JUGADORES, M3-TODOS-CONTRA-TODOS (3 y 5 bandos), T1-COSTES, T2-ESTRUCTURAS, T3-VICTORIA-FORT, T4-ARIETE.
Fallo real corregido:
- **Avance en línea y marcha forzada**: las unidades de la línea podían hacer marcha forzada con el doble de SU movimiento, superando lo que recorre la unidad más lenta («recorrer tantas UD como mueva la unidad más lenta de la línea»). Ahora el tope es el de la más lenta (el doble si es marcha forzada) en las opciones ofrecidas y en el presupuesto.
Mutantes: 32/32 detectados (el mutante «la marcha forzada ignora el tope en el presupuesto» se retiró: es equivalente mientras el filtro de opciones esté activo; ambos están ahora). Límites dentro del oráculo (`FUERA12`): tolerancia de ±20° de dirección y línea mínima de 2 (no vienen en el libro), contradicción del libro en los puentes (6A|7B en la tabla resumen frente a 7/7 en el texto), reparto de puntos entre aliados (interfaz), asalto/escalada/torres/brecha de fortalezas (solo pruebas puntuales), General vivo no alcanza el 75 % de bajas del defensor.

## Oráculo 13 (2026-12-23): asalto y defensa de fortalezas (`audit/oracle13.mjs`, `run_oracle13.mjs`, `mutate13.py`)
`node audit/run_oracle13.mjs` (~30 s). Fuente: libro de terrenos y fortalezas (págs. 13-28). Construye fortalezas y fuerza situaciones (derrumbe, huida, escalada, entrada/salida de torres) que el oráculo 1 solo veía por casualidad en partidas.
IDs: F1-COLAPSO, F2-ENTRAR, F3-SALIR, F4-HUIDA, F5-VENCER, F6-ESCALADA (alturas: muralla 1, torre 2), F7-INVARIANTES (una unidad por torre, ninguna que huya sigue en la estructura), F8-PIEDRAS.
Fallos reales corregidos:
- **Muro derrumbado**: el defensor que estaba encima solo «caía» sin daño ni chequeo. El libro (págs. 17 y 28) dice 1 de daño por cada sección en contacto y chequeo de moral (la torre o la villa siguen matando al ocupante). Corregido también para el derrumbe por fuego (`collapseOccupant`).
- **Huida desde una muralla o torre**: la unidad se alejaba pero seguía figurando como ocupante (`garr`) y con enlaces de combate de estructura; ahora abandona la estructura al empezar a huir.
- **Torres propias de la fortaleza**: los defensores no podían entrar ni salir de ellas (solo atalayas y torres de asedio). Ahora una unidad propia en contacto, tras movimiento limitado, entra en una torre vacía de su fortaleza y puede salir por el interior del recinto.
Mutantes: 15/15 detectados. Límites dentro del oráculo (`FUERA13`): descolgarse por el exterior, movimiento lateral por la muralla, solape de varias unidades en un tramo y ocupar murallas sin escalar no están implementados; ataque lateral y brecha parcial sin verificar.

## Oráculo 14 — decisiones del jugador en Impetuosas y Ataque Combinado
`node audit/run_oracle14.mjs` · mutación: `python3 -I audit/mutate14.py` (13/13 detectados).
- **I1-ORDEN**: con dos o más unidades impetuosas obligadas a cargar, el jugador humano elige cuál carga primero (ventana `impOrder`); la IA no pregunta; se respeta el orden elegido.
- **I2-OBLIGA**: cargan estén o no activadas. **I3-MAXSEC**: cargan «con el máximo número de secciones» (**fallo real corregido**: el motor tomaba una variante de contacto cualquiera, p. ej. 3 secciones habiendo 4). **I4-ESTRUCTURA**: nunca contra unidades en estructuras. **I5-OBJETIVO**: con varios enemigos a distancia elige el propietario (ventana `imp`).
- **C1-COMBO / C2-COMBO-IA**: «Ataque Combinado: el defensor decide a quién ataca» (**mecánica nueva**): ventana `combo` para el defensor humano con la principal y la aliada; las heridas y el chequeo de moral van solo a la elegida; la aliada queda sin combatir; la IA decide por pesos (`comboAlly`/`comboMain`) y se anuncia en el registro.
- Límites (FUERA14, dentro del oráculo): orden de cargas de la IA por id; combo jugado por el defensor sin verificar aparte; moral de la aliada sin penalizadores de lado; variantes de contacto con igual número de secciones.

## Oráculo 15 (2026-12-23): ríos, vados y puentes (`audit/oracle15.mjs`, `run_oracle15.mjs`, `mutate15.py`)
`node audit/run_oracle15.mjs` · mutación `python3 -I audit/mutate15.py` (15/15 detectados). Cubre el «PUENTE-MOV» que el oráculo 1 dejaba fuera.
- **R1-INFRANQUEABLE**: ninguna opción de movimiento deja la unidad en el río fuera de vado o puente vivo (más de 4 000 opciones desde 8 posiciones); Anfibios cruzan como vado. **R2-PUENTE-COSTE**: cruzar un puente = movimiento limitado (coste ×2). **R3-VADO**: terreno difícil solo dentro del vado, sin giros ni formaciones. **R4-PUENTE-ANCHO**: máximo 2 secciones en contacto. **R5-PUENTE-DATOS**: madera 7/7, piedra 8/8, la piedra no se incendia.
- **R6-PUENTE-DAÑO / R7-PUENTE-CAE**: **fallo real corregido**: el daño colateral a una unidad sobre un puente dañado no hacía chequeo de moral (libro p.24: «Al terminar se realiza el correspondiente chequeo de moral»), saltaba el tratamiento común de heridas (`K.wound`) y no dejaba registro de dados; al caer el puente la unidad conservaba sus enlaces de combate. Ahora usa el mismo daño colateral que las estructuras, con moral, registro de dados y enlaces limpios.
- Límites (FUERA15, dentro del oráculo): encararse sin coste, combate en el vado (oráculo 1), puentes de 1 sección (no se generan), contradicción de valores tabla/texto, tolerancia de 0,06 UD por el muestreo 5×5 de la huella.

## Oráculo 16 (2026-12-24): eventos de elección y combinados (`audit/oracle16.mjs`, `run_oracle16.mjs`, `mutate16.py`)
`node audit/run_oracle16.mjs` · mutación `python3 -I audit/mutate16.py` (20/20 detectados). Cubre el «EV-COMBINADOS» de los oráculos 1 y 7.
- **V1-ESPERAD** (evita el combate con +1 herida, sin moral, con ventana para el humano), **V2-TESTUDO** (activa Muro de Escudos, mitad del daño redondeando hacia abajo, solo defensor y solo con Muro), **V3-SUERTE** (esperanza exacta de impactos con el doble de dados y los n mejores, frente a la binomial), **V4-REPETIR** (se usa la 2ª tirada con los mismos dados que el generador produciría; solo una repetición entre impactar y herir; ventanas), **V5-PROFUNDIDAD** (media persecución con posibilidad de cargar, solo si el defensor huye o muere y solo para el atacante), **V6-APOYO** (disparos de apoyo antes del combate, solo con tirador a distancia), **V7-VIENTO** (desvío a unidad amiga a ≤1 UD elegida por el defensor, o se pierde), **V8-SINSORPRESAS**.
- Sin fallos del motor en esta ronda; todos los mutantes detectados. Límites en FUERA16 (dentro del oráculo): estricto «<1 UD» del viento, Suerte combinada con Profesionales, orden de dos disparos de apoyo, modificadores numéricos ya en oráculo 7.

## Oráculo 17 (2026-12-24): integridad del motor (`audit/oracle17.mjs`, `run_oracle17.mjs`, `mutate17.py`)
`node audit/run_oracle17.mjs` (≈7 min; `O17_QUICK=1` ≈1,3 min, lo usa la mutación) · `python3 -I audit/mutate17.py` (8/8 detectados). No comprueba una regla del libro sino lo que protege a todas.
- **N1-INVARIANTES** tras cada acción de 18 partidas (IA vs IA, humano con ventanas vs IA, 3 y 4 jugadores): ids únicos, números finitos, heridas < vida, enlaces coherentes (sin muertos ni duplicados, secciones = suma de lados), unidades dentro del tablero, turno y registro monótonos; más prueba dirigida de `addLink`. **N2-MAZO**: robo + descarte + manos = mazo. **N3-DECISIONES**: una acción que pide una decisión no deja efectos a medias; no hay ventanas sin fin; toda clave de decisión del motor (13) tiene ventana en `ui.js`. **N4-DESHACER**: restaurar la copia previa y repetir la acción da el mismo estado (incluidas acciones con dados). **N5-AZAR**: d6 uniforme (χ², 120 000 tiradas) y sin correlación entre semillas consecutivas. **N6-IA**: la IA no devuelve acciones rechazadas ni se queda sin acción.
- Resultado: sin fallos del motor (todas las comprobaciones pasan); sirve de red de seguridad para los cambios futuros. Límites en FUERA17.

## Oráculo 18 (2026-12-24): autoaprendizaje de la IA (`audit/oracle18.mjs`, `run_oracle18.mjs`, `mutate18.py`)
`node audit/run_oracle18.mjs` · mutación `python3 -I audit/mutate18.py` (17/17 detectados). Verifica la norma «las decisiones opcionales de la IA salen del autoaprendizaje».
- **L1-ASK-IA**: las 15 ventanas de decisión del motor tienen sustituto de IA con `pick`/`softIdx` y un peso W. **Fallos reales corregidos**: la IA elegía por orden fijo en el objetivo de la carga impetuosa (`imp`, el primero), el orden de varias cargas impetuosas (por id), el reparto de fuego extra a estructuras (`fire-extra`, siempre la más resistente) y la designación de comandante en jefe (`chief`, orden fijo); y la repetición de tirada usaba pesos constantes 1/1. Ahora salen de pesos nuevos (`impCost`, `impFirst`, `fireFocus`, `rrYes`/`rrNo`, `comboAlly`/`comboMain`) añadidos a `DEFAULT_W` (si no, el aprendizaje nunca los modificaba).
- **L2-PESOS**: toda clave `W.xxx` que lee el código está en `DEFAULT_W` y es finita y > 0. **L3-APRENDIZAJE / L4-ADAPTA**: se ejecuta el `learn`/`adaptW` real de `ui.js` (cotas [D/3, 3D], sin NaN, dirección, línea base 0,85/0,15, contadores, nivel fácil sin cambios). **L5-CABLEADO**: los pesos cambian de verdad Esperad, Ataque Combinado y repetir tirada. **L6-SELECCION**: `pick` y `softIdx` siguen sus fórmulas (χ² sobre 40 000 muestras).
- Límites (FUERA18, dentro del oráculo): calidad real del aprendizaje, perfil del rival (depende del DOM), pesos preentrenados no distribuidos, entrenamiento por torneo no incluido.

## Oráculo 19 (2026-12-24): partidas de varios jugadores (`audit/oracle19.mjs`, `run_oracle19.mjs`, `mutate19.py`)
`node audit/run_oracle19.mjs` (≈15 s) · mutación `python3 -I audit/mutate19.py` (20/20 detectados; en segundo plano, ≈10 min). Fuentes: libro pág. 10-11 (despliegue), 34 (regalo de cartas), 46-47 (4/6 y 3/5 jugadores).
- **Z1-ZONAS**: tablero 14 UD por 1000 puntos × 18; banda de 3 UD con 2 UD libres detrás y 8 UD entre ejércitos; los aliados se reparten el frente en tramos iguales sin huecos ni solapes (10 configuraciones: 2-6 jugadores, equipos 2+1, 3+3, todos contra todos); una unidad fuera de su tramo solo es válida si el tramo no tiene hueco.
- **Z2-ORDEN-DESPLIEGUE / T1-ORDEN-TURNOS**: empieza quien tiene más unidades, alternancia A1,B1,A2,B2, el último en colocar unidad pone primero su General, jugador inicial abre el orden y los turnos aliados van seguidos, mano inicial = Liderazgo.
- **G1-REGALO**: solo al final del turno, solo el jugador activo, solo a un aliado, una carta cada vez, total de cartas conservado, el estado no cambia si se rechaza; el aliado con exceso descarta hasta el Liderazgo al acabar su turno.
- **E1-ELIMINACION**: bando eliminado (unidades muertas, manos vacías, no se elimina dos veces, su turno no se abre ni avanza el contador, gana el último bando vivo, también con 2 bandos de 2 jugadores). **A1-AISLAMIENTO**: partidas completas de 3-4 jugadores sin pérdida de cartas ajenas (salvo Exploradores, máximo 1) ni jugadores eliminados actuando.
- Fallos reales del motor: ninguno. Falsos positivos del oráculo corregidos: desborde del despliegue cuando el tramo propio está lleno (diseño del motor), carta robada por Exploradores, comprobación de bando eliminado tras fin de partida.
- Límites (FUERA19, dentro del oráculo): reparto de puntos entre aliados (lo impone la pantalla de preparación), despliegue equidistante en todos contra todos, alternancia con más de 2 jugadores (decisión de diseño), reparto por tipo de unidad, número de regalos por turno, rendición parcial de un aliado.

## Oráculo 20 (2026-12-24): huida, unidades rotas y recuperación (`audit/oracle20.mjs`, `run_oracle20.mjs`, `mutate20.py`)
`node audit/run_oracle20.mjs` (≈2 s) · mutación `python3 -I audit/mutate20.py` (27/27 detectados). Fuentes: libro pág. 12-13 (activar rotas), 26-27 (moral y movimiento de huida), 31-34 (huida en combate, fase de huida, arrollo por elefantes), 41 (unidad rota).
- **F1-INICIO / F2-BORDE / F4-ARTILLERIA**: al huir se quitan formación y secciones, se conservan heridas y marcadores, el movimiento es inmediato y completo hacia la retaguardia (orientada a ella), sin lateral si no hay obstáculos; salir parcial o totalmente del campo elimina; balistas, onagros y scorpiones se destruyen.
- **F3-ATRAVESAR**: las amigas sin formación especial se atraviesan y quedan rotas (si ya estaban rotas o huyendo no cambian); rivales y formaciones especiales no se atraviesan; nunca se acaba encima de otra unidad.
- **F5-RECUPERA**: chequeo de moral con 5400 tiradas (1 siempre éxito, supera con dado ≤ moral; −1 por herida y −1 por rota/huida, sin penalización adicional); al recuperar queda en su sitio con heridas y marcadores.
- **F6-FASE**: solo las que huían en turnos anteriores, un chequeo cada una, las que fallan avanzan el movimiento completo; **orden elegido por el jugador activo** (ventana `fleeOrder` para el humano, pesos `fleeFirst` para la IA). **F7-BLOQUEADA**: trabada y bloqueada no se mueve ni gira. **F8-ELEFANTE**: arrollo sin réplica, línea recta, lo atravesado queda roto. **F9-ACTIVAR-ROTA**: ventana opcional del chequeo, movimiento reducido y sin carga; trabada no chequea.
- **Fallos reales corregidos**: (1) el orden de la fase de huida no lo elegía el jugador (libro: «en el orden elegido por el jugador activo»): ahora ventana para el humano y pesos aprendibles para la IA; (2) una unidad en huida se desviaba lateralmente por una amiga corriente en su camino (el libro: se atraviesa o se detiene antes del contacto; solo rivales y formaciones especiales obligan a desviarse); (3) las amigas atravesadas se calculaban sobre una línea diagonal y no sobre la trayectoria real (lateral y luego recto), de modo que se rompían amigas en formación especial que no se habían tocado.
- Límites (FUERA20, dentro del oráculo): camino más corto con obstáculos, número exacto de dados del arrollo, sacrificio de elefantes al igualar la moral, huida voluntaria (oráculos 1/17), puerta de ciudad y habilidades especiales de General, radio de influencia.

## Oráculo 21 (2026-12-24): movimiento y maniobras (`audit/oracle21.mjs`, `run_oracle21.mjs`, `mutate21.py`)
`node audit/run_oracle21.mjs` (≈15 s) · mutación `python3 -I audit/mutate21.py` (20/20 detectados). Fuentes: libro pág. 12-17 (fase de movimiento, tipos de movimiento, maniobras) y 36-38 (formaciones, Hostigadores, Maniobrables).
- **M1-PRESUPUESTO / M2-GIRO**: normal = factor, reducido = mitad (hostigadores todo el factor), forzada = el doble y solo si ya excede el normal; avance recto exacto; cada giro de hasta 90º cuesta 1 UD y es un pivote sobre una esquina; 508 poses comprobadas.
- **M3-ZIGZAG**: varios giros siempre en el mismo sentido (también encadenando movimientos de la misma activación; la marca se borra al empezar el turno). **Fallo real corregido**: el motor permitía girar a un lado y luego al contrario (el libro prohíbe el zigzagueo); ahora `turnSign` filtra las opciones (turn.js).
- **M4-FORZADA / M5-REDUCIDO / M6-TODAS-DIRECCIONES / M7-GIRO-LIBRE / M8-CUADRO**: la forzada se anuncia antes de mover, sin formación especial, no carga ni dispara; formar obliga a reducido salvo Punta, Hostigadores y Maniobrables, y el reducido no carga salvo Muro/Falange; todas direcciones sin cargar; giro libre 360º (hostigadores 1 UD, romboidales gratis una vez); el cuadro no se mueve.
- **M9-SOLAPE / M10-HOSTIGADORES / M11-ATRAVESAR / M12-FASES**: 17 288 opciones sin solape ni salida del campo; hostigadores no cargan tras disparar y su fase usa el resto; rivales, formaciones especiales, trabadas y elefantes en huida no se atraviesan; atravesar rompe; solo activas, en movimiento/hostigadores, nunca en huida.
- Falsos positivos del oráculo corregidos: posición inicial demasiado atrás para la forzada de caballería, referencias de unidad tras `apply` (el motor reconstruye el estado), signo del giro de 180º.
- Límites (FUERA21, dentro del oráculo): giro sobre esquinas traseras y poses continuas (el motor discretiza), terreno/fortalezas (oráculos 1/12/13/15), cartas de Acción (7), redondeo a 0,5 UD de hostigadores solo observable con costes de terreno (mutante equivalente), moral por forzada.

## Oráculo 22 (2026-12-24): ataque a distancia (`audit/oracle22.mjs`, `run_oracle22.mjs`, `mutate22.py`)
`node audit/run_oracle22.mjs` (≈30 s) · mutación `python3 -I audit/mutate22.py` (todos detectados; en segundo plano). Fuentes: libro pág. 7, 25-28 y 48 y la tabla «Resumen de Modificadores» (pág. 52, leída de la imagen).
- **S1-ELEGIBILIDAD**: fase, jugador activo, unidad activada, una sola vez, tirador/objetivo trabados, huida, movimiento normal/reducido/forzado, hostigadores, balistas tras mover, tras cargar, objetivo muerto/aliado (20 casos).
- **S2-ALCANCE / S3-ARCO / S5-LADO** (700 configuraciones aleatorias con geometría propia): alcance medido desde el centro del borde frontal hasta la parte más cercana, ≤ alcance, corta ≤ mitad, secciones ampliadas del objetivo, 180º frontales y lado de impacto (flanco −1, retaguardia −2, esquina y empate para el defensor).
- **S4-LDV**: cualquier unidad (amiga o enemiga) en la línea → −1/−1 una sola vez, aunque haya dos; fuera de la línea no penaliza. **S6/S7-DADOS Y MODIFICADORES**: 4 dados a corta y 2 a larga, impacto con d+A > D1, 6 siempre, 1 nunca, heridas con los impactos; −1 por cada 3 heridas, oficial, LdV, cuadro, muro, héroe, flanco, retaguardia, forzada, huida (cada tirada comprobada en el registro). **S8-CONSECUENCIAS**: heridas acumuladas, eliminación sin chequeo, moral = moral − heridas − rota − lado − forzada/huida − oficial + héroe, 1 siempre éxito, rota→huida, la unidad en huida no repite chequeo. **S9-UNA-VEZ**.
- **Fallo real corregido**: la línea de visión exigía que el punto más cercano del objetivo estuviera en la mitad frontal; el libro dice «a cualquier parte de la unidad enemiga» y ahora basta con que alguna parte esté en los 180º frontales (un objetivo casi a un lado del tirador, con parte por delante, antes no se podía disparar).
- Falsos positivos del oráculo corregidos: semiplano frontal por el centro de la carta (no por el borde), unidad en huida sin chequeo adicional, forzada + retaguardia sin acumular, héroe en la moral.
- Mutantes equivalentes descartados: las penalizaciones de forzada/huida se aplican por dos caminos (core y combat), se mutan juntos. Límites en FUERA22 (dentro del oráculo).

## Oráculo 23 (2026-12-24): unidades trabadas en combate (`audit/oracle23.mjs`, `run_oracle23.mjs`, `mutate23.py`)
`node audit/run_oracle23.mjs` (≈20 s) · mutación `python3 -I audit/mutate23.py` (22/22 detectados). Fuentes: libro pág. 19-25 (envolver, activar trabadas, reducir ampliada, recolocar, replegarse, retirarse).
- **R1-RETIRADA**: ataque de oportunidad sin réplica con tantos dados como secciones enemigas en contacto, uno por enemigo, sin eventos, valores de carta contra carta, chequeo de moral tras las heridas, eliminación, desenganche, bloqueada no puede. **R2-REPLIEGUE**: frente en contacto y no bloqueada, hasta la mitad del movimiento hacia atrás sin giros ni atravesar, sin ataque de oportunidad, el dueño del enemigo decide (mantener: se retiran secciones de ambos; seguir: mismo vector, y si su movimiento no llega queda a la diferencia, ejemplo del libro 2,5 − 2 = 0,5 UD). **R3-ACORTAR**: un dado por marcador retirado en contacto, sin eventos ni moral, trabada no amplía. **R4-RECOLOCAR**, **R5-ENVOLVER**, **R6-PROHIBIDO**, **R7-OBLIGADAS**.
- **Fallos reales corregidos** (3): (1) la **recolocación 90º/180º no se ofrecía a la unidad atacada por el flanco o la retaguardia** (el motor la trataba como «bloqueada»), que es justo el caso de los ejemplos del libro (p.22-23); ahora solo exige espacio libre; (2) la **recolocación de 180º** movía la carta a otro sitio: el libro dice «la misma posición, simplemente cambiando su orientación»; ahora gira sobre su centro e invierte los lados de contacto; (3) **tras retirarse** el movimiento quedaba todo reducido y sin posibilidad de avanzar; el libro (p.25) dice que queda desenganchada y que solo el movimiento hacia atrás es reducido (Hostigadores, completo); sin cargar en esa activación (decisión de diseño documentada). Además el **repliegue** ofrecía solo la mitad exacta y el libro dice «hasta la mitad»: ahora cualquier distancia a pasos de 0,5 UD. Los ataques gratuitos registran dados y tiradas para auditarlos.
- Falsos positivos del oráculo corregidos: acortar quita un marcador cada vez, envolver necesita un escenario con la carta desplazada. Mutantes equivalentes descartados (defensa doble: `frontalOnly`/`isBlocked`, tope de ampliar y sección libre implícita en la geometría). Límites en FUERA23.

## Oráculo 24 — combate cuerpo a cuerpo (audit/oracle24.mjs, run_oracle24.mjs, mutate24.py)
Modelo propio e independiente del combate (libro p.29-34 y tabla p.52): dados (secciones en contacto), impacto/herida con 6 y 1, modificadores (heridas/3, oficial, rota, flanco, retaguardia, otros enemigos, héroe, Muro, marcha forzada, secciones ampliadas), daño simultáneo y eliminación, chequeo de moral (más heridas, empate ambos, ninguna nadie; sin chequeo si hay eliminada), combates prioritarios (Falange, Embestir, Punta) con réplica, y orden de varios combates. ~630 combates con tiradas del registro recalculadas.
Resultado: 0 violaciones, motor sin cambios. Mutación 12/12. Límites en FUERA24 dentro del oráculo (terreno, eventos, habilidades de tirada, huida/arrollo, combinados).

## Oráculo 25 — la carga (audit/oracle25.mjs, run_oracle25.mjs, mutate25.py)
Geometría propia (SAT, secciones, casillas) para cada opción de carga ofrecida (~1900) y su ejecución: C1 prohibiciones (rota reducida, huida, forzada, ya cargó, disparó; Falange/Muro sí con movimiento reducido), C2 coste (giros de 90º + avance ≤ movimiento), C3 pose (campo, sin solapes), C4 contacto (encarado, secciones y casillas), C5 envolver, C6 ejecución, C7 cargas sobre secciones ampliadas, C8 alcance.
Fallo real corregido: cargar por un lado sobre secciones ampliadas no eliminaba marcadores ni herida (claves left/right en vez de l/r, js/turn.js). Mutación 17/17 (inBoard equivalente documentado en FUERA25). Regresión completa, sondas 108/0, oráculos 7-24, test/audit y camp sin fallos.

## Oráculo 26 — fin de turno, mazo, niebla de guerra y flancos protegidos (audit/oracle26.mjs, run_oracle26.mjs, mutate26.py)
Modelo propio de la fase de fin de turno (libro pág. 35): robar 1 con alguna orden (Traianus +1), sin orden robar 3 o descartar k y robar k+1, límite de mano por liderazgo con descarte elegido, barajado del descarte al agotar el mazo (conservación de cartas), regalo solo a aliados y solo al final, paso de turno y desactivación. ~900 estados (3 generales × órdenes × manos × mazos). Niebla de guerra (distancia mínima entre cartas, revelado permanente) y flancos protegidos (+1 de moral por flanco).
Resultado: 0 violaciones, motor sin cambios. Mutación 18/18 (tras añadir unidades activadas en la prueba). Límites en FUERA26.

## Oráculo 27 — formaciones especiales (audit/oracle27.mjs, run_oracle27.mjs, mutate27.py)
Para las ~130 cartas del juego: formaciones y Bravura ofrecidas = las de la carta (G1), requisitos (no trabada, no en huida, no repetir, tras movimiento normal solo Maniobrables/Hostigadores/Punta/Romboidales) (G2), movimiento reducido, carga, sin disparo y Cuadro inmóvil (G3), ampliar/acortar (G4), Bravura ±1/±1 sin consumir movimiento incluso trabada (G5), Punta de flecha (bonus solo al cargar y se pierde tras el primer combate) (G6), Muro, Falange y Cuadro (G7).
Resultado: 0 violaciones, motor sin cambios; mutación 22/22 (un mutante equivalente «en huida con formación» descartado: las unidades en huida no tienen opciones). Límites en FUERA27.

## Oráculo 28 — accidentes del terreno (audit/oracle28.mjs, run_oracle28.mjs, mutate28.py)
Terrenos y fortalezas pág. 5-8, con geometría exacta (SAT): lagos/montañas infranqueables (W1), coste doble del tramo dentro del bosque y de subir a la colina, sin penalización en lo alto ni al bajar, Montaraces/Montañeses exentos (W2/W3), cobertura +1/+1 con el centro en el bosque (W4), altura +1/+1 A (W5), LdV por bosque (>1 UD) y montaña (W6).
Fallo real corregido: `touches()` (js/terrain.js) decidía el contacto con 9 puntos de muestreo; un vértice de lago/montaña podía entrar en una carta girada sin tocar ningún punto y la unidad acababa hasta 0,3 UD dentro. Ahora combina el muestreo con la intersección exacta. Mutación 16/16; regresión completa, sondas 108/0, oráculos 6-27, 17 rápido, audit y camp sin fallos. Límites en FUERA28.

## Oráculo 29 — defensas de campo (zanjas, barricadas, abrojos)
audit/oracle29.mjs (+ run_oracle29.mjs, mutate29.py 12/13, 1 equivalente documentado). IDs: D1-ATRAVESAR, D2-DEFENSA, D3-ABROJOS-MOV, D4-ABROJOS-DAÑO, D5-ARTILLERIA, D6-RETIRAR-ABROJOS.
Fallos reales corregidos: (1) `moveFactor`/`u.crossed` solo miraban la pose inicial y final: una zanja/barricada fina saltada entre ambas no costaba el doble ni quitaba Embestir; ahora `crossesDefense` barre el recorrido (js/terrain.js, js/turn.js). (2) `sweepOK` no impedía a la artillería pasar por zanjas/barricadas/abrojos a mitad de recorrido (js/moves.js).
Límites (FUERA29, dentro del oráculo): eventos en cruce, combate tras la carga, villas/fortalezas, bordes de franjas de abrojos, giros con pivote, guardia una vez por turno (mutante equivalente).

## Oráculo 30 — villas
audit/oracle30.mjs (+ run_oracle30.mjs, mutate30.py 9/9). IDs: V1-ENTRAR-SALIR, V2-DEFENSA, V3-UNA-UNIDAD, V4-HUECO-PASO, V5-ENEMIGOS-CONTACTO.
Fallo real corregido: entrar o salir de una villa (centro dentro) se trataba solo como terreno difícil; el libro (terrenos p.11) exige movimiento limitado (coste ×2, sin sumar terreno difícil); atravesar sin ocupar sigue siendo terreno difícil en el tramo dentro (js/terrain.js: `villaCenter`, `moveFactor`, `difficultLen`). Oráculo 1 (MOV-COSTE-TERRENO) actualizado con la misma regla.
Límites (FUERA30, dentro del oráculo): derrumbe/incendio, sin flancos (indirecto), bordes de ocupación (<0,15 UD), LdV, unidades ocultas, pivote.

## Oráculo 31 — generales
audit/oracle31.mjs (+ run_oracle31.mjs, mutate31.py 11/13, 2 equivalentes documentados). IDs: GN-CHIEF, GN-LIDERAZGO, GN-MORAL, GN-RADIO, GN-ESTADO, GN-PUNTOS, GN-MANO, GN-FIN.
Fallo real corregido: con «Varios generales» (p.44) la partida por muerte del general debe terminar cuando todos los generales mueren o huyen (al menos uno muerto); el motor solo contaba muertes. Nuevo `genFallen`/`genFlightEnds` en js/combat.js (la huida de un único general no termina la partida).
Límites (FUERA31, dentro del oráculo): moral de la unidad del propio general (ambigüedad del radio), varias facciones con un general cada una, habilidades por general (oráculos 6-8), reasignación (7, 17), aliados (19), mutantes equivalentes.

## Oráculo 32 — crear el ejército y despliegue
audit/oracle32.mjs (+ run_oracle32.mjs, mutate32.py 9/9). IDs: DP-ZONA, DP-ORDEN, DP-GENERAL, DP-EJERCITO, DP-MANO.
Fallos reales corregidos: (1) `deployValid` aceptaba cartas con el centro a 0,4 UD del borde de la zona, de modo que la carta sobresalía hasta ~0,6 UD fuera de los primeros 3 UD (libro p.11: «en los primeros 15 cm»); ahora la carta entera (según su ángulo) debe estar dentro de la zona (js/turn.js); la prueba de Shimon (scen6) se ajustó a la carta entera dentro de la zona ampliada 1 UD. (2) `autoArmy` podía poner 2 copias de una carta con 1 sola copia (`copies`); ahora el tope es min(copias, …) (js/core.js).
Límites (FUERA32, dentro del oráculo): reglas de ejército de escenario/campaña (oráculos 9-10), despliegues históricos/reservas/fortalezas (9, 12, 13), quién empieza (aleatorio), general novato, formaciones al descubrir, complementarias.

## Oráculo 33 — reglas opcionales (libro p.44–46)
IDs: OP-SIEMPRE (general siempre activado: activa la unidad del general y +1 activación extra solo con la habilidad), OP-SINEVENTOS (sin robar/descartar eventos), OP-VIS (visibilidad limitada: alcance máx. 6, −1 al ataque a distancia > 2), OP-DROMEDARIOS (chequeo de moral obligatorio y −1 solo para caballería/carros frente a camellos; no elefantes, camellos ni infantería; prueba diferencial on/off con la misma semilla), OP-REFORZ (+2 vidas por carta y umbral de muerte).
Resultado: 0 violaciones, 0 fallos del motor. Mutación 13/13 detectados (mutate33.py).
Falso positivo del oráculo 5 corregido (H3-PESO-MUERTO no reconocía alias de pesos Wo/Wf/etc.); ahora reconoce cualquier alias `W*`. Reejecutados oráculos 5 y 9: sin violaciones.
FUERA33 (dentro del oráculo): combinaciones de varias opciones a la vez, opción «siempre activado» con generales múltiples, e interfaz (popups) de las opciones.
No verificado: `test/audit.mjs 12 2000` excede 590 s en este entorno (se usó 3 2000).

## Oráculo 34 — estadístico del azar
Hueco cubierto: los oráculos 1–33 comparan las tiradas del registro con el libro, pero no miden que el azar sea correcto. Este mide, con miles de muestras en corriente continua de partida y umbrales ~5·10⁻⁴: ST-D6 (uniformidad e independencia por pares de dados de impacto, herida y moral), ST-IMPACTO / ST-HERIDA (frecuencia por dado = teoría del libro, 6 siempre, 1 nunca, con defensa −1 sin oficial), ST-MORAL (P(superar) = máx(1/6, m/6) por valor de moral 0..6, 4770 chequeos), ST-SEMILLA (determinismo en 400 disparos, semillas distintas ⇒ resultados y mazos distintos, primera carta uniforme), ST-MAZO (cada ciclo es una permutación completa, reparto carta×posición uniforme desde orden fijo, adyacencias).
Resultado: 0 violaciones, sin fallo del motor. Mutación 15/15 (mutate34.py).
FUERA34 (dentro del oráculo): no mide sesgos < ~3–4σ, ni cuerpo a cuerpo/persecución con la misma función d6, ni modificadores de eventos/generales, ni calidad criptográfica del generador.

### Oráculo 34 — ampliación (límites cubiertos dentro del oráculo)
Se pidió «exactitud del 100 %» sobre los límites FUERA34 iniciales y se incorporaron al propio oráculo:
- ST-SESGO: 3·10⁶ dados directos del generador (uniformidad, pares, ternas, huecos entre sextos, rachas, autocorrelación retardos 1-8, bits bajos, 256 cubos), 4·10⁵ semillas consecutivas y de paso 7919, periodo máximo (incremento impar) y ausencia de ciclo corto en 4·10⁶ pasos.
- ST-MELEE: impactos, heridas y moral en cuerpo a cuerpo con ley exacta (plano, Profesionales, Mortal, ataque a unidad en huida −2/−2, Precisión no duplica en melee).
- ST-HABILIDAD: disparo con Profesionales y Precisión (6 doble en la herida).
- ST-RECUPERA: recuperación en huida (recoverFlee) frente a la moral del libro (moral − heridas − 1).
- ST-GENERAL: Aníbal (repetir moral una vez por turno) y Filipo V (ignorar el primer fallo): 1ª y 2ª comprobación del turno con probabilidad exacta.
- ST-FUENTES: ningún módulo del motor usa Math.random/crypto/reloj fuera del generador sembrado.
Resultado: 0 violaciones; mutación 24/25 (1 equivalente documentado). Sin fallo del motor.
Límites que siguen dentro del oráculo (FUERA34): sesgos < ~0,2 pp indemostrables con muestra finita, generador no criptográfico (sin TestU01), eventos con efecto en dados (oráculo 7), generales con repetición de decisión (Ganna, Agesilao: decisión de jugador/IA), geometría de arrollamiento de elefantes y combinaciones de modificadores deterministas.

## Oráculo 35 — repeticiones de tirada y decisiones del humano
IDs: RR-INFO (el aviso que ve el humano muestra n, impactos, tiradas, ataque y defensa correctos, también en heridas y disparo), RR-GANNA (repetir toda la tirada: una vez por turno, rechazar no la gasta, tras gastarla en impactos no se ofrece en heridas, ley exacta por enumeración de las 6ⁿ tiradas con la política «repetir si ≤1 impacto» y heridas con repetición), RR-AGESILAO (repetir un dado: el primer dado fallado, nunca con todos acertados, solo ese dado cambia, una vez por turno entre impactos y heridas, ley exacta), RR-UNA-VEZ (turno actual/anterior, marca de gasto), RR-DISPARO (general tirador), generales en huida/derribados sin habilidad y unidades que no son general sin oferta.
Resultado: 0 violaciones, sin fallo del motor. Mutación 10/11 (1 equivalente documentado en FUERA35).

## Oráculo 36 — elefantes (huida, arrollo, combate contra el elefante, muerte voluntaria)
Cubre el límite del oráculo 20 («el motor calcula con su propia geometría los dados del arrollo»): ahora se calcula con geometría propia (SAT, franjas de 0,5 UD).
IDs: EL-RECTO (trayectoria recta hacia la retaguardia, orientado a ella, ≤ su movimiento), EL-PARADA (se detiene en el punto exacto previo al contacto si no puede atravesar totalmente), EL-ARROLLADAS (una vez cada unidad atravesada, de cualquier bando, estado y formación; ninguna fuera de la trayectoria), EL-SECCIONES (dados = secciones del elefante que atraviesan la unidad, alineadas en franjas de 0,5), EL-ROTA / EL-HUIDA-SEGUIDA / EL-SIN-REPLICA / EL-SIN-EVENTOS, EL-BORDE (muere si sale del campo), EL-STAND (popup «combatir al elefante»: quién lo recibe, parada exacta, dados = secciones en contacto, sin más arrollos), EL-MATAR (la opción de matar a los elefantes solo si el chequeo iguala exactamente la moral y solo con elefantes).
**Fallos reales del motor corregidos (js/combat.js, trample):**
1. Si el elefante no podía atravesar ninguna unidad y se detenía antes del contacto, el motor abandonaba el arrollo y hacía la huida genérica (rodeando por los lados y avanzando el movimiento completo) en vez de detenerse en el punto previo al contacto.
2. La parada se cuantizaba a una rejilla de 0,25 UD (hasta 0,25 UD antes del contacto): ahora malla de 0,05 y afinado por bisección.
3. Dados del arrollo: se calculaban por anchura proyectada (⌈ancho/0,5⌉) y no por las franjas fijas de 0,5 UD que el elefante atraviesa; ahora por alineación.
4. Combate contra el elefante: mínimo forzado de 2 dados y secciones de la proyección completa; ahora, secciones del elefante en contacto en el punto de parada (mínimo 1).
Regresión completa limpia, probes 108/0. Mutación 14/14 (con «matar: no con elefantes» tras ampliar el oráculo a unidades que no son elefantes).

## Oráculo 37 — arranque de la partida y flujo de cartas de Acción (`audit/oracle37.mjs`, `run_oracle37.mjs`, `mutate37.py`)
`node audit/run_oracle37.mjs` (~1 min). Cubre lo que los FUERA anteriores dejaban («quién empieza el primer turno es aleatorio: solo indirectamente»; fin de turno sin contrastar con p. 35).
IDs: SE-MANO (mano inicial = Liderazgo del General, 46 generales × 2 asientos; sin repetidas; mazo conservado), SE-DESPLIEGUE (empieza quien tiene más cartas de Unidad; empate sorteado por igual, z ≤ 4,5), SE-DESPLIEGUE-SEQ y SE-GENERAL-ORDEN (colocación una a una y alternada; si uno acaba coloca el otro el resto; quien colocó la última carta coloca primero al General), SE-INICIAL (1d6 + Liderazgo replicado con `core.d6` sobre una copia del estado; empate repite; turno 1 y fase de activación) y SE-INICIAL-LEY (ley exacta P(a>b)/(1−P(a=b)) para 5 pares de Liderazgo, 4000 semillas cada uno), SE-LIDERAZGO (−1 con General caído, mínimo 1), SE-FIN (con orden: roba 1; sin orden: robar 3 o descartar k y robar k+1; el exceso sobre el Liderazgo se descarta; +1 de la carta de Trajano), SE-EXCESO (el exceso descartado es el elegido y solo ese), SE-COORD, SE-MAZO / SE-MAZO-FIN / SE-MAZO-BARAJA (conservación; al agotarse el mazo se baraja el descarte, una vez, y de verdad), SE-ILEGAL / SE-ILEGAL-ATOMICA (índices duplicados, negativos o fuera de la mano, modo inventado), SE-IA (las decisiones de descarte del fin de turno leen pesos aprendibles), SE-UI (ventanas del humano presentes).
**Fallos reales corregidos:**
1. `endTurn` (js/turn.js) aceptaba elecciones inválidas: un índice fuera de la mano fabricaba cartas `undefined` en el descarte y cartas repetidas, un descarte duplicado robaba de más, y un modo inventado robaba 3. Ahora se rechazan (índices enteros, distintos y dentro de la mano) y, si el rechazo llega tras robar, se restaura mano, mazo, descarte, barajados y semilla.
2. IA (js/ai.js, `actionEnd`): el descarte del fin de turno usaba umbrales fijos (valor < 1,4; mínimo 2 cartas) y descartaba siempre las peores. Ahora vienen de pesos de autoaprendizaje nuevos (`discThr`, `discN`, `discSharp`) y las cartas se eligen por muestreo ponderado.
Mutación 22/22 (dos mutantes sobrevivieron al principio —«modo inventado aceptado» y «fin de mazo sin barajar»— y obligaron a ampliar el oráculo con esas comprobaciones).
Límites dentro del oráculo (`FUERA37`): turnos y despliegue de 3-6 jugadores (oráculo 19), carta concreta robada (el libro no fija el orden), regalo de cartas entre aliados, ventanas de interfaz solo por texto, fin de partida por agotamiento del mazo (oráculos 9, 10, 13), efectos completos de las cartas de mano (oráculo 7), cfg.first y fortaleza (se comprueba que se respeta).
