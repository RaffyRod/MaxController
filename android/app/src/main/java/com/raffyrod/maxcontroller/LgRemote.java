package com.raffyrod.maxcontroller;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.security.cert.X509Certificate;
import android.util.Base64;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import javax.net.ssl.SNIHostName;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;
import org.json.JSONObject;

/** Controls LG webOS TVs over the SSAP websocket on ports 3000 and 3001. */
final class LgRemote {
    private static final String REGISTER = "{\"type\":\"register\",\"id\":\"register_0\",\"payload\":{\"forcePairing\":false,\"pairingType\":\"PROMPT\",\"manifest\":{\"manifestVersion\":1,\"appVersion\":\"1.1\",\"signed\":{\"created\":\"20140509\",\"appId\":\"com.lge.test\",\"vendorId\":\"com.lge\",\"localizedAppNames\":{\"\":\"LG Remote App\"},\"localizedVendorNames\":{\"\":\"LG Electronics\"},\"permissions\":[\"TEST_SECURE\",\"CONTROL_INPUT_TEXT\",\"CONTROL_MOUSE_AND_KEYBOARD\",\"READ_INSTALLED_APPS\",\"READ_LGE_SDX\",\"READ_NOTIFICATIONS\",\"SEARCH\",\"WRITE_SETTINGS\",\"WRITE_NOTIFICATION_ALERT\",\"CONTROL_POWER\",\"READ_CURRENT_CHANNEL\",\"READ_RUNNING_APPS\",\"READ_UPDATE_INFO\",\"UPDATE_FROM_REMOTE_APP\",\"READ_LGE_TV_INPUT_EVENTS\",\"READ_TV_CURRENT_TIME\"],\"serial\":\"2f930e2d2cfe083771f68e4fe7bb07\"},\"permissions\":[\"LAUNCH\",\"LAUNCH_WEBAPP\",\"APP_TO_APP\",\"CLOSE\",\"TEST_OPEN\",\"TEST_PROTECTED\",\"CONTROL_AUDIO\",\"CONTROL_DISPLAY\",\"CONTROL_INPUT_JOYSTICK\",\"CONTROL_INPUT_MEDIA_RECORDING\",\"CONTROL_INPUT_MEDIA_PLAYBACK\",\"CONTROL_INPUT_TV\",\"CONTROL_POWER\",\"READ_APP_STATUS\",\"READ_CURRENT_CHANNEL\",\"READ_INPUT_DEVICE_LIST\",\"READ_NETWORK_STATE\",\"READ_RUNNING_APPS\",\"READ_TV_CHANNEL_LIST\",\"WRITE_NOTIFICATION_TOAST\",\"READ_POWER_STATE\",\"READ_COUNTRY_INFO\",\"CONTROL_INPUT_TEXT\",\"CONTROL_MOUSE_AND_KEYBOARD\",\"READ_INSTALLED_APPS\",\"READ_SETTINGS\"],\"signatures\":[{\"signatureVersion\":1,\"signature\":\"eyJhbGdvcml0aG0iOiJSU0EtU0hBMjU2Iiwia2V5SWQiOiJ0ZXN0LXNpZ25pbmctY2VydCIsInNpZ25hdHVyZVZlcnNpb24iOjF9.hrVRgjCwXVvE2OOSpDZ58hR+59aFNwYDyjQgKk3auukd7pcegmE2CzPCa0bJ0ZsRAcKkCTJrWo5iDzNhMBWRyaMOv5zWSrthlf7G128qvIlpMT0YNY+n/FaOHE73uLrS/g7swl3/qH/BGFG2Hu4RlL48eb3lLKqTt2xKHdCs6Cd4RMfJPYnzgvI4BNrFUKsjkcu+WD4OO2A27Pq1n50cMchmcaXadJhGrOqH5YmHdOCj5NSHzJYrsW0HPlpuAx/ECMeIZYDh6RMqaFM2DXzdKX9NmmyqzJ3o/0lkk/N97gfVRLW5hA29yeAwaCViZNCP8iC9aO0q9fQojoa7NQnAtw==\"}]}}}";

