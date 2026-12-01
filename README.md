# Enzima 3D — Campaña de catálisis

Juego educativo en español con tres misiones encadenadas: recuperar el sitio activo, vencer a un inhibidor competitivo y evitar la desnaturalización térmica. El jugador ajusta pH, temperatura, sustrato e inhibidor; completa objetivos, gana XP y desbloquea el reto siguiente.

La escena Three.js añade interacción directa: toca y arrastra el sustrato móvil hasta la cavidad del sitio activo. Un acople correcto lo fija brevemente, muestra la liberación de productos y concede puntos de experiencia; un intento fallido informa si el sitio está bloqueado o si hace falta ajustar la trayectoria. Arrastra en el lienzo para explorar el ángulo 3D.

## Competencia local 1 vs 1

Dos personas pueden competir en el mismo dispositivo. Escribe sus nombres y pulsa **Empezar partida**: cada jugador tiene 30 segundos para conseguir la mayor cantidad de acoples válidos del sustrato con el sitio activo. Al agotarse el primer turno, pasa el dispositivo y pulsa **Empezar turno 2**. Al final se muestra el marcador y el ganador; **Jugar revancha** inicia una nueva partida.

## Ejecución

La aplicación es estática y no requiere compilación. Desde la raíz, puedes servirla con `python3 -m http.server 3000 --bind 0.0.0.0`. Usa un navegador moderno con WebGL y conexión a jsDelivr/Google Fonts. Completa objetivos de la misión, pulsa **Comprobar misión** y luego **Siguiente misión**; o prueba la competencia local por turnos.

## Nota científica

La velocidad es una estimación relativa basada en Michaelis–Menten y factores simplificados de pH, temperatura, integridad estructural e inhibición competitiva. No representa una enzima particular ni datos experimentales reales.
