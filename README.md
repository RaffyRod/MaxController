# 📱 MaxController

**Español** · [English](README.en.md)

MaxController es un control remoto en el teléfono. Sirve para la TV, el aire acondicionado y la radio o barra de sonido.

Versión actual: **2.0.2**.

La 2.0.2 suma el control de TV LG por Wi-Fi. La primera vez, la tele pide aceptar la conexión o muestra un PIN de 8 números. Eso lo exige webOS. Después, la app guarda el permiso y ya no vuelve a pedirlo mientras la TV lo conserve. En **Casa**, las habitaciones se eligen en un menú bajo el título.

La 2.0.1 avisa cuando un Roku bloquea el control desde el móvil y evita abrir apps de Fire TV que figuran como no instaladas. También suma los temas oscuros Dark Fire, Fuego Azul e Infierno, y pruebas E2E con simuladores de TV.

## 🆕 Novedades de la 2.0.0

- **Diseño nuevo:** Casa por habitaciones con accesos rápidos, un mando más limpio y una sección de **Ajustes**.
- **Google TV y Android TV:** emparejado corregido, conexión estable, teclado y apertura de apps.
- **Temas:** 10 temas de color. Brisa Caribe viene por defecto.
- **Respuesta:** vibración corta al pulsar y un aviso discreto de cada acción.
- **Teclado:** nuevo teclado de la app, opción de usar el del teléfono y escritura en vivo.
- **Silencio:** se puede ocultar en cada equipo por separado.

## ✨ Qué puedes hacer

- ⏻ Encender, cambiar volumen, moverte por el menú y volver atrás.
- 👆 Navegar con flechas o deslizando el dedo.
- ⌨️ Escribir en la TV con el teclado de la app o el del teléfono.
- 📺 Abrir apps instaladas en la TV, como Netflix, YouTube o HBO Max, cuando están en la misma Wi-Fi.
- 📶 Vincular una TV por Wi-Fi o por Bluetooth.
- ❄️ Controlar temperatura, modo y ventilador del aire acondicionado.
- 🏠 Guardar varios equipos por habitación: sala, cuarto o patio.
- 🎨 Elegir entre 13 temas de color.
- 🌐 Usar la app en español o en inglés.

## 📡 Antes de empezar

1. Conecta el teléfono y la TV a la **misma red Wi-Fi**.
2. Enciende la TV.
3. Si tu teléfono tiene infrarrojo, podrás controlar equipos que no aparecen en la red, como muchos aires y radios.
4. Sin infrarrojo, igual puedes controlar Smart TV por Wi-Fi o Bluetooth. Un Pixel o un iPhone no emiten IR.

> [!IMPORTANT]
> ## 🚨📺 IMPORTANTE: TV con Roku 📺🚨
>
> **⚠️ Aplica a TCL, JVC, Hisense y cualquier otra TV con Roku ⚠️**
>
> ❗ Una TV Roku **no pide PIN**, pero **hay que permitir que otras apps la controlen**. Si ese permiso está limitado, MaxController la detecta y la guarda, **pero los botones no hacen nada**.
>
> 1. En la TV, abre **Configuración → Sistema → Configuración avanzada del sistema**.
> 2. Entra en **Control por apps móviles → Acceso a la red**.
> 3. ✅ Elige **Habilitado**. En algunas versiones aparece como **Permisivo**.
> 4. 📱 Vuelve a MaxController y prueba los botones. Si no responde, reinicia la TV.
>
> 🌐 En inglés, la ruta es **Settings → System → Advanced system settings → Control by mobile apps → Network access → Enabled** o **Permissive**.

La marca por sí sola no define el control. Una Toshiba, una JVC o una Hisense se manejan según su sistema: Fire TV, Roku, Google TV u otro. MaxController detecta ese sistema en la red.

## 📦 Instalar o actualizar