    private final Map<String, Session> sessions = new LinkedHashMap<>();
    private final Map<String, Link> links = new LinkedHashMap<>();

    static boolean speaks(String host, boolean quick) {
        int timeout = quick ? 220 : 700;
        return LanHttp.portOpen(host, 3001, timeout) || LanHttp.portOpen(host, 3000, timeout);
    }

    /** Opens pairing and leaves the TV prompt on screen until the user accepts it. */
    synchronized String startPair(String host) throws Exception {
        close(host);
        Session session = open(host);
        sessions.put(host, session);
        send(session.main, register(""));
        long end = System.currentTimeMillis() + 8000;
        while (System.currentTimeMillis() < end) {
            JSONObject message = read(session.main, end);
            if (message == null) continue;
            String type = message.optString("type");
            if ("registered".equals(type)) {
                session.key = payload(message).optString("client-key");
                return "approve";
            }
            if ("error".equals(type)) throw new Exception("La LG rechazó el emparejado");
            String pairing = payload(message).optString("pairingType");
            if ("PIN".equalsIgnoreCase(pairing)) {
                session.pin = true;
                return "pin";
            }
            if ("PROMPT".equalsIgnoreCase(pairing) || "response".equals(type)) return "approve";
        }
        close(host);
        throw new Exception("La LG no mostró el aviso");
    }

    synchronized String finishPair(String host, String pin) throws Exception {
        Session session = sessions.get(host);
        if (session == null) throw new Exception("Pide el emparejado otra vez");
        if (session.key != null && !session.key.isEmpty()) {
            String key = session.key;
            close(host);
            return key;
        }
        if (session.pin) {
            String clean = pin == null ? "" : pin.trim();
            if (!clean.matches("\\d{8}")) throw new Exception("PIN incorrecto");
            send(session.main, "{\"type\":\"request\",\"id\":\"pin_0\",\"uri\":\"ssap://pairing/setPin\",\"payload\":{\"pin\":\"" + clean + "\"}}");
        }
        long end = System.currentTimeMillis() + (session.pin ? 8000 : 20000);
        while (System.currentTimeMillis() < end) {
            JSONObject message = read(session.main, end);
            if (message == null) continue;
            if ("registered".equals(message.optString("type"))) {
                String key = payload(message).optString("client-key");
                close(host);
                if (key == null || key.isEmpty()) throw new Exception("La LG no entregó el permiso");
                return key;
            }
            if ("error".equals(message.optString("type"))) {
                throw new Exception(session.pin ? "PIN incorrecto" : "La LG rechazó el emparejado");
            }
        }
        throw new Exception(session.pin ? "PIN incorrecto" : "Acepta el aviso en la TV");
    }

