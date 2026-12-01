# Enzima 3D — Laboratorio de catálisis

Aplicación educativa en español que ilustra la catálisis enzimática mediante el modelo llave-cerradura. Incluye una escena molecular 3D interactiva construida con Three.js, ciclo animado de unión y liberación de productos, controles de pH, temperatura, concentración de sustrato e inhibidor competitivo, una estimación relativa de velocidad y una curva cinética orientativa.

## Uso

El proyecto no requiere compilación. Desde la carpeta raíz, sirve los archivos estáticos con un servidor HTTP, por ejemplo:

```bash
python3 -m http.server 3000 --bind 0.0.0.0
```

Abre la raíz del servidor en un navegador moderno que permita WebGL y tenga acceso a jsDelivr y Google Fonts. Arrastra el lienzo para cambiar la vista; los cuatro controles actualizan tanto el modelo como la lectura cinética. «Volver a condiciones óptimas» restaura los valores iniciales.

## Nota didáctica

La velocidad es una estimación sin unidades absolutas, basada en una forma de Michaelis–Menten, modulada por factores simplificados de pH, temperatura, integridad estructural e inhibición competitiva. No representa datos de una enzima particular. En biología real, pH y temperatura óptimos dependen de la enzima, la reversibilidad de la desnaturalización varía y los inhibidores pueden actuar por distintos mecanismos.
