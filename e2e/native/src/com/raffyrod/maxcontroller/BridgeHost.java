package com.raffyrod.maxcontroller;

import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.io.BufferedReader;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.security.KeyStore;
import java.security.KeyStoreSpi;
import java.security.Provider;
import java.security.Security;
import java.security.cert.Certificate;
import java.util.Date;
import java.util.Enumeration;
import org.json.JSONArray;
import org.json.JSONObject;

/** Runs the real MaxBridgePlugin over a line-based JSON protocol on stdin/stdout. */
public final class BridgeHost {
    static KeyStore store;

    public static final class SimKeyStore extends KeyStoreSpi {
        @Override public Key engineGetKey(String alias, char[] password) {
            try { return store.getKey("sim", "simsim".toCharArray()); } catch (Exception error) { throw new IllegalStateException(error); }
        }
        @Override public Certificate[] engineGetCertificateChain(String alias) {
            try { return store.getCertificateChain("sim"); } catch (Exception error) { throw new IllegalStateException(error); }
        }
        @Override public Certificate engineGetCertificate(String alias) {
            try { return store.getCertificate("sim"); } catch (Exception error) { throw new IllegalStateException(error); }
        }
        @Override public Date engineGetCreationDate(String alias) { return new Date(); }
        @Override public void engineSetKeyEntry(String alias, Key key, char[] password, Certificate[] chain) {}
        @Override public void engineSetKeyEntry(String alias, byte[] key, Certificate[] chain) {}
        @Override public void engineSetCertificateEntry(String alias, Certificate cert) {}
        @Override public void engineDeleteEntry(String alias) {}
        @Override public Enumeration<String> engineAliases() { return java.util.Collections.emptyEnumeration(); }
        @Override public boolean engineContainsAlias(String alias) { return true; }
        @Override public int engineSize() { return 1; }
        @Override public boolean engineIsKeyEntry(String alias) { return true; }
        @Override public boolean engineIsCertificateEntry(String alias) { return false; }
        @Override public String engineGetCertificateAlias(Certificate cert) { return null; }
        @Override public void engineStore(OutputStream stream, char[] password) {}
        @Override public void engineLoad(InputStream stream, char[] password) {}
    }

    @SuppressWarnings("deprecation")
    public static void main(String[] args) throws Exception {
        store = KeyStore.getInstance("PKCS12");
        try (FileInputStream in = new FileInputStream(args[0])) {
            store.load(in, "simsim".toCharArray());
        }
        Provider provider = new Provider("SimProvider", 1.0, "Simulated keystore") {};
        provider.put("KeyStore.AndroidKeyStore", SimKeyStore.class.getName());
        Security.addProvider(provider);

        PrintStream out = new PrintStream(System.out, true, StandardCharsets.UTF_8);
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        MaxBridgePlugin plugin = new MaxBridgePlugin();
        plugin.load();
        out.println("ready");
        String line;
        while ((line = in.readLine()) != null) {
            JSONObject request = new JSONObject(line);
            JSONObject reply = new JSONObject().put("id", request.opt("id"));
            String method = request.optString("method");
            JSONObject args2 = request.opt("args") instanceof JSONObject ? (JSONObject) request.opt("args") : new JSONObject();
            if (method.equals("configure")) {
                SimNet.configure(args2);
                reply.put("result", new JSONObject());
            } else if (method.equals("reset")) {
                plugin = new MaxBridgePlugin();
                plugin.load();
                SimNet.haptics = 0;
                SimNet.irSent = 0;
                SimNet.bluetoothSent = new JSONArray();
                reply.put("result", new JSONObject());
            } else if (method.equals("stats")) {
                reply.put("result", new JSONObject().put("haptics", SimNet.haptics).put("ir", SimNet.irSent).put("bluetooth", SimNet.bluetoothSent));
            } else {
                JSObject data = new JSObject();
                for (String key : args2.keys()) data.put(key, args2.opt(key));
                PluginCall call = new PluginCall(data);
                plugin.getClass().getMethod(method, PluginCall.class).invoke(plugin, call);
                if (call.error != null) reply.put("error", call.error);
                else reply.put("result", call.result);
            }
            out.println(reply);
        }
        System.exit(0);
    }
}
