# Canal de actualización de Android

Opciones → Actualizar app consulta la versión y descarga el APK sin abrir otra web. El instalador de Android pide confirmación. El resto de la app sigue funcionando sin conexión.

- Configurar `res/values/update.xml` con la URL HTTPS estable de `latest.json`. Si está vacía, el control no descarga nada. No publicar el APK en un canal abierto sin acordar su audiencia; no incluir credenciales en el código ni en el APK.
- En la misma carpeta que la ficha, servir el APK firmado, con nombre inmutable por versión; no redirigir las dos peticiones. Subir y verificar el APK antes de actualizar la ficha. Ejemplo de contenido del JSON: `{"versionCode":4,"versionName":"1.0.3","apk":"Trazado-de-Chapa-1.0.3.apk","sha256":"<64 caracteres hexadecimales del APK>" }`.
- La primera versión con actualizador se instala manualmente sobre la existente. Antes de distribuirla, aumentar el versionCode (actualmente 4) y verificar la firma contra la APK 1.0.1 que ya se entregó.
- Verificar en una tablet: versión actual, falta de red, permiso de instalación, descarga, apertura del instalador, rechazo de APK con otra firma o suma y actualización real sobre la versión instalada. Esta revisión no incluye aún un canal activo ni una APK de producción.
