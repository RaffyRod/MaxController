package com.raffyrod.maxcontroller;

import android.content.Context;
import android.hardware.ConsumerIrManager;
import android.net.wifi.WifiManager;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.security.cert.X509Certificate;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import javax.net.ssl.HostnameVerifier;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;

@CapacitorPlugin(name = "MaxBridge")
public class MaxBridgePlugin extends Plugin {

    @PluginMethod
    public void capabilities(PluginCall call) {
        JSObject result = new JSObject();
        result.put("ir", hasIr());
        call.resolve(result);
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
    public void scan(PluginCall call) {
        getBridge().execute(() -> {
            JSObject result = new JSObject();
            JSArray devices = new JSArray();
            WifiManager wifi = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            WifiManager.MulticastLock lock = null;
            try {
                if (wifi != null) {
                    lock = wifi.createMulticastLock("maxcontroller-ssdp");
                    lock.setReferenceCounted(false);
                    lock.acquire();
                }
                Map<String, JSObject> found = new LinkedHashMap<>();
                discover(found, "ssdp:all");
                discover(found, "roku:ecp");
                discover(found, "urn:dial-multiscreen-org:service:dial:1");
                for (JSObject device : found.values()) devices.put(device);
                result.put("devices", devices);
                call.resolve(result);
            } catch (Exception error) {
                result.put("devices", devices);
                result.put("error", error.getMessage());
                call.resolve(result);
            } finally {
                if (lock != null && lock.isHeld()) lock.release();
            }
        });
    }

    @PluginMethod
    public void pairStart(PluginCall call) {
        getBridge().execute(() -> {
            JSObject result = new JSObject();
            String host = call.getString("host", "");
            String platform = call.getString("platform", "");
            try {
                if ("firetv".equals(platform)) {
                    http("POST", "http://" + host + ":8009/apps/FireTVRemote", null, null);
                    http(
                        "POST",
                        "https://" + host + ":8080/v1/FireTV/pin/display",
                        "{\"friendlyName\":\"Pulso\"}",
                        fireHeaders(null)
                    );
                } else if ("samsung".equals(platform) || "lg".equals(platform)) {
                    websocket(host, platform, null, null);
                }
                result.put("ok", true);
                call.resolve(result);
            } catch (Exception error) {
                result.put("ok", false);
                result.put("reason", error.getMessage());
                call.resolve(result);
            }
        });
    }

    @PluginMethod
    public void pairFinish(PluginCall call) {
        getBridge().execute(() -> {
            JSObject result = new JSObject();
            String host = call.getString("host", "");
            String platform = call.getString("platform", "");
            String pin = call.getString("pin", "");
            try {
                String token = platform + "-token";
                if ("firetv".equals(platform)) {
                    String body = http(
                        "POST",
                        "https://" + host + ":8080/v1/FireTV/pin/verify",
                        "{\"pin\":\"" + pin.replace("\"", "") + "\"}",
                        fireHeaders(null)
                    );
                    String parsed = jsonField(body, "description");
                    if (parsed == null || parsed.isEmpty() || "OK".equals(parsed)) {
                        result.put("ok", false);
                        call.resolve(result);
                        return;
                    }
                    token = parsed;
                } else if ("samsung".equals(platform) || "lg".equals(platform)) {
                    String paired = websocket(host, platform, null, null);
                    if (paired != null && !paired.isEmpty()) token = paired;
                }
                result.put("ok", true);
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
            JSObject result = new JSObject();
            String host = call.getString("host", "");
            String platform = call.getString("platform", "");
            String command = call.getString("command", "");
            String token = call.getString("token", "");
            String target = call.getString("target", "");
            String text = call.getString("text", "");
            try {
                if ("roku".equals(platform)) sendRoku(host, command, target, text);
                else if ("firetv".equals(platform)) sendFire(host, token, command, target, text);
                else if ("samsung".equals(platform) || "lg".equals(platform)) websocket(host, platform, token, command);
                else throw new Exception("Plataforma sin control Wi-Fi todavía");
                result.put("ok", true);
                call.resolve(result);
            } catch (Exception error) {
                result.put("ok", false);
                result.put("reason", error.getMessage());
                call.resolve(result);
            }
        });
    }

    private void sendRoku(String host, String command, String target, String text) throws Exception {
        if ("launch".equals(command)) {
            http("POST", "http://" + host + ":8060/launch/" + target, null, null);
            return;
        }
        if ("text".equals(command)) {
            for (char letter : text.toCharArray()) {
                http("POST", "http://" + host + ":8060/keypress/Lit_" + letter, null, null);
            }
            return;
        }
        http("POST", "http://" + host + ":8060/keypress/" + rokuKey(command), null, null);
    }

    private void sendFire(String host, String token, String command, String target, String text) throws Exception {
        http("POST", "http://" + host + ":8009/apps/FireTVRemote", null, null);
        Map<String, String> headers = fireHeaders(token);
        if ("launch".equals(command)) {
            http("POST", "https://" + host + ":8080/v1/FireTV/app/" + target, null, headers);
            return;
        }
        if ("text".equals(command)) {
            http("POST", "https://" + host + ":8080/v1/FireTV/text", "{\"text\":\"" + text.replace("\"", "") + "\"}", headers);
            return;
        }
        if ("play".equals(command)) {
            http("POST", "https://" + host + ":8080/v1/media?action=play", null, headers);
            return;
        }
        http("POST", "https://" + host + ":8080/v1/FireTV?action=" + fireKey(command), null, headers);
    }

    private String websocket(String host, String platform, String token, String command) throws Exception {
        int port = "lg".equals(platform) ? 3000 : 8001;
        String path = "lg".equals(platform)
            ? "/"
            : "/api/v2/channels/samsung.remote.control?name=" + Base64.encodeToString("Pulso".getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP)
                + (token != null && token.contains(".") ? "&token=" + token : "");
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), 2500);
            socket.setSoTimeout(4000);
            OutputStream out = socket.getOutputStream();
            InputStream in = socket.getInputStream();
            String key = Base64.encodeToString(("pulso-" + System.currentTimeMillis()).getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP);
            String handshake = "GET " + path + " HTTP/1.1\r\nHost: " + host + ":" + port
                + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: " + key
                + "\r\nSec-WebSocket-Version: 13\r\n\r\n";
            out.write(handshake.getBytes(StandardCharsets.UTF_8));
            out.flush();
            String headers = readHttpHeaders(in);
            if (!headers.contains("101")) throw new Exception("La TV no abrió el control");
            if ("lg".equals(platform)) {
                writeWs(out, "{\"type\":\"register\",\"payload\":{\"pairingType\":\"PROMPT\"}}");
            }
            String reply = readWs(in);
            if (command == null) return tokenFrom(reply, token);
            if ("lg".equals(platform)) {
                writeWs(out, "{\"type\":\"request\",\"id\":\"key\",\"uri\":\"ssap://system.notifications/createToast\",\"payload\":{\"message\":\"Pulso\"}}");
                writeWs(out, "{\"type\":\"button\",\"name\":\"" + lgKey(command) + "\"}");
            } else {
                writeWs(out, "{\"method\":\"ms.remote.control\",\"params\":{\"Cmd\":\"Click\",\"DataOfCmd\":\"" + samsungKey(command) + "\",\"Option\":\"false\",\"TypeOfRemote\":\"SendRemoteKey\"}}");
            }
            return tokenFrom(reply, token);
        }
    }

    private void discover(Map<String, JSObject> found, String target) throws Exception {
        byte[] query = (
            "M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 2\r\nST: " + target + "\r\n\r\n"
        ).getBytes(StandardCharsets.UTF_8);
        try (DatagramSocket socket = new DatagramSocket()) {
            socket.setSoTimeout(2200);
            socket.send(new DatagramPacket(query, query.length, InetAddress.getByName("239.255.255.250"), 1900));
            long end = System.currentTimeMillis() + 2200;
            byte[] buffer = new byte[2048];
            while (System.currentTimeMillis() < end) {
                DatagramPacket packet = new DatagramPacket(buffer, buffer.length);
                try {
                    socket.receive(packet);
                } catch (Exception timeout) {
                    break;
                }
                String body = new String(packet.getData(), 0, packet.getLength(), StandardCharsets.UTF_8);
                JSObject device = deviceFromSsdp(body, packet.getAddress().getHostAddress());
                if (device != null) found.put(device.getString("id"), device);
            }
        }
    }

    private JSObject deviceFromSsdp(String body, String fallbackHost) {
        String location = header(body, "LOCATION");
        String details = body;
        if (location != null && !location.isEmpty()) {
            try {
                details = body + "\n" + http("GET", location, null, null);
            } catch (Exception ignored) {
                details = body;
            }
        }
        String haystack = details.toLowerCase(Locale.US);
        String host = fallbackHost;
        if (location != null && !location.isEmpty()) {
            try {
                host = URI.create(location).getHost();
            } catch (Exception ignored) {
                host = fallbackHost;
            }
        }
        if (host == null || host.isEmpty()) return null;
        String platform;
        String brand;
        String pair;
        String name = xmlField(details, "friendlyName");
        if (haystack.contains("roku")) {
            platform = "roku";
            brand = haystack.contains("jvc") ? "JVC" : haystack.contains("tcl") ? "TCL" : haystack.contains("hisense") ? "Hisense" : "Roku";
            pair = "none";
        } else if (haystack.contains("amazon") || haystack.contains("fire tv") || haystack.contains("firetv") || haystack.contains("aft")) {
            platform = "firetv";
            brand = haystack.contains("toshiba") ? "Toshiba" : haystack.contains("insignia") ? "Insignia" : haystack.contains("jvc") ? "JVC" : "Fire TV";
            pair = "pin";
        } else if (haystack.contains("samsung")) {
            platform = "samsung";
            brand = "Samsung";
            pair = "approve";
        } else if (haystack.contains("webos") || haystack.contains("lge") || haystack.contains("lg ")) {
            platform = "lg";
            brand = "LG";
            pair = "approve";
        } else if (haystack.contains("vizio")) {
            platform = "vizio";
            brand = "Vizio";
            pair = "pin";
        } else if (haystack.contains("android") || haystack.contains("google") || haystack.contains("chromecast") || haystack.contains("dial")) {
            platform = "androidtv";
            brand = haystack.contains("sony") ? "Sony" : haystack.contains("tcl") ? "TCL" : haystack.contains("hisense") ? "Hisense" : "Google TV";
            pair = "pin";
        } else {
            return null;
        }
        if (name == null || name.isEmpty()) name = brand + " " + host;
        JSObject device = new JSObject();
        device.put("id", "wifi-" + host);
        device.put("name", name);
        device.put("brand", brand);
        device.put("kind", "tv");
        device.put("platform", platform);
        device.put("transport", "wifi");
        device.put("host", host);
        device.put("pair", pair);
        return device;
    }

    private String http(String method, String url, String body, Map<String, String> headers) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        if (conn instanceof HttpsURLConnection) trustLocal((HttpsURLConnection) conn);
        conn.setConnectTimeout(1800);
        conn.setReadTimeout(1800);
        conn.setRequestMethod(method);
        conn.setRequestProperty("Content-Type", "application/json");
        if (headers != null) {
            for (Map.Entry<String, String> header : headers.entrySet()) conn.setRequestProperty(header.getKey(), header.getValue());
        }
        if (body != null) {
            conn.setDoOutput(true);
            try (OutputStream out = conn.getOutputStream()) {
                out.write(body.getBytes(StandardCharsets.UTF_8));
            }
        }
        InputStream stream = conn.getResponseCode() >= 400 ? conn.getErrorStream() : conn.getInputStream();
        if (stream == null) return "";
        StringBuilder text = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) text.append(line).append('\n');
        }
        return text.toString();
    }

    private void trustLocal(HttpsURLConnection conn) throws Exception {
        TrustManager[] trust = new TrustManager[] {
            new X509TrustManager() {
                public void checkClientTrusted(X509Certificate[] chain, String authType) {}
                public void checkServerTrusted(X509Certificate[] chain, String authType) {}
                public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
            },
        };
        SSLContext context = SSLContext.getInstance("TLS");
        context.init(null, trust, new SecureRandom());
        conn.setSSLSocketFactory(context.getSocketFactory());
        HostnameVerifier allow = (hostname, session) -> true;
        conn.setHostnameVerifier(allow);
    }

    private Map<String, String> fireHeaders(String token) {
        Map<String, String> headers = new LinkedHashMap<>();
        headers.put("X-Api-Key", "0987654321");
        if (token != null && !token.isEmpty()) headers.put("X-Client-Token", token);
        return headers;
    }

    private String rokuKey(String command) {
        if ("vol-up".equals(command)) return "VolumeUp";
        if ("vol-down".equals(command)) return "VolumeDown";
        if ("mute".equals(command)) return "VolumeMute";
        if ("ch-up".equals(command)) return "ChannelUp";
        if ("ch-down".equals(command)) return "ChannelDown";
        if ("ok".equals(command)) return "Select";
        if ("back".equals(command)) return "Back";
        if ("home".equals(command)) return "Home";
        if ("play".equals(command)) return "Play";
        if ("rewind".equals(command)) return "Rev";
        if ("forward".equals(command)) return "Fwd";
        if ("up".equals(command)) return "Up";
        if ("down".equals(command)) return "Down";
        if ("left".equals(command)) return "Left";
        if ("right".equals(command)) return "Right";
        if ("power".equals(command)) return "Power";
        if (command != null && command.startsWith("hdmi")) return "InputHDMI" + command.substring(4);
        return "Home";
    }

    private String fireKey(String command) {
        if ("up".equals(command)) return "dpad_up";
        if ("down".equals(command)) return "dpad_down";
        if ("left".equals(command)) return "dpad_left";
        if ("right".equals(command)) return "dpad_right";
        if ("ok".equals(command)) return "select";
        if ("vol-up".equals(command)) return "volume_up";
        if ("vol-down".equals(command)) return "volume_down";
        if ("power".equals(command)) return "power";
        return command == null ? "home" : command.replace('-', '_');
    }

    private String samsungKey(String command) {
        if ("vol-up".equals(command)) return "KEY_VOLUP";
        if ("vol-down".equals(command)) return "KEY_VOLDOWN";
        if ("mute".equals(command)) return "KEY_MUTE";
        if ("ch-up".equals(command)) return "KEY_CHUP";
        if ("ch-down".equals(command)) return "KEY_CHDOWN";
        if ("ok".equals(command)) return "KEY_ENTER";
        if ("back".equals(command)) return "KEY_RETURN";
        if ("home".equals(command)) return "KEY_HOME";
        if ("power".equals(command)) return "KEY_POWER";
        if ("up".equals(command)) return "KEY_UP";
        if ("down".equals(command)) return "KEY_DOWN";
        if ("left".equals(command)) return "KEY_LEFT";
        if ("right".equals(command)) return "KEY_RIGHT";
        return "KEY_HOME";
    }

    private String lgKey(String command) {
        if ("ok".equals(command)) return "ENTER";
        if ("vol-up".equals(command)) return "VOLUMEUP";
        if ("vol-down".equals(command)) return "VOLUMEDOWN";
        if ("back".equals(command)) return "BACK";
        if ("home".equals(command)) return "HOME";
        return command == null ? "HOME" : command.toUpperCase(Locale.US).replace("-", "");
    }

    private String header(String body, String name) {
        for (String line : body.split("\r\n")) {
            int split = line.indexOf(':');
            if (split > 0 && line.substring(0, split).trim().equalsIgnoreCase(name)) return line.substring(split + 1).trim();
        }
        return "";
    }

    private String xmlField(String body, String name) {
        String open = "<" + name + ">";
        String close = "</" + name + ">";
        int start = body.indexOf(open);
        int end = body.indexOf(close);
        if (start < 0 || end <= start) return "";
        return body.substring(start + open.length(), end).trim();
    }

    private String jsonField(String body, String name) {
        String key = "\"" + name + "\"";
        int start = body.indexOf(key);
        if (start < 0) return "";
        int colon = body.indexOf(':', start);
        int quote = body.indexOf('"', colon + 1);
        int end = body.indexOf('"', quote + 1);
        if (quote < 0 || end < 0) return "";
        return body.substring(quote + 1, end);
    }

    private String tokenFrom(String reply, String fallback) {
        if (reply == null) return fallback;
        String token = jsonField(reply, "token");
        return token == null || token.isEmpty() ? fallback : token;
    }

    private String readHttpHeaders(InputStream in) throws Exception {
        StringBuilder text = new StringBuilder();
        int prev = 0;
        int cur;
        while ((cur = in.read()) != -1) {
            text.append((char) cur);
            if (prev == '\n' && cur == '\n') break;
            if (cur != '\r') prev = cur;
        }
        return text.toString();
    }

    private void writeWs(OutputStream out, String message) throws Exception {
        byte[] data = message.getBytes(StandardCharsets.UTF_8);
        out.write(0x81);
        if (data.length < 126) {
            out.write(0x80 | data.length);
        } else {
            out.write(0x80 | 126);
            out.write((data.length >> 8) & 0xff);
            out.write(data.length & 0xff);
        }
        byte[] mask = new byte[] { 1, 2, 3, 4 };
        out.write(mask);
        for (int i = 0; i < data.length; i++) out.write(data[i] ^ mask[i % 4]);
        out.flush();
    }

    private String readWs(InputStream in) throws Exception {
        int b1 = in.read();
        int b2 = in.read();
        if (b1 < 0 || b2 < 0) return "";
        int len = b2 & 0x7f;
        if (len == 126) len = (in.read() << 8) | in.read();
        byte[] data = new byte[len];
        int offset = 0;
        while (offset < len) {
            int read = in.read(data, offset, len - offset);
            if (read < 0) break;
            offset += read;
        }
        return new String(data, 0, offset, StandardCharsets.UTF_8);
    }

    private boolean hasIr() {
        ConsumerIrManager ir = irManager();
        return ir != null && ir.hasIrEmitter();
    }

    private ConsumerIrManager irManager() {
        return (ConsumerIrManager) getContext().getSystemService(Context.CONSUMER_IR_SERVICE);
    }
}
