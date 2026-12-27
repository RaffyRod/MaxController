# 📱 MaxController

MaxController es un control remoto en el teléfono. Sirve para la TV, el aire acondicionado y la radio o barra de sonido.

La versión 1.24 cambia la firma. Desinstala la versión anterior y luego instala este APK. Después de esta instalación, las siguientes actualizaciones se pueden poner encima.

Versión actual: **1.24**.

## ✨ Qué puedes hacer

- ⏻ Encender, cambiar volumen, moverte por el menú y volver atrás.
- 📺 Abrir las apps que ya están instaladas en la TV, como Netflix, YouTube o HBO Max, cuando están en la misma Wi-Fi.
- 📶 Vincular una TV por Wi-Fi o por Bluetooth.
- 🗑️ Eliminar un dispositivo guardado.
- ❄️ Subir o bajar la temperatura del aire acondicionado.
- 🏠 Guardar varios equipos por habitación: sala, cuarto o patio.
- 🌙 Usar modo claro u oscuro.
- 🌐 Usar la app en español o en inglés.

## 📡 Antes de empezar

1. Conecta el teléfono y la TV a la **misma red Wi-Fi**.
2. Enciende la TV.
3. Si tu teléfono tiene infrarrojo, podrás controlar equipos que no aparecen en la red, como muchos aires y radios.
4. Si el teléfono no tiene infrarrojo, igual puedes controlar Smart TV por Wi-Fi. Un Pixel o un iPhone no emiten IR.

La marca sola no alcanza. Una Toshiba, una JVC o una Hisense se controlan por el sistema que traen: Fire TV, Roku, Google TV u otro. MaxController busca ese sistema en la red.

## 📦 Instalar o actualizar

El archivo es `dist/MaxController-debug.apk`.

**En el teléfono**

1. Copia el APK al teléfono.
2. Ábrelo.
3. Si Android pregunta, permite instalar apps de ese origen.
4. Toca **Instalar**.

La versión 1.24 usa una firma nueva. Desinstala MaxController una vez y luego instala este APK. Al desinstalar se borran las TV guardadas: hay que emparejarlas otra vez. Si la TV guardada está en otra red, MaxController la busca en la red actual. Google TV ya puede emparejarse. Play Protect igual puede revisar el APK al instalarlo, porque llega fuera de Play Store.

**Con cable, desde la computadora**

```bash
adb uninstall com.raffyrod.maxcontroller
adb install dist/MaxController-debug.apk
```

Después de instalar 1.24, las siguientes versiones se pueden actualizar con `adb install -r`.

Al abrirla, MaxController carga las firmas nuevas solo. En **Firmas** verás la versión del catálogo.

## 🚀 Primer uso

1. Abre MaxController.
2. Si quieres inglés, toca **EN** arriba. **ES** vuelve a español. La app recuerda el idioma.
3. Toca **Agregar**.
4. Elige **Escanear Wi-Fi** si la TV es Smart TV, **Bluetooth** si quieres vincularla cerca, o **Por marca · IR** para TV antigua, aire o radio.

### 📺 TV por Wi-Fi

1. Espera a que aparezca el equipo. Si no sale, toca **Escanear de nuevo**.
2. Tócalo. Si esa TV pide código, el campo del PIN aparece enseguida.
3. Según la TV:
   - **Roku:** entra directo. Una JVC Roku usa este mismo camino.
   - **Fire TV o Vizio:** mira la TV. Tiene que salir un PIN de 4 números. Escríbelo en el teléfono y toca **Confirmar PIN**. Si el código no aparece, toca **Pedir PIN otra vez**. No pidas otro PIN si la TV ya muestra uno: el código anterior deja de valer.
   - **Google TV o Android TV:** mira la TV. Tiene que salir un código de 6 caracteres. Escríbelo y toca **Confirmar PIN**.
   - **Samsung o LG:** acepta el aviso en la TV.
4. Ponle nombre y habitación.
5. Toca **Guardar y controlar**.

El emparejado Fire TV sirve para cualquier tele que use ese mismo flujo, aunque la marca sea Toshiba, Insignia, JVC, Amazon u otra. Google TV y Android TV usan el mando remoto de Android, con código de 6 caracteres. Vizio usa SmartCast y un PIN de 4 números. La app solo guarda la TV cuando el código es correcto.

