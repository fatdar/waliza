# Enzima 3D — Campaña de catálisis

Juego educativo en español sobre enzimas. La campaña contiene tres misiones encadenadas: recuperar el sitio activo, vencer a un inhibidor competitivo y evitar la desnaturalización térmica. En cada nivel el jugador ajusta pH, temperatura, sustrato e inhibidor; los objetivos se marcan en vivo, el botón de comprobación valida el estado real de la simulación y las victorias otorgan XP para desbloquear el siguiente reto.

La escena molecular Three.js presenta una enzima 3D deformable, sustrato animado, inhibidor y productos. Una lectura de velocidad relativa, curva de Michaelis–Menten y explicación breve conectan los resultados con la biología.

## Ejecución

El proyecto es estático y no requiere compilación. Desde la carpeta raíz puede servirse con `python3 -m http.server 3000 --bind 0.0.0.0`. Abre la página en un navegador moderno con WebGL y acceso a jsDelivr y Google Fonts. Mueve los cuatro controles hasta cumplir los objetivos de la misión y pulsa **Comprobar misión**; tras la victoria, pulsa **Siguiente misión**.

## Nota científica

La velocidad es una estimación sin unidades absolutas, basada en una forma de Michaelis–Menten modulada por factores simplificados de pH, temperatura, integridad estructural e inhibición competitiva. No representa datos de una enzima particular. En biología real, los óptimos dependen de la enzima, la desnaturalización puede ser irreversible y los inhibidores pueden actuar por distintos mecanismos.