    synchronized boolean linked(String host, String token) {
        if (token == null || token.isEmpty() || token.endsWith("-token")) return false;
        try {
            Link link = connect(host, token);
            closeLink(link);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    synchronized void command(String host, String token, String command, String target, String text) throws Exception {
        Link link = links.get(host);
        if (link == null || !token.equals(link.key)) {
            if (link != null) closeLink(link);
            link = connect(host, token);
            links.put(host, link);
        }
        try {
            sendCommand(link, command, target, text);
        } catch (Exception error) {
            closeLink(link);
            links.remove(host);
            link = connect(host, token);
            links.put(host, link);
            sendCommand(link, command, target, text);
        }
    }

    private void sendCommand(Link link, String command, String target, String text) throws Exception {
        if ("launch".equals(command)) {
            request(link, "ssap://system.launcher/launch", "{\"id\":\"" + target + "\"}");
            return;
        }
        if ("text".equals(command)) {
            request(link, "ssap://com.webos.service.ime/insertText", "{\"text\":\"" + escape(text) + "\",\"replace\":0}");
            return;
        }
        if ("delete".equals(command)) {
            request(link, "ssap://com.webos.service.ime/deleteCharacters", "{\"count\":1}");
            return;
        }
        if ("power".equals(command)) {
            request(link, "ssap://system/turnOff", "{}");
            return;
        }
        button(link, RemoteKeys.lg(command));
    }

    private Link connect(String host, String token) throws Exception {
        Session session = open(host);
        send(session.main, register(token));
        long end = System.currentTimeMillis() + 8000;
        String key = "";
        while (System.currentTimeMillis() < end) {
            JSONObject message = read(session.main, end);
            if (message == null) continue;
            if ("registered".equals(message.optString("type"))) {
                key = payload(message).optString("client-key");
                break;
            }
            if ("error".equals(message.optString("type")) || "response".equals(message.optString("type"))) {
                quietClose(session.main);
                throw new Exception("La LG ya no reconoce este control");
            }
        }
        if (key.isEmpty()) {
            quietClose(session.main);
            throw new Exception("La LG ya no reconoce este control");
        }
        JSONObject pointer = request(session, "ssap://com.webos.service.networkinput/getPointerInputSocket", "{}");
        String path = "/";
        try {
            URI uri = URI.create(pointer.optString("socketPath"));
            if (uri.getRawPath() != null && !uri.getRawPath().isEmpty()) path = uri.getRawPath();
        } catch (Exception ignored) {
            path = "/";
        }
        Socket input = dial(session.host, session.port, session.secure, path);
        return new Link(session.main, input, key);
    }

    private JSONObject request(Session session, String uri, String payload) throws Exception {
        return request(new Link(session.main, null, ""), uri, payload);
    }

    private JSONObject request(Link link, String uri, String payload) throws Exception {
        String id = "req_" + (++link.seq);
        send(link.main, "{\"type\":\"request\",\"id\":\"" + id + "\",\"uri\":\"" + uri + "\",\"payload\":" + payload + "}");
        long end = System.currentTimeMillis() + 6000;
        while (System.currentTimeMillis() < end) {
            JSONObject message = read(link.main, end);
            if (message == null || !id.equals(message.optString("id"))) continue;
            if ("error".equals(message.optString("type"))) throw new Exception("La LG no aceptó ese botón");
            return payload(message);
        }
        throw new Exception("La TV no respondió en la red");
    }

    private void button(Link link, String name) throws Exception {
        if (link.input == null) throw new Exception("La LG no abrió el mando");
        byte[] data = ("type:button\nname:" + name + "\n\n").getBytes(StandardCharsets.UTF_8);
        writeFrame(link.input.getOutputStream(), data);
    }

    private Session open(String host) throws Exception {
        if (LanHttp.portOpen(host, 3001, 400)) {
            try {
                return new Session(host, 3001, true, dial(host, 3001, true, "/"));
            } catch (Exception ignored) {
                // Older sets only answer the plain websocket on port 3000.
            }
        }
        if (!LanHttp.portOpen(host, 3000, 500)) throw new Exception("La TV no respondió en la red");
        return new Session(host, 3000, false, dial(host, 3000, false, "/"));
    }

    private Socket dial(String host, int port, boolean secure, String path) throws Exception {
        Socket socket = secure ? tls(host, port) : new Socket();
        if (!secure) socket.connect(new InetSocketAddress(host, port), 2500);
        socket.setSoTimeout(4000);
        String key = Base64.encodeToString(("pulso-" + System.nanoTime()).getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP);
        String handshake = "GET " + path + " HTTP/1.1\r\nHost: " + host + ":" + port
            + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: " + key
            + "\r\nSec-WebSocket-Version: 13\r\n\r\n";
        socket.getOutputStream().write(handshake.getBytes(StandardCharsets.UTF_8));
        socket.getOutputStream().flush();
        if (!headers(socket.getInputStream()).contains("101")) {
            quietClose(socket);
            throw new Exception("La TV no abrió el control");
        }
        socket.setSoTimeout(1000);
        return socket;
    }

    private Socket tls(String host, int port) throws Exception {
        SSLContext context = SSLContext.getInstance("TLS");
        context.init(null, new TrustManager[] { new X509TrustManager() {
            public void checkClientTrusted(X509Certificate[] chain, String authType) {}
            public void checkServerTrusted(X509Certificate[] chain, String authType) {}
            public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
        } }, new SecureRandom());
        SSLSocket socket = (SSLSocket) context.getSocketFactory().createSocket();
        socket.connect(new InetSocketAddress(host, port), 2500);
        if (!host.matches("\\d+\\.\\d+\\.\\d+\\.\\d+")) {
            SSLParameters parameters = socket.getSSLParameters();
            parameters.setServerNames(Collections.singletonList(new SNIHostName(host)));
            socket.setSSLParameters(parameters);
        }
        socket.startHandshake();
        return socket;
    }

    private String register(String key) throws Exception {
        JSONObject message = new JSONObject(REGISTER);
        if (key != null && !key.isEmpty()) payload(message).put("client-key", key);
        return message.toString();
    }

    private void send(Socket socket, String message) throws Exception {
        writeFrame(socket.getOutputStream(), message.getBytes(StandardCharsets.UTF_8));
    }

    private void writeFrame(OutputStream out, byte[] data) throws Exception {
        writeFrame(out, data, 0x81);
    }

    private void writeFrame(OutputStream out, byte[] data, int opcode) throws Exception {
        ByteArrayOutputStream frame = new ByteArrayOutputStream();
        frame.write(opcode);
        if (data.length < 126) frame.write(0x80 | data.length);
        else {
            frame.write(0x80 | 126);
            frame.write((data.length >> 8) & 0xff);
            frame.write(data.length & 0xff);
        }
        byte[] mask = { 1, 2, 3, 4 };
        frame.write(mask);
        for (int i = 0; i < data.length; i++) frame.write(data[i] ^ mask[i % 4]);
        out.write(frame.toByteArray());
        out.flush();
    }

    private JSONObject read(Socket socket, long end) throws Exception {
        InputStream in = socket.getInputStream();
        while (System.currentTimeMillis() < end) {
            int first;
            try {
                first = in.read();
            } catch (java.net.SocketTimeoutException timeout) {
                return null;
            }
            if (first < 0) throw new Exception("La TV no respondió en la red");
            int second = in.read();
            int opcode = first & 0x0f;
            int length = second & 0x7f;
            if (length == 126) length = (in.read() << 8) | in.read();
            byte[] data = readFully(in, length);
            if (opcode == 0x9) {
                writeFrame(socket.getOutputStream(), data, 0x8a);
                continue;
            }
            if (opcode == 0x8) throw new Exception("La TV no respondió en la red");
            if (opcode != 0x1) continue;
            return new JSONObject(new String(data, StandardCharsets.UTF_8));
        }
        return null;
    }

    private byte[] readFully(InputStream in, int length) throws Exception {
        byte[] data = new byte[length];
        int offset = 0;
        while (offset < length) {
            int read = in.read(data, offset, length - offset);
            if (read < 0) throw new Exception("La TV no respondió en la red");
            offset += read;
        }
        return data;
    }

    private String headers(InputStream in) throws Exception {
        StringBuilder text = new StringBuilder();
        int previous = 0;
        int current;
        while ((current = in.read()) != -1) {
            text.append((char) current);
            if (previous == '\n' && current == '\n') break;
            if (current != '\r') previous = current;
        }
        return text.toString();
    }

    private JSONObject payload(JSONObject message) {
        Object value = message.opt("payload");
        return value instanceof JSONObject ? (JSONObject) value : new JSONObject();
    }

    private String escape(String text) {
        String value = text == null ? "" : text;
        return value.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n").replace("\r", "\\r");
    }

    private void close(String host) {
        Session session = sessions.remove(host);
        if (session != null) quietClose(session.main);
    }

    private void closeLink(Link link) {
        quietClose(link.main);
        if (link.input != null) quietClose(link.input);
    }

    private void quietClose(Socket socket) {
        try {
            socket.close();
        } catch (Exception ignored) {
            // The TV already dropped the socket.
        }
    }

    private static final class Session {
        final String host;
        final int port;
        final boolean secure;
        final Socket main;
        String key = "";
        boolean pin;

        Session(String host, int port, boolean secure, Socket main) {
            this.host = host;
            this.port = port;
            this.secure = secure;
            this.main = main;
        }
    }

    private static final class Link {
        final Socket main;
        final Socket input;
        final String key;
        int seq;

        Link(Socket main, Socket input, String key) {
            this.main = main;
            this.input = input;
            this.key = key;
        }
    }
}
