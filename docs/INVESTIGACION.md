# Pulso — investigación técnica y UX

## Qué hace realmente una app de control remoto

No existe un protocolo único. Las apps del mercado combinan **tres transportes** y un **catálogo de firmas**:

| Transporte | Qué controla | Requisito | Cómo se empareja |
|---|---|---|---|
| **Infrarrojo (IR)** | TV no smart, AC, ventilador, DVD, proyector, barra de sonido | Emisor IR en el teléfono **o** hub Wi-Fi (Broadlink RM4, USB-C IR) | Elegir tipo + marca → probar códigos Power → Sí/No |
| **Wi-Fi (misma red)** | Smart TV según su sistema: Samsung, LG, Roku, Google TV, Fire TV, VIDAA, Vizio, Sony | Teléfono y dispositivo en la misma red | Escaneo SSDP/mDNS → prompt en TV o PIN |
| **Bluetooth HID** | Algunas TV, cajas y barras (teclado/control) | Android 9+ `BluetoothHidDevice` | Emparejar como periférico; la app debe estar en primer plano |

Fuentes de referencia: Mi Remote (Xiaomi), Peel, SURE, AnyMote, Broadlink, Google TV, Roomie Remote, BluConnect.

## Cómo lo hacen las apps existentes

### IR (Mi Remote, Peel, SURE, Broadlink)

1. Usuario elige categoría (TV, AC, caja…).
2. Elige marca (Samsung, LG, Mabe, Carrier…).
3. La app envía Power con el primer juego de códigos y pregunta **“¿Respondió?”**.
4. Si no, prueba el siguiente set. Xiaomi a veces **mantiene pulsado** y cicla códigos.
5. Si ningún set funciona: **aprender** apuntando el control original al receptor IR (hub) o guardar el dispositivo como “aprendido botón a botón”.
6. Guardar nombre + habitación para no repetir el wizard.

**AC es distinto a TV.** Un control de TV manda un código fijo por botón. Un AC manda **todo el estado** (encendido, modo, temperatura, ventilador, swing) en cada pulsación. La app debe guardar el último estado y reenviar el frame completo. IR es unidireccional: la UI muestra lo que envió, no lo que el AC confirmó.

### Wi-Fi (Google TV, apps Samsung/LG, Peel sin IR)

1. Pedir permiso de red local / Wi-Fi y explicar **misma red**.
2. Escanear (SSDP + mDNS). Mostrar dispositivos encontrados en vivo.
3. Emparejar:
   - Samsung 2016+: Allow/Deny en la TV, guardar token.
   - LG webOS: prompt en TV, guardar client-key.
   - Android TV / Google TV: código hex de 6 caracteres en pantalla.
   - Roku: sin PIN; a veces hay que activar “Control by mobile apps”.
4. Guardar IP, MAC, UUID y credenciales cifradas. Al abrir de nuevo, reconectar sin volver a pedir PIN.

### Bluetooth

El teléfono se anuncia como control HID. Sirve como respaldo cuando no hay red. Limitaciones: una sola app HID a la vez, se cae si la app pasa a segundo plano, y muchas TV no descubren un teléfono cuya clase Bluetooth es “phone”.

## Hardware: límite real del APK

- **Con IR integrado:** casi todos Xiaomi/Redmi/POCO recientes, varios Honor/Huawei/Infinix/TECNO. Pixel, iPhone y Galaxy recientes **no tienen IR**.
- **Sin IR:** la app igual controla Smart TV por Wi-Fi. Para AC/TV IR hace falta un hub (Broadlink u otro) o un dongle USB-C.
- La app debe detectar el emisor al inicio (`ConsumerIrManager`) y ofrecer el camino correcto, no un error seco.

## Firmas y actualizaciones (lo que el usuario pidió)

Las apps serias **no meten todo el catálogo en el APK para siempre**. Flujo típico (SURE, Mi Remote, Flipper):

1. APK incluye un **paquete base** (marcas comunes + protocolos).
2. Al agregar un dispositivo, si hay red, baja el set de esa marca.
3. Pantalla **Firmas**: versión, fecha, botón Actualizar, changelog, modo sin conexión.
4. Pack versionado (`catalog-2026.12.1.json` + hashes) desde CDN propio.
5. Fallback: **aprender códigos** y guardarlos localmente; opcionalmente enviarlos (con permiso) para mejorar el catálogo.

Bases abiertas útiles: `probonopd/irdb` (aviso de licencia + atribución), Flipper IRDB, LIRC/Pronto Hex. AC stateful: encoders por marca (IRremoteESP8266 / pyhvac como referencia de protocolo, no para copiar a ciegas).

SURE dejó de servir su nube IR y la app quedó a medias: por eso el catálogo local + actualización explícita es un requisito de producto, no un extra.

## La marca no define el protocolo

Toshiba, JVC, Hisense, TCL, Insignia y Philips **no se controlan por el logo**. Se controlan por el sistema que trae la TV:

