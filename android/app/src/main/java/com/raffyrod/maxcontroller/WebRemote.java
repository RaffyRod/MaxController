package com.raffyrod.maxcontroller;

import android.util.Base64;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

final class WebRemote {
    String command(String host, String platform, String token, String command) throws Exception {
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
                writeWs(out, "{\"type\":\"button\",\"name\":\"" + RemoteKeys.lg(command) + "\"}");
            } else {
                writeWs(out, "{\"method\":\"ms.remote.control\",\"params\":{\"Cmd\":\"Click\",\"DataOfCmd\":\"" + RemoteKeys.samsung(command) + "\",\"Option\":\"false\",\"TypeOfRemote\":\"SendRemoteKey\"}}");
            }
            return tokenFrom(reply, token);
        }
    }

    private String tokenFrom(String reply, String fallback) {
        if (reply == null) return fallback;
        String token = LanHttp.jsonField(reply, "token");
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
}
