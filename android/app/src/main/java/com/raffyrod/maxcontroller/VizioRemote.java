package com.raffyrod.maxcontroller;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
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

final class VizioRemote {
    private static final String DEVICE_ID = "maxcontroller";
    private static final int[] PORTS = { 7345, 9000 };
    private final SharedPreferences prefs;
    private final Map<String, Session> sessions = new LinkedHashMap<>();

    VizioRemote(Context context) {
        prefs = context.getSharedPreferences("maxcontroller", Context.MODE_PRIVATE);
    }

    boolean speaks(String host, boolean quick) {
        return portFor(host, quick) > 0;
    }

    int portFor(String host, boolean quick) {
        int saved = prefs.getInt(portKey(host), 0);
        if (saved > 0 && answers(host, saved, quick)) return saved;
        int connectMs = quick ? 450 : 1500;
        int readMs = quick ? 450 : 2000;
        for (int port : PORTS) {
            if (answers(host, port, connectMs, readMs)) {
                prefs.edit().putInt(portKey(host), port).apply();
                return port;
            }
        }
        return 0;
    }

    void startPair(String host) throws Exception {
        int port = portFor(host, false);
        if (port <= 0) throw new Exception("La Vizio no abrió el emparejado");
        String body = request(host, port, "PUT", "/pairing/start",
            "{\"DEVICE_ID\":\"" + DEVICE_ID + "\",\"DEVICE_NAME\":\"MaxController\"}", null);
        if (result(body).equals("BLOCKED")) {
            request(host, port, "PUT", "/pairing/cancel",
                "{\"DEVICE_ID\":\"" + DEVICE_ID + "\",\"CHALLENGE_TYPE\":1,\"RESPONSE_VALUE\":\"1111\",\"PAIRING_REQ_TOKEN\":0}",
                null);
            body = request(host, port, "PUT", "/pairing/start",
                "{\"DEVICE_ID\":\"" + DEVICE_ID + "\",\"DEVICE_NAME\":\"MaxController\"}", null);
        }
        requireSuccess(body, "La Vizio no mostró el PIN");
        int token = jsonInt(body, "PAIRING_REQ_TOKEN");
        int challenge = jsonInt(body, "CHALLENGE_TYPE");
        if (token <= 0) throw new Exception("La Vizio no mostró el PIN");
        sessions.put(host, new Session(port, token, challenge <= 0 ? 1 : challenge));
    }

    String finishPair(String host, String pin) throws Exception {
        String clean = pin == null ? "" : pin.trim();
        if (clean.isEmpty()) throw new Exception("Escribe el PIN de la TV");
        if (!clean.matches("\\d{4}")) throw new Exception("PIN incorrecto");
        Session session = sessions.get(host);
        if (session == null) throw new Exception("Pide el PIN otra vez");
        String body = request(
            host,
            session.port,
            "PUT",
            "/pairing/pair",
            "{\"DEVICE_ID\":\"" + DEVICE_ID + "\",\"CHALLENGE_TYPE\":" + session.challenge
                + ",\"RESPONSE_VALUE\":\"" + clean + "\",\"PAIRING_REQ_TOKEN\":" + session.token + "}",
            null
        );
        String result = result(body);
        if ("PAIRING_DENIED".equals(result) || "CHALLENGE_INCORRECT".equals(result) || "VALUE_OUT_OF_RANGE".equals(result)) {
            throw new Exception("PIN incorrecto");
        }
        requireSuccess(body, "La TV no aceptó el emparejado");
        String auth = jsonField(body, "AUTH_TOKEN");
        if (auth.isEmpty()) throw new Exception("La TV no aceptó el emparejado");
        if (!tokenWorks(host, auth)) throw new Exception("La TV no aceptó el emparejado");
        sessions.remove(host);
        return auth;
    }

    boolean tokenWorks(String host, String token) {
        if (token == null || token.trim().isEmpty() || token.endsWith("-token")) return false;
        int port = portFor(host, false);
        if (port <= 0) return false;
        try {
            String body = request(host, port, "GET", "/state/device/power_mode", null, auth(token));
            return "SUCCESS".equals(result(body));
        } catch (Exception ignored) {
            return false;
        }
    }

    void command(String host, String token, String command, String target, String text) throws Exception {
        if (!tokenWorks(host, token)) throw new Exception("Falta emparejar la Vizio");
        int port = portFor(host, false);
        if ("launch".equals(command)) {
            launch(host, port, token, target);
            return;
        }
        if ("text".equals(command)) {
            String value = text == null ? "" : text;
            for (int i = 0; i < value.length(); i++) {
                char letter = value.charAt(i);
                if (letter == '"') continue;
                press(host, port, token, 0, letter);
            }
            return;
        }
        int[] key = vizioKey(command);
        press(host, port, token, key[0], key[1]);
    }

    private void launch(String host, int port, String token, String target) throws Exception {
        String spec = target == null ? "" : target.trim();
        String[] parts = spec.split(":", 3);
        if (parts.length < 2) throw new Exception("Esa app no tiene ID de Vizio");
        String message = parts.length == 3 && !parts[2].isEmpty() ? "\"" + parts[2].replace("\"", "") + "\"" : "null";
        String body = request(
            host,
            port,
            "PUT",
            "/app/launch",
            "{\"VALUE\":{\"APP_ID\":\"" + parts[1] + "\",\"MESSAGE\":" + message + ",\"NAME_SPACE\":" + parts[0] + "}}",
            auth(token)
        );
        requireSuccess(body, "La Vizio no abrió la app");
    }

