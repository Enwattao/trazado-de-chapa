# Actualizaciones Android

El botón **Opciones → Actualizar app** consulta `apk/latest.json` y descarga el APK indicado desde GitHub Raw por HTTPS, sin navegador ni cuenta. Android pide confirmar la instalación. La calculadora sigue funcionando sin conexión.

- La versión 1.0.4 activa el canal: se instala manualmente encima de la versión anterior. Desde ahí se puede probar la descarga directa a 1.0.5.
- Para publicar otra versión: incrementar `versionCode`, conservar el identificador de aplicación y la firma de las versiones anteriores, y verificar la APK. Subir el archivo con nombre único y actualizar `apk/latest.json` en el mismo commit. El instalador comprueba el SHA-256, el paquete, la versión y el certificado antes de abrir la instalación.
- No subir claves privadas ni contraseñas de firma. La prueba de instalación en una tablet real sigue siendo necesaria.