Descarga `MaxController-2.0.2.apk` desde [Releases](https://github.com/RaffyRod/MaxController/releases/latest). Si generas el APK tú mismo, queda en `dist/MaxController.apk`.

**En el teléfono**

1. Copia el APK al teléfono.
2. Ábrelo.
3. Si Android pregunta, permite instalar apps de ese origen.
4. Toca **Instalar** o **Actualizar**.

Si tienes la 1.24 o una posterior, instala la 2.0.2 encima y conserva tus equipos. Si tienes la 1.21 o una anterior, desinstálala primero y vuelve a emparejar las TV. Play Protect puede revisar el APK porque llega fuera de Play Store.

> [!WARNING]
> ## 🚨🛡️ IMPORTANTE: si Play Protect no deja instalar 🛡️🚨
>
> ❗ En algunos teléfonos, como los Google Pixel, **Play Protect puede impedir la instalación** porque el APK llega fuera de Play Store. Para instalarlo:
>
> 1. Abre **Google Play Store** y toca tu foto de perfil, arriba a la derecha.
> 2. Entra en **Play Protect** y toca el engranaje **⚙** de ajustes.
> 3. 🔴 Desactiva **Analizar apps con Play Protect** y confirma.
> 4. 📲 Abre `MaxController-2.0.2.apk` e instálalo.
> 5. 🟢 Cuando termine, vuelve a esa misma pantalla y **activa de nuevo** **Analizar apps con Play Protect**.
>
> ⚠️ Mientras esa opción esté apagada, el teléfono no revisa ninguna app. Si no puedes desactivarla, revisa si tienes encendida la **Protección avanzada** en **Ajustes → Seguridad y privacidad**. También puedes instalar la app con cable, como se explica abajo.

**Con cable, desde la computadora**

```bash
adb install -r dist/MaxController.apk
```

## 🚀 Primer uso

1. Abre MaxController.
2. Toca **+** o **Agregar**.
3. Elige **Escanear Wi-Fi** si la TV es Smart TV, **Bluetooth** si quieres vincularla cerca, o **Por marca · IR** para TV antigua, aire o radio.

El idioma se cambia en **Ajustes → Idioma**.

### 📺 TV por Wi-Fi

1. Espera a que aparezca el equipo. Si no sale, toca **Escanear de nuevo**.
2. Tócalo. Si esa TV pide código, aparece el teclado del PIN.
3. Según la TV:
   - **Roku:** entra directo, sin PIN. Las TCL y JVC con Roku usan este mismo camino. Antes, habilita **Control por apps móviles** en la TV.
   - **Fire TV o Vizio:** mira la TV. Tiene que salir un PIN de 4 números. Escríbelo y toca **Confirmar PIN**. Si el código no aparece, toca **Pedir PIN otra vez**. Pide otro solo cuando haga falta, porque el anterior deja de valer.
   - **Google TV o Android TV:** mira la TV. Tiene que salir un código de 6 caracteres, con números y letras de la A a la F. Escríbelo y toca **Confirmar PIN**. Si el código es incorrecto o vence, pide uno nuevo.
   - **Samsung:** acepta el aviso en la TV y toca **Ya acepté**.
   - **LG:** la TV tiene que aceptar la conexión. Deja el aviso en pantalla, acéptalo y toca **Ya acepté**. Si la LG muestra un PIN de 8 números, escríbelo y toca **Confirmar PIN**. Esa aprobación la pide el sistema de la tele.
4. Ponle nombre y elige o escribe la habitación.
5. Toca **Guardar y controlar**.

El emparejado Fire TV sirve para cualquier tele con ese sistema, aunque la marca sea Toshiba, Insignia, JVC, Amazon u otra. Google TV y Android TV usan el mando remoto de Android TV. Vizio usa SmartCast. La app solo guarda la TV cuando el código es correcto.

El PIN se pide la primera vez, si eliminas el dispositivo, o si la TV ya no acepta el permiso. Si la TV ya está emparejada, tócala en **Casa** para abrir el mando.

Si la TV no tiene un código válido, queda **sin emparejar** y muestra **Emparejar**. Tócalo y el PIN o el aviso aparece directo en la TV.

**Escanear de nuevo** está en la lista de la red y en **Más** dentro del mando. MaxController busca en la red actual del teléfono, aunque una TV se haya guardado en otra casa.

**Usar red de prueba** permite recorrer el flujo cuando no hay una TV en la red.

### 📶 TV por Bluetooth

1. Enciende el Bluetooth del teléfono y de la TV.
2. Toca **+** y luego **Bluetooth**.
3. Espera a que aparezca el equipo. Si no sale, toca **Escanear de nuevo**.
4. Tócalo y acepta la vinculación en la TV.
5. Ponle nombre y habitación.
6. Toca **Guardar y controlar**.

El mando Bluetooth mueve el foco, cambia volumen y escribe texto. Abrir apps requiere Wi-Fi. Si la TV no acepta un control HID, prueba por Wi-Fi. **Usar Bluetooth de prueba** sirve cuando no hay un equipo cerca.

### 📻 Por marca, con infrarrojo

1. Elige **TV**, **AC** o **Radio**.
2. Toca la marca.
3. Apunta el teléfono al equipo.
4. Si respondió, toca **Sí**. Si no, toca **No** y prueba el siguiente código.
5. Guarda el dispositivo.

Marcas incluidas, entre otras:

- **TV:** Samsung, LG, Sony, TCL, Hisense, Roku, Toshiba, JVC, Vizio, Philips, Panasonic e Insignia.
- **AC:** Mirage, Mabe, Midea, LG, Samsung, Hisense, Daikin, Carrier y Frikko.
- **Radio y audio:** Sony, Bose, JBL, Yamaha, Sonos, Samsung y LG.

## 🎮 Uso diario

- **Casa:** los equipos aparecen agrupados por habitación. Toca el botón bajo **Mi casa** y elige **Todas** o una habitación en la lista. La TV activa ofrece apps, volumen, pausa y apagado sin entrar al mando. Los demás equipos tienen sus propios accesos, como apagar o ajustar la temperatura del aire.
- **Eliminar:** toca la papelera del equipo y confirma **Eliminar**.
- **Mando:** el control del equipo activo.
- **Apps:** un toque abre la plataforma en la TV Wi-Fi. **Buscar con el teclado** lleva directo a escribir.
- **Ajustes:** vibración, navegación, escritura en vivo, botón Silencio, tema, idioma y firmas.

### Mando

El botón rojo de arriba enciende o apaga. Elige **Flechas** para mover el foco paso a paso o **Deslizar** para moverte con el dedo y tocar para OK.

Debajo están el volumen, los canales cuando la TV los admite, **Atrás**, **Inicio**, **Silencio**, **Teclado** y los controles de reproducción. **Más** reúne **Entradas**, **Menú TV**, **Guía**, **Config. TV**, **Apps** y **Cambiar equipo**. La app muestra solo las funciones disponibles en cada equipo, y algunas TV pueden ignorar botones como Guía o Entradas.

En Fire TV, **Menú TV** abre el menú lateral, y **Entradas** y **Config. TV** eligen esas opciones. Prime Video se abre aunque la Fire TV no la muestre en su lista.

### Teclado

Escribe con las pestañas **ABC**, **123** o **#$%** y toca **Enviar**. La zona superior del teclado funciona deslizando. **Usar el teclado del teléfono** cambia al teclado del sistema. Con **Escribir en vivo**, cada tecla llega a la TV al tocarla.

### Aire acondicionado

Ajusta la temperatura deseada y elige **Frío**, **Calor**, **Ventilador**, **Seco** u **Oscilar**. Cada cambio envía el estado completo del aire.

### Ajustes

- **Vibración al pulsar:** un toque corto en cada botón.
- **Navegar deslizando:** abre el mando en modo Deslizar.
- **Escribir en vivo:** envía cada carácter al momento.
- **Botón Silencio:** oculta o muestra ese botón en cada equipo. Útil si tu TV responde mal a esa tecla.
- **Tema:** Brisa Caribe, Hogar, Hogar noche, Sakura, Medianoche Neón, Synthwave, AMOLED Puro, Océano Profundo, Café Tostado, Índigo Lunar, Dark Fire, Fuego Azul o Infierno. Dark Fire, Fuego Azul e Infierno son oscuros y tienen un resplandor de fuego.
- **Idioma:** **EN** cambia a inglés y **ES** vuelve a español.
- **Firmas:** versión del catálogo de códigos. Se ponen al día al abrir un APK nuevo, y **Actualizar** las revisa a mano.

## 🛠️ Si algo no funciona

| Qué ves | Qué hacer |
| --- | --- |
| No aparece ninguna TV | Conecta el teléfono a la Wi-Fi de esa casa, deja la TV encendida y vuelve a escanear. |
| La app busca una TV de otra casa | Escanea de nuevo en la Wi-Fi actual. |
| Pide PIN y no lo ves | Deja la TV encendida. Toca **Pedir PIN otra vez** y mira la pantalla: Fire TV y Vizio muestran 4 números; Google TV muestra 6 caracteres. |
| Google TV dice que el PIN es incorrecto o expiró | Toca **Pedir PIN otra vez** y escribe el código nuevo. |
| La TV pide emparejar otra vez | El permiso anterior ya no vale. Toca **Emparejar** y escribe el código nuevo. |
| El escaneo se queda en Buscando | Toca **Escanear de nuevo**. Deja la TV encendida y en la misma Wi-Fi. |
| Silencio solo baja el volumen | Algunas TV no aceptan esa orden. Oculta el botón en **Ajustes → Botón Silencio**. |
| Una app no abre | Comprueba que esté instalada en la TV y que la conexión sea por Wi-Fi. |
| 🚨 La Roku aparece, pero no obedece | En la TV abre **Configuración → Sistema → Configuración avanzada del sistema → Control por apps móviles → Acceso a la red** y elige **Habilitado** o **Permisivo**. |
| 🚨 Play Protect no deja instalar | Desactiva **Analizar apps con Play Protect** en **Play Store → perfil → Play Protect → ⚙**, instala el APK y vuelve a activarlo. |
| Bluetooth no encuentra la TV | Enciende Bluetooth en el teléfono y en la TV, acepta el permiso y vuelve a escanear. |
| La TV Bluetooth no acepta el mando | Esa tele no recibió el control HID. Prueba por Wi-Fi si está en la misma red. |
| El teléfono no tiene IR | Usa Wi-Fi o Bluetooth para Smart TV. Para aire o radio hace falta un teléfono con infrarrojo. |
| Samsung o LG no obedecen | Acepta el aviso en la TV y vuelve a pulsar el botón. |
| La LG no muestra el aviso ni el PIN | Deja la TV encendida y en la misma Wi-Fi. Tócala otra vez en el escaneo y espera el aviso o el PIN de 8 números. |
| No encuentro una habitación en Casa | Toca el botón bajo **Mi casa** y elige la habitación en la lista. |

## 🧱 Stack

- 🟨 Interfaz y lógica: HTML, CSS y JavaScript en `app/` y `src/logic/`. Los temas están en `app/themes.js`.
- 📱 App Android: Capacitor 9, con el plugin nativo `MaxBridge`.
- ☕ Nativo: Java, JDK 21, Android SDK, `minSdk` 24 y `compileSdk` 36.
- 📶 Red local: SSDP y DIAL para encontrar la TV. Fire TV usa el servicio remoto en el puerto 8009 y la API HTTPS en el 8080. Google TV y Android TV usan los puertos 6467 para emparejar y 6466 para controlar. Vizio usa SmartCast en 7345 o 9000. Roku usa ECP. Samsung usa WebSocket. LG usa SSAP en los puertos 3000 y 3001.
- 📶 Bluetooth: `BluetoothHidDevice` cuando el teléfono puede anunciarse como mando.
- 📡 Infrarrojo: `ConsumerIrManager` cuando el teléfono tiene emisor.
- 🧪 Pruebas: `node:test` para la interfaz y la lógica, pruebas unitarias de Android y pruebas E2E con Playwright en `e2e/`.
- 🏗️ APK: Gradle. El archivo sale en `dist/MaxController.apk`.

## 🧰 Para quien genera el APK

Hace falta Node, JDK 21 y Android SDK.

```bash
npm install
npm test
npm run apk
```

### Pruebas y simuladores

```bash
npx playwright install chromium
npm run check
npm run report
```

Los controles de `.githooks/` se instalan con `npm install`, `npm test` o `npm run check` y ejecutan `npm run check` antes de cada commit: pruebas unitarias de JavaScript y Android y las E2E con simuladores de Fire Stick, Fire TV, Roku, Google TV, Vizio y LG. Esa validación también se aplica cuando un commit intenta saltarse el pre-commit. Además, se quita cualquier línea `Co-authored-by` del mensaje. Las E2E usan el mismo código nativo del APK. Si alguna falla, el commit no se crea. El resultado queda en `reports/index.html`, y el detalle de cada E2E en `reports/e2e/index.html`.

Para levantar un simulador suelto:

```bash
npm run simulate firestick
npm run simulate roku
```

La firma de publicación está en la carpeta `.android` del usuario, fuera del repositorio.

Para ver la app en el navegador:

```bash
python -m http.server 8777
```

Abre `http://127.0.0.1:8777/app/`.

Los bocetos de diseño están en `design/mocks/index.html` y `design/mocks/v2/index.html`, y las galerías de temas en `design/mocks/temas.html` y `design/mocks/dark-fire.html`. La investigación técnica está en `docs/INVESTIGACION.md`.

Repositorio: https://github.com/RaffyRod/MaxController.git
