package com.raffyrod.maxcontroller;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.io.InputStream;
import java.io.OutputStream;
import java.math.BigInteger;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.security.cert.X509Certificate;
import java.security.interfaces.RSAPublicKey;
import java.util.Calendar;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import javax.net.ssl.KeyManager;
import javax.net.ssl.SSLEngine;
import javax.net.ssl.X509ExtendedKeyManager;
import java.io.IOException;
import java.net.SocketTimeoutException;
import java.security.Principal;
import java.security.PrivateKey;
import java.security.cert.Certificate;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;
import javax.security.auth.x500.X500Principal;

final class AndroidTvRemote {
    private static final String ALIAS = "maxcontroller-atv3";
    private static final int FEATURES = 1 | 2 | 4 | 32 | 64 | 512;
    private static final String ASK_AGAIN = "Pide el PIN otra vez";
    private final Map<String, SSLSocket> pairing = new LinkedHashMap<>();
    private final Map<String, RemoteSession> sessions = new LinkedHashMap<>();

    static boolean speaks(String host, boolean quick) {
        int timeout = quick ? 400 : 1200;
        return portOpen(host, 6466, timeout) || portOpen(host, 6467, timeout);
    }

    synchronized void startPair(String host) throws Exception {
        closePair(host);
        closeSession(host);
        ensureCertificate();
        try {
            openPair(host);
        } catch (PairRejected rejected) {
            Thread.sleep(800);
            try {
                openPair(host);
            } catch (PairRejected again) {
                throw new Exception("La TV no mostró el PIN");
            }
        }
    }

    private void openPair(String host) throws Exception {
        SSLSocket socket;
        try {
            socket = connect(host, 6467, 5000);
        } catch (Exception error) {
            throw new Exception("La Google TV no abrió el emparejado");
        }
        pairing.put(host, socket);
        try {
            requestCode(socket);
        } catch (PairRejected rejected) {
            closePair(host);
            throw rejected;
        } catch (Exception error) {
            closePair(host);
            throw new PairRejected(0);
        }
    }

    private void requestCode(SSLSocket socket) throws Exception {
        socket.setSoTimeout(8000);
        OutputStream out = socket.getOutputStream();
        InputStream in = socket.getInputStream();
        ProtoWire.Writer request = outer();
        ProtoWire.Writer pairingRequest = new ProtoWire.Writer();
        pairingRequest.string(1, "atvremote");
        pairingRequest.string(2, "MaxController");
        request.message(10, pairingRequest);
        ProtoWire.writeFrame(out, request.toByteArray());
        waitFor(in, 11);
        ProtoWire.Writer options = outer();
        ProtoWire.Writer optionsBody = new ProtoWire.Writer();
        ProtoWire.Writer encoding = encoding();
        optionsBody.message(1, encoding);
        optionsBody.uint(3, 1);
        options.message(20, optionsBody);
        ProtoWire.writeFrame(out, options.toByteArray());
        waitFor(in, 20);
        ProtoWire.Writer configuration = outer();
        ProtoWire.Writer configurationBody = new ProtoWire.Writer();
        configurationBody.message(1, encoding());
        configurationBody.uint(2, 1);
        configuration.message(30, configurationBody);
        ProtoWire.writeFrame(out, configuration.toByteArray());
        waitFor(in, 31);
    }

    synchronized String finishPair(String host, String pin) throws Exception {
        String clean = pin == null ? "" : pin.trim().toUpperCase(Locale.US);
        if (clean.isEmpty()) throw new Exception("Escribe el PIN de la TV");
        if (!clean.matches("[0-9A-F]{6}")) throw new Exception("PIN incorrecto");
        SSLSocket socket = pairing.get(host);
        if (socket == null || socket.isClosed()) {
            closePair(host);
            throw new Exception(ASK_AGAIN);
        }
        byte[] secret;
        try {
            secret = secretFor(socket, clean);
        } catch (Exception error) {
            closePair(host);
            throw new Exception(ASK_AGAIN);
        }
        if (secret == null) {
            if (peerClosed(socket)) {
                closePair(host);
                throw new Exception(ASK_AGAIN);
            }
            throw new Exception("PIN incorrecto");
        }
        ProtoWire.Writer message = outer();
        ProtoWire.Writer secretBody = new ProtoWire.Writer();
        secretBody.bytes(1, secret);
        message.message(40, secretBody);
        try {
            ProtoWire.writeFrame(socket.getOutputStream(), message.toByteArray());
            waitFor(socket.getInputStream(), 41);
        } catch (PairRejected rejected) {
            throw new Exception(finishReason(rejected.status));
        } catch (Exception error) {
            throw new Exception(ASK_AGAIN);
        } finally {
            closePair(host);
        }
        for (int attempt = 0; attempt < 3; attempt++) {
            if (attempt > 0) Thread.sleep(600);
            if (linked(host)) return "androidtv-cert";
        }
        throw new Exception("La TV no aceptó el emparejado");
    }

