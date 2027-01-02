package com.raffyrod.maxcontroller;

import android.content.Context;
import android.hardware.ConsumerIrManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.view.HapticFeedbackConstants;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import java.util.List;
import java.util.Locale;

@CapacitorPlugin(name = "MaxBridge")
public class MaxBridgePlugin extends Plugin {
    private AndroidTvRemote androidTv;
    private VizioRemote vizio;
    private FireTvRemote fireTv;
    private RokuRemote roku;
    private WebRemote webRemote;
    private LgRemote lg;
    private LanScanner scanner;
    private BluetoothHidRemote bluetooth;
    private final Map<String, String> platforms = new HashMap<>();

    @Override
    public void load() {
        ensureRemotes();
    }

    @PluginMethod
    public void capabilities(PluginCall call) {
        ensureRemotes();
        JSObject result = new JSObject();
        result.put("ir", hasIr());
        result.put("bluetooth", bluetoothReady());
        result.put("localIp", scanner.localAddress());
        call.resolve(result);
    }

    @PluginMethod
    public void haptic(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            getBridge().getWebView().performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
            call.resolve();
        });
    }

    @PluginMethod
    public void theme(PluginCall call) {
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        String hex = call.getString("color", "");
        getBridge().executeOnMainThread(() -> {
            int color = hex != null && hex.matches("#[0-9a-fA-F]{6}") ? android.graphics.Color.parseColor(hex) : dark ? 0xFF15110F : 0xFFF6F2EC;
            getActivity().getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(color));
            getActivity().getWindow().getDecorView().setBackgroundColor(color);
            call.resolve();
        });
    }

    @PluginMethod
    public void transmit(PluginCall call) {
        JSObject result = new JSObject();
        ConsumerIrManager ir = irManager();
        if (ir == null || !ir.hasIrEmitter()) {
            result.put("ok", false);
            result.put("reason", "no-ir");
            call.resolve(result);
            return;
        }
        JSArray raw = call.getArray("pattern");
        Integer frequency = call.getInt("frequency", 38000);
        if (raw == null || raw.length() == 0) {
            call.reject("Falta el patrón IR");
            return;
        }
        try {
            int[] pattern = new int[raw.length()];
            for (int i = 0; i < raw.length(); i++) pattern[i] = raw.getInt(i);
            ir.transmit(frequency, pattern);
            result.put("ok", true);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("No se pudo emitir IR", error);
        }
    }

    @PluginMethod
    public void bluetoothScan(PluginCall call) {
        getBridge().execute(() -> {
            ensureRemotes();
            JSObject result = new JSObject();
            JSArray devices = new JSArray();
            try {
                bluetooth.ensureReady(getActivity());
                for (JSObject device : bluetooth.scan()) devices.put(device);
                result.put("devices", devices);
                result.put("ok", true);
                call.resolve(result);
            } catch (Exception error) {
                result.put("ok", false);
                result.put("devices", devices);
                result.put("reason", error.getMessage());
                call.resolve(result);
            }
        });
    }

    @PluginMethod
    public void scan(PluginCall call) {
        getBridge().execute(() -> {
            ensureRemotes();
            JSObject result = new JSObject();
            JSArray devices = new JSArray();
            try {
                List<String> hosts = new ArrayList<>();
                JSArray raw = call.getArray("hosts");
                if (raw != null) {
                    for (int i = 0; i < raw.length(); i++) hosts.add(raw.getString(i));
                }
                platforms.clear();
                for (JSObject device : scanner.scan(hosts)) devices.put(device);
                result.put("devices", devices);
                result.put("localIp", scanner.localAddress());
                call.resolve(result);
            } catch (Exception error) {
                result.put("devices", devices);
                result.put("error", error.getMessage());
                call.resolve(result);
            }
        });
    }

    @PluginMethod
    public void checkLink(PluginCall call) {
        getBridge().execute(() -> {
            ensureRemotes();
            JSObject result = new JSObject();
            String host = call.getString("host", "");
            String platform = call.getString("platform", "");
            String token = call.getString("token", "");
            boolean linked = false;
            try {
                if ("androidtv".equals(platform) && AndroidTvRemote.speaks(host, true)) {
                    platforms.put(host, "androidtv");
                    linked = keepOrRefresh(RemoteKeys.realPairToken(token), androidTv.linked(host), true);
                } else if (RokuRemote.speaks(host) || "roku".equals(platform)) {
                    linked = RokuRemote.speaks(host) || "roku".equals(platform);
                } else if (fireTv.speaks(host) || "firetv".equals(platform)) {
                    linked = keepOrRefresh(RemoteKeys.realFireToken(token), fireTv.tokenWorks(host, token), fireTv.speaks(host, true) || LanHttp.portOpen(host, 8080, 350));
                } else if ("vizio".equals(platform) || vizio.speaks(host, true)) {
                    linked = keepOrRefresh(token != null && !token.isEmpty(), vizio.tokenWorks(host, token), vizio.speaks(host, true));
                } else if ("lg".equals(platform) || LgRemote.speaks(host, true)) {
                    linked = keepOrRefresh(token != null && !token.isEmpty() && !token.endsWith("-token"), lg.linked(host, token), LgRemote.speaks(host, true));
                } else if ("androidtv".equals(platform) || AndroidTvRemote.speaks(host, true)) {
                    linked = keepOrRefresh(RemoteKeys.realPairToken(token), androidTv.linked(host), AndroidTvRemote.speaks(host, true));
                } else {
                    linked = token != null && !token.isEmpty();
                }
            } catch (Exception ignored) {
                linked = token != null && !token.isEmpty();
            }
            result.put("linked", linked);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void pairStart(PluginCall call) {
        getBridge().execute(() -> {
            ensureRemotes();
            JSObject result = new JSObject();
            String host = call.getString("host", "");
            String platform = call.getString("platform", "");
            try {
                if ("bluetooth".equals(platform)) {
                    bluetooth.ensureReady(getActivity());
                    bluetooth.connect(host);
                    result.put("ok", true);
                    result.put("platform", "bluetooth");
                    call.resolve(result);
                    return;
                }
                if (!scanner.onLocalLan(host)) {
                    throw new Exception("Esa TV está en otra red");
                }
                platform = scanner.resolvePlatform(host, platform);
                platforms.put(host, platform);
                if ("roku".equals(platform)) {
                    platform = "roku";
                } else if ("firetv".equals(platform)) {
                    fireTv.showPin(host);
                } else if ("lg".equals(platform)) {
                    result.put("pair", lg.startPair(host));
                } else if ("samsung".equals(platform)) {
                    webRemote.command(host, platform, null, null);
                } else if ("vizio".equals(platform)) {
                    vizio.startPair(host);
                } else if ("androidtv".equals(platform)) {
                    androidTv.startPair(host);
                } else if (!"roku".equals(platform)) {
                    throw new Exception("Esta TV pide un emparejado que todavía no está listo");
                }
                result.put("ok", true);
                result.put("platform", platform);
                call.resolve(result);
            } catch (Exception error) {
                result.put("ok", false);
                result.put("reason", pairReason(error.getMessage()));
                call.resolve(result);
            }
        });
    }

    @PluginMethod
    public void pairFinish(PluginCall call) {
        getBridge().execute(() -> {
            ensureRemotes();
            JSObject result = new JSObject();
            String host = call.getString("host", "");
            String platform = call.getString("platform", "");
            String pin = call.getString("pin", "");
            try {
                if ("bluetooth".equals(platform)) {
                    bluetooth.ensureReady(getActivity());
                    bluetooth.connect(host);
                    result.put("ok", true);
                    result.put("platform", "bluetooth");
                    result.put("token", "bt-" + host);
                    call.resolve(result);
                    return;
                }
                platform = knownPlatform(host, platform);
                String token = "";
                if ("firetv".equals(platform)) {
                    String clean = pin == null ? "" : pin.trim();
                    if (clean.isEmpty()) {
                        result.put("ok", false);
                        result.put("reason", "Escribe el PIN de la TV");
                        call.resolve(result);
                        return;
                    }
                    if (!clean.matches("\\d{4}")) {
                        result.put("ok", false);
                        result.put("reason", "PIN incorrecto");
                        call.resolve(result);
                        return;
                    }
                    String body;
                    try {
                        body = fireTv.verifyPin(host, clean);
                    } catch (Exception error) {
                        result.put("ok", false);
                        result.put("reason", fireTv.pairReason(error.getMessage()));
                        call.resolve(result);
                        return;
                    }
                    String parsed = LanHttp.jsonField(body, "description");
                    if (!RemoteKeys.realFireToken(parsed)) {
                        result.put("ok", false);
                        result.put("reason", body == null || body.trim().isEmpty()
                            ? "La TV no respondió. Prueba el mismo PIN otra vez."
                            : "PIN incorrecto");
                        call.resolve(result);
                        return;
                    }
                    if (!fireTv.tokenWorks(host, parsed)) {
                        result.put("ok", false);
                        result.put("reason", "La TV no aceptó el emparejado");
                        call.resolve(result);
                        return;
                    }
                    token = parsed;
                } else if ("vizio".equals(platform)) {
                    token = vizio.finishPair(host, pin);
                } else if ("androidtv".equals(platform)) {
                    token = androidTv.finishPair(host, pin);
                } else if ("lg".equals(platform)) {
                    token = lg.finishPair(host, pin);
                } else if ("samsung".equals(platform)) {
                    String paired = webRemote.command(host, platform, null, null);
                    token = paired != null && !paired.isEmpty() ? paired : platform + "-token";
                } else if ("roku".equals(platform)) {
                    token = "roku-" + host;
                } else {
                    result.put("ok", false);
                    result.put("reason", "No pude emparejar esta TV");
                    call.resolve(result);
                    return;
                }
                result.put("ok", true);
                result.put("platform", platform);
                result.put("token", token);
                call.resolve(result);
            } catch (Exception error) {
                result.put("ok", false);
                result.put("reason", error.getMessage());
                call.resolve(result);
            }
        });
    }

    @PluginMethod
    public void command(PluginCall call) {
        getBridge().execute(() -> {
            ensureRemotes();
            JSObject result = new JSObject();
            String host = call.getString("host", "");
            String platform = call.getString("platform", "");
            String command = call.getString("command", "");
            String token = call.getString("token", "");
            String target = call.getString("target", "");
            String text = call.getString("text", "");
            try {
                if ("bluetooth".equals(platform) || "bluetooth".equals(call.getString("transport", ""))) {
                    bluetooth.ensureReady(getActivity());
                    bluetooth.command(host, command, text);
                    result.put("ok", true);
                    call.resolve(result);
                    return;
                }
                platform = knownPlatform(host, platform);
                if ("roku".equals(platform)) roku.command(host, command, target, text);
                else if ("firetv".equals(platform)) fireTv.command(host, token, command, target, text);
                else if ("vizio".equals(platform)) vizio.command(host, token, command, target, text);
                else if ("androidtv".equals(platform)) androidTv.command(host, command, target, text);
                else if ("lg".equals(platform)) lg.command(host, token, command, target, text);
                else if ("samsung".equals(platform)) webRemote.command(host, platform, token, command);
                else throw new Exception("Esta TV todavía no se puede controlar por Wi-Fi");
                result.put("ok", true);
                call.resolve(result);
            } catch (Exception error) {
                platforms.remove(host);
                result.put("ok", false);
                result.put("reason", commandReason(error.getMessage()));
                call.resolve(result);
            }
        });
    }

    private String knownPlatform(String host, String platform) {
        String known = platforms.get(host);
        if (known != null) return known;
        String resolved = scanner.resolvePlatform(host, platform);
        platforms.put(host, resolved);
        return resolved;
    }

    private boolean keepOrRefresh(boolean hasToken, boolean tokenWorks, boolean reachable) {
        if (!hasToken) return false;
        if (tokenWorks) return true;
        return !reachable;
    }

    private String pairReason(String reason) {
        String mapped = commandReason(reason);
        if (mapped == null || mapped.isEmpty()) return "La TV no respondió en la red";
        return mapped;
    }

    private String commandReason(String reason) {
        String text = reason == null ? "" : reason.toLowerCase(Locale.US);
        if (text.contains("unauthorized") || text.contains("invalid client token") || text.contains("missing client token")) {
            return "La Fire TV ya no reconoce este control";
        }
        if (text.contains("requires_pairing")) return "Falta emparejar la Vizio";
        if (text.contains("failed to connect") || text.contains("econnrefused") || text.contains("timed out") || text.contains("ehostunreach") || text.contains("enetunreach")) {
            return "La TV no respondió en la red";
        }
        if (text.contains("bad arguments") || text.contains("\"description\"")) {
            return "La TV no aceptó ese botón";
        }
        return reason;
    }

    private void ensureRemotes() {
        if (androidTv == null) androidTv = new AndroidTvRemote();
        if (vizio == null) vizio = new VizioRemote(getContext());
        if (fireTv == null) fireTv = new FireTvRemote();
        if (roku == null) roku = new RokuRemote();
        if (webRemote == null) webRemote = new WebRemote();
        if (lg == null) lg = new LgRemote();
        if (scanner == null) scanner = new LanScanner(getContext(), fireTv, vizio);
        if (bluetooth == null) bluetooth = new BluetoothHidRemote(getContext());
    }

    private boolean bluetoothReady() {
        if (bluetooth == null) bluetooth = new BluetoothHidRemote(getContext());
        return bluetooth.available();
    }

    private boolean hasIr() {
        ConsumerIrManager ir = irManager();
        return ir != null && ir.hasIrEmitter();
    }

    private ConsumerIrManager irManager() {
        return (ConsumerIrManager) getContext().getSystemService(Context.CONSUMER_IR_SERVICE);
    }
}