Una JVC se controla por el sistema que trae: Roku entra sin PIN; Fire TV pide 4 números; Google TV pide 6 caracteres.

El PIN se pide la primera vez, si eliminas el dispositivo, o si la TV ya no acepta el permiso. Si la TV ya está emparejada, **Casa** muestra **Controlar** y abre el mando.

Si no escribes el PIN, o el PIN no es válido, MaxController no guarda la TV y no la muestra como conectada.

Si no aparece tu TV, confirma que el teléfono está en la Wi-Fi de esa casa. La Toshiba y la JVC pueden estar en redes distintas. MaxController busca en la red actual del teléfono, no en la IP guardada de otra casa. En Fire TV, el nombre a veces sale genérico: fíjate en la IP y en el sistema, no solo en la palabra Google TV.

Si el escaneo se queda buscando o no ves tu TV, toca **Escanear de nuevo**. Ese botón está en Agregar, en la lista de la red y en el mando.

Si el emparejado venció, la TV queda **sin emparejar** y muestra **Emparejar**. No aparece como conectada ni con **Controlar**. Toca **Emparejar** y el PIN o el aviso de la TV aparece directo, sin volver a escanear.

En el emulador, si la computadora está en la misma Wi-Fi que la TV, puedes probar contra el televisor real. **Usar red de prueba** sirve cuando no hay una TV en la red.

### 📶 TV por Bluetooth

1. Enciende el Bluetooth del teléfono y de la TV.
2. Toca **Agregar** y luego **Bluetooth**.
3. Espera a que aparezca el equipo. Si no sale, toca **Escanear de nuevo**.
4. Tócalo y acepta la vinculación en la TV.
5. Ponle nombre y habitación.
6. Toca **Guardar y controlar**.

El mando Bluetooth mueve el foco, cambia volumen y escribe texto. Una TV Bluetooth no abre Netflix ni otras apps desde la app. Si la TV no acepta un control HID, prueba por Wi-Fi. **Usar Bluetooth de prueba** sirve cuando no hay un equipo cerca.

Si un dispositivo Bluetooth ya está guardado y falta vincularlo, **Emparejar** lo vuelve a conectar directo.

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

- **Casa:** la lista **Dispositivos vinculados** muestra los equipos guardados. Desde ahí los abres con **Controlar**, los emparejas si falta el permiso, o los quitas con **Eliminar**. También tienes un acceso rápido a las apps.
- **Eliminar:** toca **Eliminar**, confirma, y el equipo sale de la lista. Si era el mando activo, queda otro dispositivo guardado.
- **Idioma:** el botón de arriba muestra **EN** cuando la app está en español, y **ES** cuando está en inglés. El cambio aplica a las pantallas, los avisos y el mando.
- **Control:** el mando de la TV o del aire.
- **Apps:** un toque abre la plataforma en la TV Wi-Fi. Una TV que solo recibe infrarrojo no puede abrir Netflix desde la app.
- **Firmas:** versión de los códigos. Si instalaste un APK nuevo, se actualizan al abrir. El botón **Actualizar** sirve si el catálogo quedó atrasado.

En el mando, el botón rojo de apagado muestra el símbolo de encendido. **Inicio TV** vuelve al inicio de la tele. En Fire TV, **Menú TV** abre el menú lateral desde la hamburguesa del menú de arriba, e **Entradas** y **Configuración** eligen esas opciones. El D-pad mueve el foco un paso por cada toque: arriba, abajo, a la izquierda o a la derecha. Dentro de Configuración, Arriba y Abajo cambian de fila y la tecla se suelta al terminar el toque. En Touch, un deslizamiento mueve una sola vez. **ABC** abre el teclado de letras y **123** el de números, para escribir un PIN o una búsqueda. El teclado se ve completo, sin desplazar la pantalla. **Mayús** cambia a mayúsculas y **Símbolos** muestra caracteres como @, # o ?. Prime Video se abre aunque la Fire TV no la muestre en su lista de apps. HBO Max se busca en la lista de apps instaladas, por nombre y por paquete, para abrirla aunque otra tele use otro identificador. En Touch, desliza para moverte y toca para OK. En el aire, cada cambio reenvía el estado completo: encendido, modo y temperatura.

