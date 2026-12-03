# Plan de Acción: APK Android Descargable de NIMBUS FIGHT

## Objetivo
Empaquetar **NIMBUS FIGHT** como una aplicación Android instalable (`.apk`) **100% offline**, con mando táctil integrado y pantalla completa horizontal, lista para compartir y descargar directamente (por ejemplo vía GitHub Releases o enlace directo desde el portal).

## Herramientas Detectadas en este Equipo
- **Node.js / npm / npx**: Instalados en `C:\Program Files\nodejs\`.
- **Android Studio**: Detectado en `C:\Program Files\Android\`.
- **Android SDK**: Detectado en `%LOCALAPPDATA%\Android\Sdk`.
- **Peso actual de assets del juego (`jugar/assets/`)**: 396 archivos (~51.26 MB).

> **Tecnología recomendada: Capacitor (`@capacitor/core` + `@capacitor/android`)**
> A diferencia de una TWA (que requiere servidor web e internet), Capacitor empaqueta `jugar/` y `js/characters.js` dentro del propio `.apk`, de modo que el juego abre al instante sin conexión y permite control nativo de orientación horizontal, pantalla inmersiva y botón "Atrás" de Android.

---

## Fases para Generar el `.apk`

### Fase 1: Preparar Bundle Web Autocontenido (`mobile-dist/`)
1. Crear un script de empaquetado (`scripts/build-mobile-web.mjs`) que copie a `mobile-dist/`:
   - `jugar/index.html` (ajustando la ruta de `../js/characters.js` a `js/characters.js`).
   - `jugar/game.js`, `jugar/manifest.webmanifest` y toda la carpeta `jugar/assets/`.
   - `js/characters.js` dentro de `mobile-dist/js/characters.js`.
2. **Soporte 100% offline de tipografías**:
   - Descargar los `.woff2` de Google Fonts (`Press Start 2P`, `Lilita One`, `Chakra Petch`, `VT323`) a `jugar/fonts/` y referenciarlos con `@font-face` local para que no dependan de internet dentro del APK.
3. **Bandera `NIMBUS_APK` / modo app nativa**:
   - Ocultar en la barra superior los enlaces externos al portal web (`◀ PORTAL NIMBUS` y `🏛️ ESTUDIO ESCENARIOS`) cuando corra dentro de Capacitor, manteniendo el juego limpio y con `?touch=1` activo por defecto.

### Fase 2: Optimización de Peso (Opcional pero Recomendada)
- Actualmente `jugar/assets/` pesa **~51.26 MB** (43.18 MB en `fighters/` y 8.07 MB en `stages/`).
- Con compresión sin pérdida visual (por ejemplo `sharp` o `pngquant` / conversión a `.webp` lossless para los sprites y fondos), el `.apk` final puede bajar a **~15–22 MB**, haciéndolo mucho más rápido de descargar por WhatsApp o GitHub.

### Fase 3: Inicializar Proyecto Capacitor + Android
1. Inicializar `package.json` en la raíz del proyecto (o en una subcarpeta `android-wrapper/` para no ensuciar la raíz del repo web).
2. Instalar `@capacitor/core`, `@capacitor/cli` y `@capacitor/android`:
   ```bash
   npm init -y
   npm install @capacitor/core @capacitor/android
   npm install -D @capacitor/cli
   npx cap init "NIMBUS FIGHT" "cl.nimbus.fight" --web-dir mobile-dist
   npx cap add android
   ```
3. Configurar el proyecto Android generado (`android/`):
   - **Orientación fija en horizontal** en `AndroidManifest.xml`: `android:screenOrientation="sensorLandscape"`.
   - **Pantalla completa inmersiva** en `MainActivity` (ocultar barra de estado y barra de navegación táctil con `WindowInsetsControllerCompat`).
   - **Ícono de la app y Splash Screen**: usar el retrato de Luis Luis #49 (`luisluis-portrait.png`) o logo arcade NIMBUS en las resoluciones `mipmap-*`.
   - **Hardware Back Button**: interceptar el botón físico/gesto "Atrás" de Android para pausar el combate o retroceder de escena en lugar de cerrar el juego de golpe.

### Fase 4: Firma Digital y Compilación del `.apk`
1. Configurar `JAVA_HOME` apuntando al JDK integrado de Android Studio (`C:\Program Files\Android\Android Studio\jbr`) y `ANDROID_HOME` a `%LOCALAPPDATA%\Android\Sdk`.
2. Probar primero el **APK Debug** instalable directo por USB/descarga:
   ```bash
   cd android
   .\gradlew assembleDebug
   ```
   Salida: `android/app/build/outputs/apk/debug/app-debug.apk`.
3. Para distribución pública estable (**APK Release firmado**):
   - Generar un `keystore` privado (`keytool -genkey -v -keystore nimbus-release.jks ...`) guardado **fuera del repositorio Git** (añadir `*.jks` y `*.keystore` a `.gitignore`).
   - Compilar:
     ```bash
     .\gradlew assembleRelease
     ```
   - Verificar instalación en un teléfono real vía `adb install` o compartiendo el `.apk`.

### Fase 5: Distribución para Descarga Directa
1. Publicar el archivo `NIMBUS-FIGHT-v3.5.apk` en **GitHub Releases** del repositorio (`bcabrera-art/nimbus-fight`).
2. Agregar un botón **⬇ DESCARGAR APK ANDROID** en `index.html` apuntando directamente al `.apk` del último Release de GitHub (y opcionalmente un código QR para escanear desde el celular).
3. *(Bonus opcional)* Agregar un Service Worker (`jugar/sw.js`) para que quienes jueguen desde Chrome en Android también puedan instalarlo como PWA sin bajar el APK.
