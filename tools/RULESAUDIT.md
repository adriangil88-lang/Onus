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

## Sin verificar / cobertura parcial
Terreno, fortalezas, escenarios de campaña, formaciones, eventos salvo 9 modelados, eventos de mano, unidades con habilidades especiales (omitidas en checks exactos). Mutante «otros enemigos por atacante» NO detectado: casi no hay combates con ≥3 atacantes; pendiente una sonda dedicada. Ruptura −1/−1 en fuego: el oráculo acepta el criterio del motor (p.32 vs p.52).

## Rendimiento
SLOW 0. ~4 s por partida del oráculo.