Una Fire TV emparejada se ve con el punto verde y **Wi-Fi**. Si falta el PIN, o el permiso venció, no aparece como conectada.

## 🛠️ Si algo no funciona

| Qué ves | Qué hacer |
| --- | --- |
| No aparece ninguna TV | Conecta el teléfono a la Wi-Fi de esa casa, deja la TV encendida y vuelve a escanear. La Toshiba y la JVC pueden estar en redes distintas. |
| La app busca una TV de otra casa | Esa IP quedó guardada en otra red. Abre la TV o escanea de nuevo en la Wi-Fi actual. |
| Sale una Google TV y la tuya es Fire TV | Entra igual si la IP es la de tu tele. En Fire TV escribe el PIN de la pantalla. |
| Pide PIN y no lo ves | Deja la TV encendida. Toca **Pedir PIN otra vez** y mira la pantalla: Fire TV y Vizio muestran 4 números; Google TV muestra 6 caracteres. |
| El PIN está vacío o es incorrecto | La app se queda en esa pantalla. La TV no se guarda ni queda conectada. Si la red falló, vuelve a escribir el mismo PIN. |
| La TV pide emparejar otra vez | El permiso anterior ya no vale. Toca **Emparejar**: el PIN aparece directo. Escríbelo de nuevo. |
| El escaneo se queda en Buscando | Toca **Escanear de nuevo**. Deja la TV encendida y en la misma Wi-Fi. |
| La Roku no obedece | En la TV activa **Control por apps móviles**. |
| Bluetooth no encuentra la TV | Enciende Bluetooth en el teléfono y en la TV, acepta el permiso, y vuelve a escanear. |
| La TV Bluetooth no acepta el mando | Esa tele no recibió el control HID. Prueba por Wi-Fi si está en la misma red. |
| El teléfono no tiene IR | Usa Wi-Fi o Bluetooth para Smart TV. Para aire o radio hace falta un teléfono con infrarrojo. |
| Instalaste encima y sigue la versión vieja | Cierra la app por completo y ábrela otra vez. Las firmas se ponen al día al abrir. |
| Samsung o LG no obedecen | Acepta el aviso en la TV y vuelve a pulsar el botón. |

## 🧱 Stack

- 🟨 Interfaz y lógica: HTML, CSS y JavaScript.
- 📱 App Android: Capacitor 9, con el plugin nativo `MaxBridge`.
- ☕ Nativo: Java, JDK 21, Android SDK, `minSdk` 24 y `compileSdk` 36.
- 📶 Red local: SSDP y DIAL para encontrar la TV. Fire TV usa el servicio remoto en el puerto 8009 y la API HTTPS en el 8080. Google TV y Android TV usan el mando remoto en los puertos 6467 y 6466. Vizio usa SmartCast en 7345 o 9000. Roku usa ECP. Samsung y LG usan WebSocket.
- 📶 Bluetooth: `BluetoothHidDevice` cuando el teléfono puede anunciarse como mando.
- 📡 Infrarrojo: `ConsumerIrManager` cuando el teléfono tiene emisor.
- 🧪 Pruebas: `node:test` para la interfaz y la lógica, y pruebas unitarias de Android.
- 🏗️ APK: Gradle. El archivo sale en `dist/MaxController-debug.apk`. El paquete usa `proto.css` y muestra una pantalla a la vez.

## 🧰 Para quien genera el APK

Hace falta Node, JDK 21 y Android SDK.

```bash
npm install
npm test
npm run apk
```

`npm install` deja un control en cada commit: corre las pruebas de JavaScript y las unitarias de Android. Si alguna falla, el commit no se crea.

El APK queda en `dist/MaxController-debug.apk`. La firma de publicación está en la carpeta `.android` del usuario, fuera del repositorio.

Para ver la app en el navegador:

```bash
python -m http.server 8777
```

Abre `http://127.0.0.1:8777/app/`.

Los bocetos de diseño están en `design/mocks/index.html`. La investigación técnica está en `docs/INVESTIGACION.md`.

Repositorio: https://github.com/RaffyRod/MaxController.git
