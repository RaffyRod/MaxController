package com.raffyrod.maxcontroller;

import java.io.IOException;
import java.net.ConnectException;
import java.net.InetSocketAddress;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Isolated network that routes simulated TV addresses to loopback simulators. */
public final class SimNet {
    private SimNet() {}

    public static volatile boolean ir;
    public static volatile int irSent;
    public static volatile int haptics;
    static volatile String local = "10.77.0.10";
    static volatile JSONArray devices = new JSONArray();
    static volatile JSONObject bluetooth = new JSONObject();
    static JSONArray bluetoothSent = new JSONArray();
    private static final int CLOSED = closedPort();

    private static int closedPort() {
        try (java.net.ServerSocket socket = new java.net.ServerSocket(0)) {
            return socket.getLocalPort();
        } catch (IOException error) {
            throw new IllegalStateException(error);
        }
    }

    static void configure(JSONObject config) {
        local = config.optString("local", "10.77.0.10");
        Object list = config.opt("devices");
        devices = list instanceof JSONArray ? (JSONArray) list : new JSONArray();
        Object bt = config.opt("bluetooth");
        bluetooth = bt instanceof JSONObject ? (JSONObject) bt : new JSONObject();
        ir = config.optBoolean("ir", false);
    }

    public static int localRaw() {
        String[] parts = local.split("\\.");
        int raw = 0;
        for (int i = 0; i < 4; i++) raw |= Integer.parseInt(parts[i]) << (8 * i);
        return raw;
    }

    private static int route(String host, int port) {
        JSONArray list = devices;
        for (int i = 0; i < list.length(); i++) {
            JSONObject device = list.getJSONObject(i);
            if (!host.equals(device.optString("host"))) continue;
            Object target = ((JSONObject) device.opt("ports")).opt(String.valueOf(port));
            if (target instanceof Number) return ((Number) target).intValue();
        }
        return -1;
    }

    static boolean reachable(String host, int port) {
        return route(host, port) > 0;
    }

    static URL url(String spec) throws IOException {
        URL original = new URL(spec);
        int target = route(original.getHost(), original.getPort());
        if (target <= 0) throw new ConnectException("Failed to connect to " + original.getHost());
        return new URL(original.getProtocol() + "://127.0.0.1:" + target + original.getFile());
    }

    static InetSocketAddress address(String host, int port) {
        int target = route(host, port);
        return new InetSocketAddress("127.0.0.1", target > 0 ? target : CLOSED);
    }

    static List<Integer> hosts() {
        List<Integer> result = new ArrayList<>();
        JSONArray list = devices;
        for (int i = 0; i < list.length(); i++) {
            String host = list.getJSONObject(i).optString("host");
            if (LanNet.sameSubnet(local, host)) result.add(Integer.parseInt(host.substring(host.lastIndexOf('.') + 1)));
        }
        return result;
    }

    static List<String[]> ssdp() {
        List<String[]> result = new ArrayList<>();
        JSONArray list = devices;
        for (int i = 0; i < list.length(); i++) {
            JSONObject device = list.getJSONObject(i);
            String reply = device.optString("ssdp");
            String host = device.optString("host");
            if (!reply.isEmpty() && LanNet.sameSubnet(local, host)) result.add(new String[] { reply, host });
        }
        return result;
    }
}