    static String finishReason(long status) {
        return status == 402 ? "PIN incorrecto. Pide uno nuevo." : ASK_AGAIN;
    }

    private boolean peerClosed(SSLSocket socket) {
        try {
            socket.setSoTimeout(60);
            socket.getInputStream().read();
            return true;
        } catch (SocketTimeoutException idle) {
            return false;
        } catch (Exception closed) {
            return true;
        } finally {
            try {
                socket.setSoTimeout(8000);
            } catch (Exception ignored) {
                // A closed socket keeps its last timeout.
            }
        }
    }

    synchronized boolean linked(String host) {
        try {
            return session(host).alive();
        } catch (Exception ignored) {
            return false;
        }
    }

    synchronized void command(String host, String command, String target, String text) throws Exception {
        boolean launch = "launch".equals(command);
        boolean type = "text".equals(command);
        int code = launch || type ? 0 : androidKey(command);
        try {
            boolean reused = sessions.containsKey(host) && sessions.get(host).alive();
            try {
                RemoteSession current = session(host);
                if (type) current.awaitIme();
                dispatch(current, launch, type, code, target, text);
            } catch (IOException dropped) {
                closeSession(host);
                if (!reused) throw dropped;
                dispatch(session(host), launch, type, code, target, text);
            }
        } catch (Exception error) {
            closeSession(host);
            String message = error.getMessage() == null ? "" : error.getMessage();
            if (message.contains("Falta emparejar") || message.contains("no está") || message.contains("tecla") || message.contains("Escribe")) {
                throw error;
            }
            if (!speaks(host, true)) throw new Exception("La TV no respondió en la red");
            throw new Exception("La Google TV ya no reconoce este control");
        }
    }

    private void dispatch(RemoteSession session, boolean launch, boolean type, int code, String target, String text) throws Exception {
        if (launch) session.launch(target);
        else if (type) session.text(text);
        else session.key(code);
    }

    private RemoteSession session(String host) throws Exception {
        RemoteSession current = sessions.get(host);
        if (current != null && current.alive()) return current;
        closeSession(host);
        RemoteSession opened = openRemote(host);
        opened.listen();
        sessions.put(host, opened);
        return opened;
    }

    private void closeSession(String host) {
        RemoteSession session = sessions.remove(host);
        if (session != null) session.close();
    }

    private RemoteSession openRemote(String host) throws Exception {
        ensureCertificate();
        SSLSocket socket = connect(host, 6466, 4000);
        socket.setSoTimeout(4000);
        RemoteSession session = new RemoteSession(socket);
        try {
            session.handshake();
        } catch (Exception error) {
            session.close();
            throw error;
        }
        if (!session.ready) {
            session.close();
            throw new Exception("Falta emparejar la Google TV");
        }
        return session;
    }

    private void waitFor(InputStream in, int field) throws Exception {
        long end = System.currentTimeMillis() + 8000;
        while (System.currentTimeMillis() < end) {
            byte[] raw = ProtoWire.readFrame(in);
            List<ProtoWire.Field> message = ProtoWire.parse(raw);
            long status = ProtoWire.uint(message, 2, 200);
            if (status != 200) throw new PairRejected(status);
            if (ProtoWire.has(message, field)) return;
        }
        throw new PairRejected(0);
    }

    private byte[] secretFor(SSLSocket socket, String pin) throws Exception {
        Certificate[] local = socket.getSession().getLocalCertificates();
        X509Certificate client = local != null && local.length > 0 ? (X509Certificate) local[0] : clientCertificate();
        X509Certificate server = (X509Certificate) socket.getSession().getPeerCertificates()[0];
        return pairingSecret((RSAPublicKey) client.getPublicKey(), (RSAPublicKey) server.getPublicKey(), pin);
    }

