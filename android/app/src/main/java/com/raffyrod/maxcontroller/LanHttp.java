package com.raffyrod.maxcontroller;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.security.cert.X509Certificate;
import java.util.Map;
import javax.net.ssl.HostnameVerifier;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;

final class LanHttp {
    private LanHttp() {}

    static String request(String method, String url, String body, Map<String, String> headers) throws Exception {
        return request(method, url, body, headers, 4000, 5000);
    }

    static String request(String method, String url, String body, Map<String, String> headers, int connectMs, int readMs) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        if (conn instanceof HttpsURLConnection) trustLocal((HttpsURLConnection) conn);
        conn.setConnectTimeout(connectMs);
        conn.setReadTimeout(readMs);
        conn.setRequestMethod(method);
        conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
        conn.setRequestProperty("User-Agent", "okhttp/4.10.0");
        if (headers != null) {
            for (Map.Entry<String, String> header : headers.entrySet()) conn.setRequestProperty(header.getKey(), header.getValue());
        }
        if (body != null || "POST".equals(method) || "PUT".equals(method)) {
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
                while ((line = reader.readLine()) != null) text.append(line).append('\n');
            }
        }
        if (status >= 400) throw new Exception(text.length() == 0 ? "HTTP " + status : text.toString().trim());
        return text.toString();
    }

    static boolean portOpen(String host, int port, int timeoutMs) {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), timeoutMs);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    static String header(String body, String name) {
        for (String line : body.split("\r\n")) {
            int split = line.indexOf(':');
            if (split > 0 && line.substring(0, split).trim().equalsIgnoreCase(name)) return line.substring(split + 1).trim();
        }
        return "";
    }

    static String xmlField(String body, String name) {
        String open = "<" + name + ">";
        String close = "</" + name + ">";
        int start = body.indexOf(open);
        int end = body.indexOf(close);
        if (start < 0 || end <= start) return "";
        return body.substring(start + open.length(), end).trim();
    }

    static String jsonField(String body, String name) {
        String key = "\"" + name + "\"";
        int start = body.indexOf(key);
        if (start < 0) return "";
        int colon = body.indexOf(':', start);
        int quote = body.indexOf('"', colon + 1);
        int end = body.indexOf('"', quote + 1);
        if (quote < 0 || end < 0) return "";
        return body.substring(quote + 1, end);
    }

    static void trustLocal(HttpsURLConnection conn) throws Exception {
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
}
