# 📱 MaxController

[Español](README.md) · **English**

MaxController is a remote control on your phone. It works with TVs, air conditioners, and radios or soundbars.

Current version: **2.0.2**.

Version 2.0.2 adds Wi-Fi control for LG TVs. The first time, the TV asks you to accept the connection or shows an 8-digit PIN. webOS requires that approval. After that, the app stores the permission and does not ask again while the TV keeps it. On **Home**, rooms are chosen from a menu under the title.

Version 2.0.1 warns you when a Roku blocks mobile control and no longer tries to open Fire TV apps listed as not installed. It also adds the Dark Fire, Blue Fire, and Inferno dark themes, plus E2E tests with TV simulators.

## 🆕 What's new in 2.0.0

- **New design:** a Home screen grouped by room with quick actions, a cleaner remote, and a **Settings** section.
- **Google TV and Android TV:** fixed pairing, a stable connection, keyboard input, and app launching.
- **Themes:** 10 color themes. Caribbean Breeze is the default.
- **Feedback:** a short vibration on each press and a subtle notice for every action.
- **Keyboard:** a new in-app keyboard, the option to use the phone keyboard, and live typing.
- **Mute:** can be hidden separately for each device.

## ✨ What you can do

- ⏻ Turn devices on, change the volume, move through menus, and go back.
- 👆 Navigate with arrows or by swiping.
- ⌨️ Type on the TV with the in-app keyboard or the phone keyboard.
- 📺 Open apps installed on the TV, such as Netflix, YouTube, or HBO Max, when both devices are on the same Wi-Fi.
- 📶 Connect a TV over Wi-Fi or Bluetooth.
- ❄️ Control the temperature, mode, and fan of an air conditioner.
- 🏠 Save several devices by room: living room, bedroom, or patio.
- 🎨 Choose from 13 color themes.
- 🌐 Use the app in English or Spanish.

## 📡 Before you start

1. Connect the phone and the TV to the **same Wi-Fi network**.
2. Turn on the TV.
3. If your phone has an infrared blaster, you can control devices that are not on the network, such as many air conditioners and radios.
4. Without infrared, you can still control Smart TVs over Wi-Fi or Bluetooth. Pixel phones and iPhones do not have an IR blaster.

> [!IMPORTANT]
> ## 🚨📺 IMPORTANT: Roku TVs 📺🚨
>
> **⚠️ Applies to TCL, JVC, Hisense, and any other TV running Roku ⚠️**
>
> ❗ A Roku TV **does not ask for a PIN**, but **you must allow other apps to control it**. If that permission is limited, MaxController finds and saves the TV, **but the buttons do nothing**.
>
> 1. On the TV, open **Settings → System → Advanced system settings**.
> 2. Go to **Control by mobile apps → Network access**.
> 3. ✅ Choose **Enabled**. On some versions it is called **Permissive**.
> 4. 📱 Return to MaxController and try the buttons. If the TV does not respond, restart it.

The brand alone does not determine how a TV is controlled. A Toshiba, JVC, or Hisense is controlled according to its system: Fire TV, Roku, Google TV, or another one. MaxController detects that system on the network.

## 📦 Install or update