| Sistema en la TV | Marcas frecuentes | Cómo se encuentra | Cómo se empareja | Qué puede hacer |
|---|---|---|---|---|
| **Fire TV** | Toshiba Fire TV, Insignia, algunos JVC y Hisense | DIAL/SSDP y mDNS de Amazon; hay que leer fabricante y nombre, no solo la palabra DIAL | PIN de 4 dígitos en pantalla | D-pad, Home, Back, teclado, abrir apps |
| **Roku TV** | Roku, JVC de EE. UU. (modelos LT-), TCL y Hisense Roku | SSDP `roku:ecp` | Casi nunca pide PIN; a veces hay que activar control por apps | Teclas y lanzar canales |
| **Google TV / Android TV** | Sony reciente, TCL Google TV, Chromecast, algunas Toshiba | mDNS del mando de Android TV y DIAL | Código en pantalla | Teclas, texto y apps |
| **Samsung Tizen** | Samsung | SSDP Samsung | Aceptar en la TV | Teclas y apps |
| **LG webOS** | LG | SSDP webOS | Aceptar en la TV | Teclas y apps |
| **VIDAA** | Hisense, Toshiba y JVC fuera de Fire/Roku/Google | SSDP/mDNS del fabricante | PIN en la TV | Teclas y apps |
| **Vizio SmartCast** | Vizio | DIAL o mDNS Vizio | PIN en la TV | Teclas, entradas y apps |
| **Solo IR** | TV vieja sin sistema smart | No aparece en el escaneo Wi-Fi | Elegir marca y probar Power | Teclas; no abre Netflix |

El escaneo actual de Pulso es limitado por tres motivos:

1. Busca `ssdp:all` y `roku:ecp`, pero clasifica cualquier respuesta DIAL como **Google TV**.
2. No lee el nombre real del equipo. Un Fire TV responde DIAL con un servidor Linux genérico, así que puede salir como Google TV o perderse.
3. No busca Fire TV, Vizio, VIDAA ni Sony por su servicio propio, y el catálogo IR todavía no incluye Toshiba ni JVC.

Una Toshiba Fire TV **sí puede funcionar por Wi-Fi**, con el mismo camino que usa la app oficial de Fire TV: misma red, PIN en pantalla y token guardado. Si el teléfono tiene IR, también puede usar los códigos infrarrojos de Toshiba Fire TV. El volumen de Fire TV a veces lo resuelve el propio televisor, no el stick.

## Guardar dispositivos

Cada dispositivo guardado debe persistir:

- id, nombre, habitación, tipo (TV, AC, caja, proyector…)
- transporte preferido y fallback (Wi-Fi → IR)
- marca, modelo, id del codeset / protocolo
- para Wi-Fi: host, MAC, UUID, token/cert
- para AC: último estado IR
- última conexión y si necesita re-emparejar

UX ganadora: **abrir la app → tocar el dispositivo guardado → controlar**. Emparejar es un flujo de una sola vez.

## UX / UI que funciona en controles remotos

- Onboarding corto: misma Wi-Fi, IR sí/no, permisos con motivo.
- Home = dispositivos guardados, no un wizard.
- Controles primarios en la **mitad inferior** (pulgar).
- Botones grandes, háptica, teclas de volumen del teléfono → volumen de la TV.
- Numpad, teclado y apps detrás de un segundo nivel.
- Estados claros: buscando, encontrado, mira la TV, PIN, listo, sin red, token vencido.
- Habitaciones opcionales; no bloquear el primer uso.
- Tablet: lista a la izquierda, control a la derecha.
- Accesible: contraste, TalkBack, no depender solo del color.

## Propuestas de mocks

1. **A · Mando** — metáfora de control físico, oscuro, un dispositivo a la vez.
2. **B · Casa** — habitaciones y tarjetas, estilo smart home.
3. **C · Radar** — escaneo primero, luego guardar.
4. **D · Pulgar** — lo esencial enorme, pensado para uso diario con una mano.

Recomendación de producto: **B para organizar + D para el control diario**. El wizard de alta puede ser el de **C**.

## UI de control y streaming (investigación extra)

Las apps que mejor se usan todos los días no esconden el mando:

- **Google TV / Chromecast físico:** D-pad arriba; botones dedicados Netflix y YouTube.
- **Google TV en el teléfono:** trackpad o D-pad intercambiable, Home, Back, volumen, teclado del celular cuando la TV pide texto.
- **Samsung SmartThings:** tarjeta de la TV → icono de mando; D-pad o touchpad; al deslizar aparecen apps, programas y entradas HDMI.
- **Roku app:** pestaña Remote siempre visible; atajos de apps; teclado del teléfono; recientes / seguir viendo.
- **TrueRemote / Zapp:** fila editable de plataformas (Netflix, Prime, Disney+, YouTube). Un toque lanza la app en la TV.

Patrón aplicado a la propuesta B:

1. Pestaña **Control** en la barra inferior, no solo al entrar por la tarjeta.
2. Fila de streaming en Casa y dentro del mando.
3. Pestaña **Apps** con parrilla de plataformas.
4. D-pad y Touch en el mismo control.
5. Teclado del celular para buscar.
6. Lanzar apps requiere Smart TV por Wi-Fi. Una TV solo IR recibe teclas, no “abrir Netflix”.
