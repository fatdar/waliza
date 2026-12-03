# Enzima 3D — Laboratorio de catálisis

Aplicación educativa estática, en español, para explorar cómo el pH, la temperatura, la concentración de sustrato y un inhibidor competitivo modifican una reacción enzimática. Combina un modelo molecular 3D manipulable, controles experimentales, una curva cinética y una campaña de tres retos.

## Qué hace la aplicación

- Permite cambiar cuatro variables del entorno y actualiza en tiempo real la velocidad relativa, el estado estructural de la enzima, la explicación didáctica y la curva de velocidad frente a concentración de sustrato.
- Presenta una escena tridimensional con enzima, sitio activo, sustrato, inhibidor y productos. Se puede girar con mouse o tacto; el sustrato se puede arrastrar hacia la cavidad.
- Incluye tres misiones progresivas: recuperar condiciones favorables, reducir el efecto del inhibidor y evitar daño térmico. Cada objetivo se evalúa a partir de las variables actuales; completar la misión concede XP y habilita la siguiente.
- Incluye una competencia local para dos personas en el mismo dispositivo. Cada turno dura 30 segundos y suma únicamente los acoples válidos realizados durante ese turno. Al finalizar el segundo turno, muestra el resultado y permite una revancha.

## Cómo está construido

La interfaz se sirve como archivos estáticos, sin servidor de aplicación, base de datos ni proceso de compilación propio. `index.html` contiene la estructura accesible de la página y declara un import map que carga Three.js 0.170.0 y `OrbitControls` desde jsDelivr. `style.css` define la presentación adaptable a pantallas grandes y móviles. `src/main.js` conecta la interfaz, calcula el modelo didáctico, dibuja y anima la escena 3D, y administra la campaña y la competencia.

La separación mantiene el contenido visible en HTML, la apariencia en CSS y el comportamiento en un módulo JavaScript. La escena se crea con geometrías y materiales de Three.js, luces, cámara, sombras y una animación continua. El control de cámara se desactiva temporalmente mientras se arrastra el sustrato para que los dos gestos no compitan.

## Cómo funciona el modelo

`computeKinetics` estima una velocidad relativa de 0 a 100. La saturación por sustrato sigue la forma de Michaelis–Menten:

`v = Vmáx × [S] / (Kₘ aparente + [S])`

En esta simulación, `Kₘ` base es 35 mM y el inhibidor competitivo aumenta el `Kₘ` aparente; por eso se necesita más sustrato para aproximarse a la misma velocidad. El pH y la temperatura añaden factores de actividad. Los valores alejados del óptimo reducen la integridad estructural; esa integridad también deforma visualmente la enzima y cambia el color del sitio activo. La curva se genera con las condiciones actuales y marca la concentración elegida.

El ciclo visual es deliberadamente esquemático: anima aproximación y unión, muestra productos y luego los libera, mientras la enzima permanece en escena. La unión en la escena automática sirve para explicar el ciclo; para puntuar en el juego o la competencia se requiere arrastrar y soltar el sustrato dentro de la cavidad abierta. La simulación no representa una enzima específica ni sustituye mediciones experimentales.

## Archivos principales

| Archivo | Responsabilidad |
| --- | --- |
| `index.html` | Contenido, controles, panel de resultados, misiones, competencia, canvas 3D y carga del módulo. |
| `src/main.js` | Modelo cinético, escena Three.js, interacción de arrastre, objetivos/XP, temporizadores y marcador. |
| `style.css` | Sistema visual biofluorescente, estados de controles y adaptación a móvil. |

## Uso local

Se necesita Python 3 y conexión a Internet para descargar Three.js y las fuentes. Desde el directorio del proyecto:

```sh
python3 -m http.server 3000 --bind 0.0.0.0
```

Abre `http://localhost:3000` en un navegador moderno. Se recomienda un navegador con WebGL habilitado. Si WebGL no está disponible, se muestra un aviso y los controles y explicaciones siguen siendo utilizables.

## Publicación con GitHub Pages

En el repositorio, abre **Settings → Pages**. En **Build and deployment**, elige **Deploy from a branch**, selecciona `main` y la carpeta `/(root)`, y guarda. El sitio se publica en `https://<usuario>.github.io/waliza/`. Las rutas a CSS y JavaScript son relativas para que carguen correctamente bajo esa subruta. Como el proyecto importa Three.js y las fuentes desde CDNs, la primera carga necesita conexión a Internet.

### Jugar

1. Ajusta los controles y observa cómo cambian los resultados.
2. Completa los objetivos indicados y pulsa **Comprobar misión** para reclamar la recompensa.
3. Pulsa **Siguiente misión** para avanzar; al completar la tercera, el botón permite reiniciar la campaña.
4. Para practicar el encaje, arrastra el sustrato 3D a la cavidad del sitio activo. Si el sitio está bloqueado por el inhibidor o la enzima está demasiado alterada, el juego explica el motivo.
5. Para la competencia, escribe los nombres, inicia la partida y juega los turnos en orden. Al cambiar de turno, pasa el dispositivo a la otra persona.

## Comprobaciones

No hay suite de pruebas automatizadas ni dependencias locales de npm. Estas comprobaciones verifican sintaxis, referencias de interfaz, compilación estática y rutas servidas:

```sh
node --check src/main.js
python3 -m http.server 3000 --bind 0.0.0.0
```

## Alcance científico

Los cálculos son una aproximación educativa con factores simplificados de pH, temperatura, daño estructural e inhibición competitiva. No son parámetros ajustados a un experimento, no describen una enzima particular y no deben usarse como datos científicos o clínicos.
