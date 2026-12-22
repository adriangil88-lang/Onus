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

## Sin verificar (lo que sigue fuera del oráculo)
- Fortaleza: asalto completo (escalada por niveles, arietes, torres de asedio, fuego, derrumbes, daño colateral, abrojos) y combate desde torre/atalaya; solo se verifica el disparo a unidades en muralla y las piedras.
- Eventos con decisión o efecto compuesto (Emboscada, Jabalinas, Héroes, Veteranos, Sin cuartel, Sin sorpresas, Repetir tirada, Suerte, Perros de guerra…): solo los numéricos están en sondas.
- Terreno de movimiento (coste doble, giros, movimiento limitado), puentes y abrojos, niebla/visibilidad/flancos protegidos.
- Escenarios: solo las cifras de las campañas II Púnica e Hispania (el resto del libro de campañas no tiene texto utilizable: OCR dañado; págs. Betis y Guadalquivir ausentes; Cartagena premio romano e Ilipa liderazgo ilegibles).
- Habilidades de General con efecto especial (fx): el oráculo las omite en el cálculo exacto.
- La definición de «montada» es por nombre de carta (el libro no da lista).

## Rendimiento
SLOW 0. ~4–8 s por partida del oráculo; las sondas tardan ~20 s.
