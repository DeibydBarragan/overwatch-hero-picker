# Cómo funciona el ranking

Una puntuación mide compatibilidad táctica. Por ejemplo, 80 puntos no implican un 80 % de probabilidades de ganar.

## Composición y candidatos

La configuración `slots` define una plaza Tank en 5v5 y dos en 6v6, más dos DPS y dos Support en ambos casos. El lado aliado descuenta el puesto del usuario. Cada posición se identifica por rol e índice para conservar selecciones compatibles al cambiar formato. La variante 6v6 representa composición fija 2-2-2.

El motor considera héroes del rol elegido y excluye baneos, indisponibles y elecciones aliadas. El ranking se limita a favoritos. En empates, el principal tiene prioridad y después se respeta el orden personal. Se sugieren hasta tres alternativas si superan en al menos diez puntos al favorito mejor clasificado. Sin favoritos disponibles no hay ranking.

## Enfrentamientos

Al cargar, `pairs.ts` construye dos matrices de 55 por 55, una para enemigos y otra para aliados. Las reglas explícitas tienen prioridad. En los demás cruces se suman ventajas por rasgos y se restan las inversas, con un máximo de 40 puntos de diferencia respecto de la referencia neutral de 50. Un empate entre rasgos produce 50. La explicación destaca el motivo de mayor peso de la parte favorecida. Estas comparaciones son hipótesis de diseño y no observaciones de duelos.

La amenaza individual aumenta si el cruce es desfavorable. El multiplicador base es 1,45 para Tank frente a Tank, 1,4 para Support frente a Dive, 1,15 para DPS frente a Support y 1 en otros casos. Este valor se multiplica por `1 + max(0, 50 - cruce) / 38`. La media ponderada se normaliza por la suma de amenazas conocidas.

```text
counters = 0,70 × media ponderada + 0,30 × mínimo
           − 4 × max(0, cantidad de cruces inferiores a 35 − 1)
```

Un enemigo conocido utiliza su valor íntegro. Una posición vacía no añade un cruce neutro. La penalización adicional modela la presencia simultánea de varios counters.

El motor distingue el fuego frontal interceptable mediante una lista explícita en `interactions.ts`. Un héroe puede tener más de un tipo de ataque. Los cruces específicos prevalecen sobre los rasgos generales. La matriz diferencia ambas fuentes al pulsar una celda.

`composition.ts` detecta tendencia con dos o más héroes conocidos y mayoría estricta. En ausencia de mayoría se indica una mezcla de estilos. Las variantes consideran altura, distancia y aceleración. El grupo añade hasta ±10 puntos a Counters por amenazas simultáneas. Por ejemplo, dos iniciadores de Dive perjudican a un héroe inmóvil, con una penalización menor si dispone de control. Un apoyo móvil no cuenta como segundo iniciador. Las alertas colectivas tienen en cuenta al candidato y los aliados identificados y no restan puntos por huecos vacíos.

La matriz mide el impacto marginal de un rival recalculando Counters sin ese rival y restando el resultado al valor con todos los enemigos conocidos. Se recalculan amenaza, mínimo, penalización y presión contextual. Las diferencias individuales no son aditivas. Cuando solo se conoce un enemigo no hay grupo de comparación.

## Mapa y sinergia

Cada mapa tiene nueve características ordinales y tres afinidades de estilo, de 1 a 5. El valor base de mapa es 16. Se añade seis veces la afinidad de estilo, tres veces el ajuste de alcance, cuatro veces la afinidad de terreno y dos veces el ajuste de altura. Brawl favorece interiores y pasos estrechos, Poke combina apertura y cobertura, y Dive considera flancos y rotaciones. También cuentan movilidad o cobertura, control del paso, lado y fase. Las fases aplican preferencias generales, sin presuponer la geometría de una ubicación concreta.

En 5v5, si hay una fila oficial del mapa, se suma `0,45 × (victorias porcentuales − 50)`, limitado a ±4 puntos de mapa. No se imputan valores a un mapa sin datos. La tabla de 6v6 es independiente y está vacía en esta versión.

La sinergia parte de 53, incorpora combos o reglas complementarias, coincidencia de estilo y complementariedad de apoyos. Una mezcla de estilos no resta puntos. Para el tanque compañero se usa peso 2, para el tanque de un DPS o Support 1,4 y para el segundo Support de un Support 1,5. El resultado es la media ponderada de las parejas conocidas.

## Ponderación final

| Rol | Formato | Counters | Mapa | Sinergia |
| --- | --- | ---: | ---: | ---: |
| Tank | 5v5 | 60 | 30 | 10 |
| Tank | 6v6 | 40 | 30 | 30 |
| DPS | 5v5 | 45 | 40 | 15 |
| DPS | 6v6 | 45 | 30 | 25 |
| Support | 5v5 | 35 | 25 | 40 |
| Support | 6v6 | 35 | 25 | 40 |

Solo se suman factores conocidos con peso positivo. Se divide su suma ponderada por la suma de sus pesos. Por ejemplo, en Tank 5v5 con counters 80, mapa 60 y aliados desconocidos, el resultado previo al dominio es (60 × 80 + 30 × 60) / 90 = 73,33. Los valores de desglose pueden diferir en un punto por redondeo.

El dominio opcional se mezcla después, entre 0 y 40 %. Si algún cruce cae por debajo de 25, se limita a 8 %. Si faltan todos los factores activos, se utiliza únicamente el dominio cuando está habilitado con influencia positiva. En otro caso se muestran 50 puntos de referencia con confianza baja. Todas las puntuaciones se redondean y acotan a 0–100.

## Cambio de héroe

El héroe actual se evalúa con los mismos pesos que los favoritos, aunque no forme parte del ranking. La diferencia se calcula respecto a su puntuación final. Sin información táctica activa, el dominio por sí solo no dispara un cambio. Un margen inferior a siete puntos aconseja mantener. El umbral de cambio es `7 + redondear(carga / 10)`. Si se alcanzan siete puntos pero no ese umbral, la aplicación aconseja esperar y reevaluar. La carga y el umbral son una ayuda de decisión, independiente de las reglas de transferencia de definitiva del juego. La carga no altera el orden del ranking.

## Confianza y consejos

La cobertura suma hasta 40 puntos por los enemigos y 28 por los aliados, según su fracción conocida en el formato elegido. El mapa aporta 22, una fila oficial aporta 5 y una muestra publicada aportaría hasta 5 adicionales. Se descuenta un punto por cada cinco días desde la revisión, hasta 20. Con menos de 40 la confianza es baja, desde 40 media y desde 78 alta. Sin factores efectivos es baja. Es una medida heurística de información disponible y no un intervalo estadístico.

El plan utiliza el perfil del héroe y su rol. Las rutas dependen de las características del terreno y del lado. Los objetivos combinan ventaja de cruce y prioridad de apoyos. Las amenazas hipotéticas se expresan como condicionales y no entran en la puntuación. Los consejos de recarga describen ventanas después de usar una habilidad. No hay cronómetros ni duraciones inferidas.