    static byte[] pairingSecret(RSAPublicKey clientKey, RSAPublicKey serverKey, String pin) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        digest.update(unsigned(clientKey.getModulus()));
        digest.update(unsigned(clientKey.getPublicExponent()));
        digest.update(unsigned(serverKey.getModulus()));
        digest.update(unsigned(serverKey.getPublicExponent()));
        digest.update(hex(pin.substring(2)));
        byte[] hash = digest.digest();
        int expected = Integer.parseInt(pin.substring(0, 2), 16);
        if ((hash[0] & 0xff) != expected) return null;
        return hash;
    }

    private SSLSocket connect(String host, int port, int timeout) throws Exception {
        SSLContext context = sslContext();
        SSLSocket socket = (SSLSocket) context.getSocketFactory().createSocket();
        try {
            socket.connect(new InetSocketAddress(host, port), timeout);
            socket.setSoTimeout(Math.max(timeout, 5000));
            socket.startHandshake();
            return socket;
        } catch (Exception error) {
            try {
                socket.close();
            } catch (Exception ignored) {
                // The handshake error is the one worth reporting.
            }
            throw error;
        }
    }

    private SSLContext sslContext() throws Exception {
        KeyStore source = KeyStore.getInstance("AndroidKeyStore");
        source.load(null);
        final PrivateKey privateKey = (PrivateKey) source.getKey(ALIAS, null);
        Certificate[] stored = source.getCertificateChain(ALIAS);
        final X509Certificate[] chain = new X509Certificate[stored.length];
        for (int i = 0; i < stored.length; i++) chain[i] = (X509Certificate) stored[i];
        KeyManager[] keys = new KeyManager[] {
            new X509ExtendedKeyManager() {
                public String[] getClientAliases(String type, Principal[] issuers) { return new String[] { ALIAS }; }
                public String chooseClientAlias(String[] types, Principal[] issuers, Socket socket) { return ALIAS; }
                public String chooseEngineClientAlias(String[] types, Principal[] issuers, SSLEngine engine) { return ALIAS; }
                public String[] getServerAliases(String type, Principal[] issuers) { return null; }
                public String chooseServerAlias(String type, Principal[] issuers, Socket socket) { return null; }
                public X509Certificate[] getCertificateChain(String alias) { return ALIAS.equals(alias) ? chain : null; }
                public PrivateKey getPrivateKey(String alias) { return ALIAS.equals(alias) ? privateKey : null; }
            },
        };
        TrustManager[] trust = new TrustManager[] {
            new X509TrustManager() {
                public void checkClientTrusted(X509Certificate[] chain, String authType) {}
                public void checkServerTrusted(X509Certificate[] chain, String authType) {}
                public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
            },
        };
        SSLContext context = SSLContext.getInstance("TLS");
        context.init(keys, trust, new SecureRandom());
        return context;
    }

    private void ensureCertificate() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(ALIAS)) return;
        Calendar start = Calendar.getInstance();
        Calendar end = Calendar.getInstance();
        end.add(Calendar.YEAR, 10);
        KeyPairGenerator generator = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_RSA, "AndroidKeyStore");
        generator.initialize(
            new KeyGenParameterSpec.Builder(
                ALIAS,
                KeyProperties.PURPOSE_SIGN | KeyProperties.PURPOSE_VERIFY | KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
            )
                .setKeySize(2048)
                .setDigests(KeyProperties.DIGEST_NONE, KeyProperties.DIGEST_SHA256, KeyProperties.DIGEST_SHA512)
                .setSignaturePaddings(KeyProperties.SIGNATURE_PADDING_RSA_PKCS1, KeyProperties.SIGNATURE_PADDING_RSA_PSS)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE, KeyProperties.ENCRYPTION_PADDING_RSA_PKCS1)
                .setRandomizedEncryptionRequired(false)
                .setCertificateSubject(new X500Principal("CN=MaxController"))
                .setCertificateSerialNumber(BigInteger.ONE)
                .setCertificateNotBefore(start.getTime())
                .setCertificateNotAfter(end.getTime())
                .build()
        );
        generator.generateKeyPair();
    }

    private X509Certificate clientCertificate() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        return (X509Certificate) store.getCertificate(ALIAS);
    }

    private void closePair(String host) {
        SSLSocket socket = pairing.remove(host);
        if (socket == null) return;
        try {
            socket.close();
        } catch (Exception ignored) {
            // The next PIN request opens a fresh pairing socket.
        }
    }

    private static ProtoWire.Writer outer() {
        ProtoWire.Writer message = new ProtoWire.Writer();
        message.uint(1, 2);
        message.uint(2, 200);
        return message;
    }

    private static ProtoWire.Writer encoding() {
        ProtoWire.Writer encoding = new ProtoWire.Writer();
        encoding.uint(1, 3);
        encoding.uint(2, 6);
        return encoding;
    }

    private static boolean portOpen(String host, int port, int timeout) {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), timeout);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    private static byte[] unsigned(BigInteger value) {
        byte[] raw = value.toByteArray();
        if (raw.length > 1 && raw[0] == 0) {
            byte[] trimmed = new byte[raw.length - 1];
            System.arraycopy(raw, 1, trimmed, 0, trimmed.length);
            return trimmed;
        }
        return raw;
    }

    private static byte[] hex(String value) {
        byte[] data = new byte[value.length() / 2];
        for (int i = 0; i < data.length; i++) {
            data[i] = (byte) Integer.parseInt(value.substring(i * 2, i * 2 + 2), 16);
        }
        return data;
    }

    static String appLink(String target) {
        if (target.contains("://")) return target;
        switch (target) {
            case "com.netflix.ninja": return "https://www.netflix.com/title";
            case "com.google.android.youtube.tv": return "https://www.youtube.com";
            case "com.amazon.amazonvideo.livingroom": return "https://app.primevideo.com";
            case "com.disney.disneyplus": return "https://www.disneyplus.com";
            case "com.wbd.stream": return "https://play.hbomax.com";
            case "com.spotify.tv.android": return "spotify://";
            case "com.apple.atve.androidtv.appletv": return "https://tv.apple.com";
            case "com.vix.tv": return "https://vix.com";
            case "tv.pluto.android": return "https://pluto.tv/en/live-tv";
            default: return "market://launch?id=" + target;
        }
    }

    private static int androidKey(String command) throws Exception {
        if ("home".equals(command)) return 3;
        if ("back".equals(command)) return 4;
        if ("up".equals(command)) return 19;
        if ("down".equals(command)) return 20;
        if ("left".equals(command)) return 21;
        if ("right".equals(command)) return 22;
        if ("ok".equals(command)) return 23;
        if ("vol-up".equals(command)) return 24;
        if ("vol-down".equals(command)) return 25;
        if ("power".equals(command)) return 26;
        if ("menu".equals(command)) return 82;
        if ("guide".equals(command)) return 172;
        if ("settings".equals(command)) return 176;
        if ("play".equals(command)) return 85;
        if ("rewind".equals(command)) return 89;
        if ("forward".equals(command)) return 90;
        if ("mute".equals(command)) return 164;
        if ("ch-up".equals(command)) return 166;
        if ("ch-down".equals(command)) return 167;
        if ("input".equals(command)) return 178;
        if ("delete".equals(command)) return 67;
        if (command != null && command.startsWith("hdmi")) {
            int index = Integer.parseInt(command.substring(4));
            if (index >= 1 && index <= 4) return 242 + index;
        }
        throw new Exception("Esa tecla no está en la Google TV");
    }

    private static final class PairRejected extends Exception {
        final long status;

        PairRejected(long status) {
            super("Pairing rejected " + status);
            this.status = status;
        }
    }

    private static final class RemoteSession implements AutoCloseable {
        private final SSLSocket socket;
        private final InputStream in;
        private final OutputStream out;
        private volatile int features = FEATURES;
        private volatile int imeCounter;
        private volatile int fieldCounter;
        private volatile boolean closed;
        boolean ready;

        private final long openedAt = System.currentTimeMillis();

        void awaitIme() throws InterruptedException {
            long left = 500 - (System.currentTimeMillis() - openedAt);
            if (left > 0) Thread.sleep(left);
        }

        boolean alive() {
            return !closed && !socket.isClosed();
        }

        void listen() throws Exception {
            socket.setSoTimeout(30000);
            socket.setKeepAlive(true);
            Thread reader = new Thread(() -> {
                try {
                    while (!closed) handle(ProtoWire.parse(ProtoWire.readFrame(in)));
                } catch (Exception ignored) {
                    // The next command opens a fresh session.
                } finally {
                    close();
                }
            }, "maxcontroller-atv");
            reader.setDaemon(true);
            reader.start();
        }

        RemoteSession(SSLSocket socket) throws Exception {
            this.socket = socket;
            this.in = socket.getInputStream();
            this.out = socket.getOutputStream();
        }

        void handshake() throws Exception {
            long end = System.currentTimeMillis() + 5000;
            while (!ready && System.currentTimeMillis() < end) {
                handle(ProtoWire.parse(ProtoWire.readFrame(in)));
            }
        }

        void key(int code) throws Exception {
            ProtoWire.Writer inject = new ProtoWire.Writer();
            inject.uint(1, code);
            inject.uint(2, 3);
            ProtoWire.Writer message = new ProtoWire.Writer();
            message.message(10, inject);
            send(message);
        }

        void launch(String target) throws Exception {
            String link = target == null ? "" : target.trim();
            if (link.isEmpty()) throw new Exception("Esa app no está en el catálogo");
            link = appLink(link);
            ProtoWire.Writer launch = new ProtoWire.Writer();
            launch.string(1, link);
            ProtoWire.Writer message = new ProtoWire.Writer();
            message.message(90, launch);
            send(message);
        }

        void text(String value) throws Exception {
            String clean = value == null ? "" : value;
            if (clean.isEmpty()) throw new Exception("Escribe algo para buscar");
            ProtoWire.Writer field = new ProtoWire.Writer();
            field.uint(1, clean.length() - 1);
            field.uint(2, clean.length() - 1);
            field.string(3, clean);
            ProtoWire.Writer edit = new ProtoWire.Writer();
            edit.uint(1, 1);
            edit.message(2, field);
            ProtoWire.Writer batch = new ProtoWire.Writer();
            batch.uint(1, imeCounter);
            batch.uint(2, fieldCounter);
            batch.message(3, edit);
            ProtoWire.Writer message = new ProtoWire.Writer();
            message.message(21, batch);
            send(message);
        }


        private void handle(List<ProtoWire.Field> message) throws Exception {
            if (ProtoWire.has(message, 1)) {
                List<ProtoWire.Field> configure = ProtoWire.parse(ProtoWire.first(message, 1).bytes);
                int supported = (int) ProtoWire.uint(configure, 1, FEATURES);
                features = FEATURES & supported;
                if (features == 0) features = FEATURES;
                ProtoWire.Writer info = new ProtoWire.Writer();
                info.uint(3, 1);
                info.string(4, "1");
                info.string(5, "atvremote");
                info.string(6, "1.0.0");
                ProtoWire.Writer body = new ProtoWire.Writer();
                body.uint(1, features);
                body.message(2, info);
                ProtoWire.Writer reply = new ProtoWire.Writer();
                reply.message(1, body);
                send(reply);
            } else if (ProtoWire.has(message, 2)) {
                ProtoWire.Writer active = new ProtoWire.Writer();
                active.uint(1, features);
                ProtoWire.Writer reply = new ProtoWire.Writer();
                reply.message(2, active);
                send(reply);
            } else if (ProtoWire.has(message, 8)) {
                List<ProtoWire.Field> ping = ProtoWire.parse(ProtoWire.first(message, 8).bytes);
                ProtoWire.Writer pong = new ProtoWire.Writer();
                pong.uint(1, ProtoWire.uint(ping, 1, 1));
                ProtoWire.Writer reply = new ProtoWire.Writer();
                reply.message(9, pong);
                send(reply);
            } else if (ProtoWire.has(message, 40)) {
                ready = true;
            } else if (ProtoWire.has(message, 21)) {
                List<ProtoWire.Field> batch = ProtoWire.parse(ProtoWire.first(message, 21).bytes);
                if (imeCounter == 0) imeCounter = (int) ProtoWire.uint(batch, 1, 0);
                if (fieldCounter == 0) fieldCounter = (int) ProtoWire.uint(batch, 2, 0);
            } else if (ProtoWire.has(message, 22)) {
                List<ProtoWire.Field> request = ProtoWire.parse(ProtoWire.first(message, 22).bytes);
                ProtoWire.Field status = ProtoWire.first(request, 2);
                if (status != null && status.bytes != null) {
                    fieldCounter = (int) ProtoWire.uint(ProtoWire.parse(status.bytes), 1, 0);
                }
            } else if (ProtoWire.has(message, 20)) {
                List<ProtoWire.Field> inject = ProtoWire.parse(ProtoWire.first(message, 20).bytes);
                ProtoWire.Field app = ProtoWire.first(inject, 1);
                if (app != null && app.bytes != null) {
                    imeCounter = (int) ProtoWire.uint(ProtoWire.parse(app.bytes), 1, imeCounter);
                }
                ProtoWire.Field status = ProtoWire.first(inject, 2);
                if (status != null && status.bytes != null) {
                    fieldCounter = (int) ProtoWire.uint(ProtoWire.parse(status.bytes), 1, fieldCounter);
                }
            }
        }

        private void send(ProtoWire.Writer message) throws Exception {
            synchronized (socket) {
                if (closed) throw new IOException("La TV cerró el control");
                ProtoWire.writeFrame(out, message.toByteArray());
            }
        }

        @Override
        public void close() {
            closed = true;
            try {
                socket.close();
            } catch (Exception ignored) {
                // Closing the control socket ends this command.
            }
        }
    }
}