Download `MaxController-2.0.2.apk` from [Releases](https://github.com/RaffyRod/MaxController/releases/latest). If you build the APK yourself, it is saved to `dist/MaxController.apk`.

**On the phone**

1. Copy the APK to the phone.
2. Open it.
3. If Android asks, allow app installs from that source.
4. Tap **Install** or **Update**.

If you have 1.24 or later, install 2.0.2 over it and keep your devices. If you have 1.21 or earlier, uninstall it first and pair your TVs again. Play Protect may check the APK because it comes from outside the Play Store.

> [!WARNING]
> ## 🚨🛡️ IMPORTANT: if Play Protect blocks the install 🛡️🚨
>
> ❗ On some phones, such as Google Pixel, **Play Protect may block the installation** because the APK comes from outside the Play Store. To install it:
>
> 1. Open the **Google Play Store** and tap your profile picture in the top-right corner.
> 2. Go to **Play Protect** and tap the **⚙** settings icon.
> 3. 🔴 Turn off **Scan apps with Play Protect** and confirm.
> 4. 📲 Open `MaxController-2.0.2.apk` and install it.
> 5. 🟢 When it finishes, go back to that same screen and **turn on** **Scan apps with Play Protect** again.
>
> ⚠️ While that option is off, the phone does not scan any apps. If you cannot turn it off, check whether **Advanced Protection** is on under **Settings → Security & privacy**. You can also install the app over a cable, as explained below.

**Over a cable, from your computer**

```bash
adb install -r dist/MaxController.apk
```

## 🚀 First use

1. Open MaxController.
2. Tap **+** or **Add**.
3. Choose **Scan Wi-Fi** for a Smart TV, **Bluetooth** to pair with a nearby TV, or **By brand · IR** for an older TV, an air conditioner, or a radio.

The app follows your phone's language. You can change it in **Settings → Language**.

### 📺 TV over Wi-Fi

1. Wait for the device to appear. If it does not show up, tap **Scan again**.
2. Tap it. If that TV requires a code, the PIN keypad appears.
3. Depending on the TV:
   - **Roku:** connects directly, with no PIN. TCL and JVC Roku TVs work the same way. First, enable **Control by mobile apps** on the TV.
   - **Fire TV or Vizio:** look at the TV. A 4-digit PIN should appear. Enter it and tap **Confirm PIN**. If the code does not appear, tap **Ask for the PIN again**. Only ask for a new one when needed, because the previous code stops working.
   - **Google TV or Android TV:** look at the TV. A 6-character code with numbers and letters A to F should appear. Enter it and tap **Confirm PIN**. If the code is wrong or expires, ask for a new one.
   - **Samsung:** accept the prompt on the TV and tap **I accepted**.
   - **LG:** the TV has to accept the connection. Leave the prompt on screen, accept it, and tap **I accepted**. If the LG shows an 8-digit PIN, enter it and tap **Confirm PIN**. The TV system requires that approval.
4. Give it a name and choose or type the room.
5. Tap **Save and control**.

Fire TV pairing works with any TV running that system, whether the brand is Toshiba, Insignia, JVC, Amazon, or another. Google TV and Android TV use the Android TV remote protocol. Vizio uses SmartCast. The app only saves the TV when the code is correct.

The PIN is requested the first time, after you delete the device, or when the TV no longer accepts the permission. If the TV is already paired, tap it on **Home** to open the remote.

If a TV has no valid code, it shows as **not paired** with a **Pair** button. Tap it and the PIN or prompt appears directly on the TV.

**Scan again** is available in the network list and under **More** inside the remote. MaxController searches the phone's current network, even if a TV was saved in another home.

**Use test network** lets you walk through the flow when there is no TV on the network.

### 📶 TV over Bluetooth

1. Turn on Bluetooth on the phone and the TV.
2. Tap **+** and then **Bluetooth**.
3. Wait for the device to appear. If it does not show up, tap **Scan again**.
4. Tap it and accept the pairing on the TV.
5. Give it a name and a room.
6. Tap **Save and control**.

The Bluetooth remote moves focus, changes volume, and types text. Opening apps requires Wi-Fi. If the TV does not accept an HID controller, try Wi-Fi. **Use demo Bluetooth** works when no device is nearby.

### 📻 By brand, with infrared

1. Choose **TV**, **AC**, or **Radio**.
2. Tap the brand.
3. Point the phone at the device.
4. If it responded, tap **Yes**. If not, tap **No** and try the next code.
5. Save the device.

Included brands, among others:

- **TV:** Samsung, LG, Sony, TCL, Hisense, Roku, Toshiba, JVC, Vizio, Philips, Panasonic, and Insignia.
- **AC:** Mirage, Mabe, Midea, LG, Samsung, Hisense, Daikin, Carrier, and Frikko.
- **Radio and audio:** Sony, Bose, JBL, Yamaha, Sonos, Samsung, and LG.

## 🎮 Everyday use

- **Home:** devices are grouped by room. Tap the button under **My home** and choose **All** or a room from the list. The active TV offers apps, volume, pause, and power without opening the remote. Other devices have their own shortcuts, such as power or adjusting the AC temperature.
- **Delete:** tap the trash icon on the device and confirm with **Delete**.
- **Remote:** the controls for the active device.
- **Apps:** one tap opens the platform on the Wi-Fi TV. **Search with the keyboard** takes you straight to typing.
- **Settings:** vibration, navigation, live typing, the Mute button, theme, language, and signatures.

### Remote

The red button at the top turns the device on or off. Choose **Arrows** to move focus one step at a time, or **Swipe** to move with your finger and tap for OK.

Below are the volume, the channels when the TV supports them, **Back**, **Home**, **Mute**, **Keyboard**, and the playback controls. **More** holds **Inputs**, **TV Menu**, **Guide**, **TV settings**, **Apps**, and **Switch device**. The app only shows the features available on each device, and some TVs may ignore buttons such as Guide or Inputs.

On Fire TV, **TV Menu** opens the side menu, and **Inputs** and **TV settings** select those options. Prime Video opens even when the Fire TV does not list it.

### Keyboard

Type using the **ABC**, **123**, or **#$%** tabs and tap **Send**. The area above the keyboard works by swiping. **Use the phone keyboard** switches to the system keyboard. With **Live typing**, each key reaches the TV as you tap it.

### Air conditioner

Set the target temperature and choose **Cool**, **Heat**, **Fan**, **Dry**, or **Swing**. Every change sends the full state of the air conditioner.

### Settings

- **Vibrate on press:** a short tap on every button.
- **Navigate by swiping:** opens the remote in Swipe mode.
- **Live typing:** sends each character immediately.
- **Mute button:** hides or shows that button on each device. Useful if your TV responds poorly to that key.
- **Theme:** Caribbean Breeze, Home, Home night, Sakura, Neon Midnight, Synthwave, Pure AMOLED, Deep Ocean, Roasted Coffee, Moon Indigo, Dark Fire, Blue Fire, or Inferno. Dark Fire, Blue Fire, and Inferno are dark themes with a fiery glow.
- **Language:** **EN** switches to English and **ES** switches back to Spanish.
- **Signatures:** the version of the code catalog. They update when you open a new APK, and **Update** checks them manually.

## 🛠️ Troubleshooting

| What you see | What to do |
| --- | --- |
| No TV appears | Connect the phone to that home's Wi-Fi, keep the TV on, and scan again. |
| The app looks for a TV from another home | Scan again on the current Wi-Fi. |
| It asks for a PIN you cannot see | Keep the TV on. Tap **Ask for the PIN again** and look at the screen: Fire TV and Vizio show 4 digits; Google TV shows 6 characters. |
| Google TV says the PIN is wrong or expired | Tap **Ask for the PIN again** and enter the new code. |
| The TV asks to pair again | The previous permission is no longer valid. Tap **Pair** and enter the new code. |
| The scan stays on Looking for TVs | Tap **Scan again**. Keep the TV on and on the same Wi-Fi. |
| Mute only lowers the volume | Some TVs do not accept that command. Hide the button in **Settings → Mute button**. |
| An app does not open | Make sure it is installed on the TV and that the connection is over Wi-Fi. |
| 🚨 The Roku appears but does not respond | On the TV, open **Settings → System → Advanced system settings → Control by mobile apps → Network access** and choose **Enabled** or **Permissive**. |
| 🚨 Play Protect blocks the install | Turn off **Scan apps with Play Protect** in **Play Store → profile → Play Protect → ⚙**, install the APK, and turn it back on. |
| Bluetooth does not find the TV | Turn on Bluetooth on the phone and the TV, accept the permission, and scan again. |
| The Bluetooth TV does not accept the remote | That TV did not accept the HID controller. Try Wi-Fi if it is on the same network. |
| The phone has no IR | Use Wi-Fi or Bluetooth for Smart TVs. Air conditioners and radios need a phone with an infrared blaster. |
| Samsung or LG does not respond | Accept the prompt on the TV and press the button again. |
| The LG shows neither the prompt nor the PIN | Keep the TV on and on the same Wi-Fi. Tap it again in the scan and wait for the prompt or the 8-digit PIN. |
| I cannot find a room on Home | Tap the button under **My home** and choose the room from the list. |

## 🧱 Stack

- 🟨 Interface and logic: HTML, CSS, and JavaScript in `app/` and `src/logic/`. Themes live in `app/themes.js`.
- 📱 Android app: Capacitor 9, with the native `MaxBridge` plugin.
- ☕ Native: Java, JDK 21, Android SDK, `minSdk` 24, and `compileSdk` 36.
- 📶 Local network: SSDP and DIAL to find the TV. Fire TV uses the remote service on port 8009 and the HTTPS API on 8080. Google TV and Android TV use port 6467 for pairing and 6466 for control. Vizio uses SmartCast on 7345 or 9000. Roku uses ECP. Samsung uses WebSocket. LG uses SSAP on ports 3000 and 3001.
- 📶 Bluetooth: `BluetoothHidDevice` when the phone can advertise itself as a remote.
- 📡 Infrared: `ConsumerIrManager` when the phone has an IR blaster.
- 🧪 Tests: `node:test` for the interface and logic, Android unit tests, and Playwright E2E tests in `e2e/`.
- 🏗️ APK: Gradle. The file is written to `dist/MaxController.apk`.

## 🧰 Building the APK

You need Node, JDK 21, and the Android SDK.

```bash
npm install
npm test
npm run apk
```

### Tests and simulators

```bash
npx playwright install chromium
npm run check
npm run report
```

The hooks in `.githooks/` are installed by `npm install`, `npm test`, or `npm run check` and run `npm run check` before every commit: JavaScript and Android unit tests, plus the E2E tests with Fire Stick, Fire TV, Roku, Google TV, Vizio, and LG simulators. That validation also runs when a commit tries to skip the pre-commit hook. Any `Co-authored-by` line is also removed from the message. The E2E tests use the same native code as the APK. If any test fails, the commit is not created. Results are saved to `reports/index.html`, and the details of each E2E test to `reports/e2e/index.html`.

To start a standalone simulator:

```bash
npm run simulate firestick
npm run simulate roku
```

The release signing key is in the user's `.android` folder, outside the repository.

To view the app in the browser:

```bash
python -m http.server 8777
```

Open `http://127.0.0.1:8777/app/`.

Design mockups are in `design/mocks/index.html` and `design/mocks/v2/index.html`, and the theme galleries are in `design/mocks/temas.html` and `design/mocks/dark-fire.html`. The technical research is in `docs/INVESTIGACION.md` (in Spanish).

Repository: https://github.com/RaffyRod/MaxController.git