    private void press(String host, int port, String token, int codeset, int code) throws Exception {
        String body = request(
            host,
            port,
            "PUT",
            "/key_command/",
            "{\"KEYLIST\":[{\"CODESET\":" + codeset + ",\"CODE\":" + code + ",\"ACTION\":\"KEYPRESS\"}]}",
            auth(token)
        );
        String result = result(body);
        if ("REQUIRES_PAIRING".equals(result)) throw new Exception("Falta emparejar la Vizio");
        requireSuccess(body, "La Vizio rechazó el control");
    }

    private boolean answers(String host, int port, boolean quick) {
        return answers(host, port, quick ? 450 : 1500, quick ? 450 : 2000);
    }

    private boolean answers(String host, int port, int connectMs, int readMs) {
        try {
            String body = request(host, port, "GET", "/state/device/power_mode", null, null, connectMs, readMs, true);
            return body != null;
        } catch (Exception ignored) {
            return false;
        }
    }

    private String request(String host, int port, String method, String path, String body, Map<String, String> headers) throws Exception {
        return request(host, port, method, path, body, headers, 4000, 5000, false);
    }

    private String request(
        String host,
        int port,
        String method,
        String path,
        String body,
        Map<String, String> headers,
        int connectMs,
        int readMs
    ) throws Exception {
        return request(host, port, method, path, body, headers, connectMs, readMs, false);
    }

    private String request(
        String host,
        int port,
        String method,
        String path,
        String body,
        Map<String, String> headers,
        int connectMs,
        int readMs,
        boolean allowHttpError
    ) throws Exception {
        HttpsURLConnection conn = (HttpsURLConnection) new URL("https://" + host + ":" + port + path).openConnection();
        trustLocal(conn);
        conn.setConnectTimeout(connectMs);
        conn.setReadTimeout(readMs);
        conn.setRequestMethod(method);
        conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
        if (headers != null) {
            for (Map.Entry<String, String> header : headers.entrySet()) conn.setRequestProperty(header.getKey(), header.getValue());
        }
        if (body != null || "PUT".equals(method) || "POST".equals(method)) {
            byte[] bytes = body == null ? new byte[0] : body.getBytes(StandardCharsets.UTF_8);
            conn.setDoOutput(true);
            conn.setFixedLengthStreamingMode(bytes.length);
            try (OutputStream out = conn.getOutputStream()) {
                out.write(bytes);
            }
        }
        int status = conn.getResponseCode();
        InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
        StringBuilder text = new StringBuilder();
        if (stream != null) {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) text.append(line);
            }
        }
        if (status >= 400 && !allowHttpError) throw new Exception(text.length() == 0 ? "HTTP " + status : text.toString());
        return text.toString();
    }

    private static Map<String, String> auth(String token) {
        Map<String, String> headers = new LinkedHashMap<>();
        headers.put("AUTH", token);
        return headers;
    }

    private static void requireSuccess(String body, String fallback) throws Exception {
        if ("SUCCESS".equals(result(body))) return;
        String result = result(body);
        throw new Exception(result.isEmpty() ? fallback : result);
    }

    private static String result(String body) {
        return jsonField(body, "RESULT").toUpperCase(Locale.US);
    }

    private static String jsonField(String body, String name) {
        if (body == null) return "";
        String key = "\"" + name + "\"";
        int start = body.indexOf(key);
        if (start < 0) return "";
        int colon = body.indexOf(':', start);
        int quote = body.indexOf('"', colon + 1);
        int end = body.indexOf('"', quote + 1);
        if (quote < 0 || end < 0) return "";
        return body.substring(quote + 1, end);
    }

    private static int jsonInt(String body, String name) {
        if (body == null) return 0;
        String key = "\"" + name + "\"";
        int start = body.indexOf(key);
        if (start < 0) return 0;
        int colon = body.indexOf(':', start);
        if (colon < 0) return 0;
        int index = colon + 1;
        while (index < body.length() && Character.isWhitespace(body.charAt(index))) index++;
        int end = index;
        while (end < body.length() && (Character.isDigit(body.charAt(end)) || body.charAt(end) == '-')) end++;
        if (end == index) return 0;
        return Integer.parseInt(body.substring(index, end));
    }

    private static int[] vizioKey(String command) throws Exception {
        if ("vol-down".equals(command)) return new int[] { 5, 0 };
        if ("vol-up".equals(command)) return new int[] { 5, 1 };
        if ("mute".equals(command)) return new int[] { 5, 4 };
        if ("down".equals(command)) return new int[] { 3, 0 };
        if ("left".equals(command)) return new int[] { 3, 1 };
        if ("ok".equals(command)) return new int[] { 3, 2 };
        if ("up".equals(command)) return new int[] { 3, 8 };
        if ("right".equals(command)) return new int[] { 3, 7 };
        if ("back".equals(command)) return new int[] { 4, 0 };
        if ("home".equals(command)) return new int[] { 4, 15 };
        if ("menu".equals(command)) return new int[] { 4, 8 };
        if ("input".equals(command) || (command != null && command.startsWith("hdmi"))) return new int[] { 7, 1 };
        if ("ch-down".equals(command)) return new int[] { 8, 0 };
        if ("ch-up".equals(command)) return new int[] { 8, 1 };
        if ("power".equals(command)) return new int[] { 11, 2 };
        if ("play".equals(command)) return new int[] { 2, 3 };
        if ("rewind".equals(command)) return new int[] { 2, 1 };
        if ("forward".equals(command)) return new int[] { 2, 0 };
        throw new Exception("Esa tecla no está en la Vizio");
    }

    private static String portKey(String host) {
        return "vizio-port-" + host;
    }

    private static void trustLocal(HttpsURLConnection conn) throws Exception {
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

    private static final class Session {
        final int port;
        final int token;
        final int challenge;

        Session(int port, int token, int challenge) {
            this.port = port;
            this.token = token;
            this.challenge = challenge;
        }
    }
}
