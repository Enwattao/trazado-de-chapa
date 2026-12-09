# Trazado de chapa · copia del proyecto
Esta copia recoge la versión de prueba **1.0.1**, que Watta confirmó que abre en su tablet. Es independiente de Inventario y Almacén.

- **android/**: código editable de la app. En `assets` están la interfaz, el modo guiado, las cotas y los dibujos. En `src` y `res` están el arranque en Android y el icono.
- **apk/**: instalador 1.0.1 ya firmado. Puedes volver a instalar esa copia.
- **Vista previa privada**: https://trazado-chapa-watta.amazingbetta8.chatgpt.site, versión 30 equivalente en cálculos.

Para seguir editando, descomprime el ZIP en una carpeta llamada «Trazado de chapa». Abre la carpeta del proyecto en tu editor. Puedes abrir `android/assets/index.html` para revisar la interfaz sin instalar.

## Para volver a compilar
El script `android/build-apk.sh` usa Bash (en Windows, por ejemplo WSL), Android SDK 35, Build Tools 35.0.0, un JDK con javac y Python 3. Indica el SDK en `ANDROID_HOME` y, si usas otro directorio de Build Tools, en `ANDROID_BUILD_TOOLS`. El script también admite `ECJ_JAR` como alternativa a javac. El APK queda en `android/build`.

El ZIP no incluye la clave de firma ni su contraseña. Para actualizar la app instalada sin borrarla, una nueva versión debe conservar la misma firma y tener un número de versión interno superior. El instalador que va en este ZIP conserva la firma con la que se entregó la app.

## Antes de cortar
Los dibujos y cotas de la Tee europea y del Zepelín siguen pendientes de comprobar con plantillas de taller. La Tee tiene tres bocas, sin giro; el bordón solo se añade en las bocas, no en la unión de mitades.
