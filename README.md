# MaxController

MaxController es un control remoto en el teléfono. Sirve para la TV, el aire acondicionado y la radio o barra de sonido.

No hace falta desinstalar la versión anterior. Si ya tienes MaxController, instala el APK nuevo encima: la app se actualiza y conserva tus dispositivos.

## Qué puedes hacer

- Encender, cambiar volumen, moverte por el menú, volver atrás y elegir HDMI.
- Abrir Netflix, YouTube, Prime Video y otras apps cuando la TV está en la misma Wi-Fi.
- Subir o bajar la temperatura del aire acondicionado.
- Guardar varios equipos por habitación: sala, cuarto o patio.
- Usar modo claro u oscuro.

## Antes de empezar

1. Conecta el teléfono y la TV a la **misma red Wi-Fi**.
2. Enciende la TV.
3. Si tu teléfono tiene infrarrojo, podrás controlar equipos que no aparecen en la red, como muchos aires y radios.
4. Si el teléfono no tiene infrarrojo, igual puedes controlar Smart TV por Wi-Fi. Un Pixel o un iPhone no emiten IR.

La marca sola no alcanza. Una Toshiba, una JVC o una Hisense se controlan por el sistema que traen: Fire TV, Roku, Google TV u otro. MaxController busca ese sistema en la red.

## Instalar o actualizar

El archivo es `dist/MaxController-debug.apk`.

**En el teléfono**

1. Copia el APK al teléfono.
2. Ábrelo.
3. Si Android pregunta, permite instalar apps de ese origen.
4. Toca **Actualizar** o **Instalar**.

Si ya había una versión, Android la reemplaza. No borres los datos: ahí quedan tus TV, aires y radios guardados.

**Con cable, desde la computadora**

```bash
adb install -r dist/MaxController-debug.apk
```

`-r` actualiza la app instalada y mantiene tus dispositivos.

Al abrirla después de actualizar, MaxController carga las firmas nuevas solo. En **Firmas** verás la versión del catálogo.

## Primer uso

1. Abre MaxController.
2. Toca **Agregar**.
3. Elige **Escanear Wi-Fi** si la TV es Smart TV, o **Por marca · IR** para TV antigua, aire o radio.

### TV por Wi-Fi

1. Espera a que aparezca el equipo.
2. Tócalo.
3. Según la TV:
   - **Roku:** entra directo.
   - **Fire TV, Google TV o Vizio:** escribe el PIN que sale en la pantalla.
   - **Samsung o LG:** acepta el aviso en la TV.
4. Ponle nombre y habitación.
5. Toca **Guardar y controlar**.

Si no aparece tu TV, confirma que el teléfono y la TV están en la misma red. En Fire TV, el nombre a veces sale genérico: fíjate en la IP y en el sistema, no solo en la palabra Google TV.

En el emulador no hay TVs reales. Ahí puedes usar **Usar red de prueba**.

### Por marca, con infrarrojo

1. Elige **TV**, **AC** o **Radio**.
2. Toca la marca.
3. Apunta el teléfono al equipo.
4. Si respondió, toca **Sí**. Si no, toca **No** y prueba el siguiente código.
5. Guarda el dispositivo.

Marcas incluidas, entre otras:

- **TV:** Samsung, LG, Sony, TCL, Hisense, Roku, Toshiba, JVC, Vizio, Philips, Panasonic e Insignia.
- **AC:** Mirage, Mabe, Midea, LG, Samsung, Hisense, Daikin, Carrier y Frikko.
- **Radio y audio:** Sony, Bose, JBL, Yamaha, Sonos, Samsung y LG.

## Uso diario

- **Casa:** tus dispositivos y un acceso rápido a las apps.
- **Control:** el mando de la TV o del aire.
- **Apps:** un toque abre la plataforma en la TV Wi-Fi. Una TV que solo recibe infrarrojo no puede abrir Netflix desde la app.
- **Firmas:** versión de los códigos. Si instalaste un APK nuevo, se actualizan al abrir. El botón **Actualizar** sirve si el catálogo quedó atrasado.

El botón de atrás, HDMI y las entradas están en el mando. En el aire, cada cambio reenvía el estado completo: encendido, modo y temperatura.

## Si algo no funciona

| Qué ves | Qué hacer |
| --- | --- |
| No aparece ninguna TV | Misma Wi-Fi, TV encendida, y vuelve a escanear. |
| Sale una Google TV y la tuya es Fire TV | Entra igual si la IP es la de tu tele. En Fire TV escribe el PIN de la pantalla. |
| Pide PIN y no lo ves | Mira la TV. En Fire TV el código tiene 4 números. |
| El teléfono no tiene IR | Usa Wi-Fi para Smart TV. Para aire o radio hace falta un teléfono con infrarrojo. |
| Instalaste encima y sigue la versión vieja | Cierra la app por completo y ábrela otra vez. Las firmas se ponen al día al abrir. |
| Samsung o LG no obedecen | Acepta el aviso en la TV y vuelve a pulsar el botón. |

## Para quien genera el APK

Hace falta Node, JDK 21 y Android SDK.

```bash
npm install
npm test
npm run apk
```

El APK queda en `dist/MaxController-debug.apk`.

Para ver la app en el navegador:

```bash
python -m http.server 8777
```

Abre `http://127.0.0.1:8777/app/`.

Los bocetos de diseño están en `design/mocks/index.html`. La investigación técnica está en `docs/INVESTIGACION.md`.

Repositorio: https://github.com/RaffyRod/MaxController.git
