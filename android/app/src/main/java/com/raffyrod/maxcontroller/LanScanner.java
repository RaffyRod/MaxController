package com.raffyrod.maxcontroller;

import android.content.Context;
import android.net.wifi.WifiManager;
import android.util.Base64;
import com.getcapacitor.JSObject;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

final class LanScanner {
    private final Context context;
    private final FireTvRemote fireTv;
    private final VizioRemote vizio;

    LanScanner(Context context, FireTvRemote fireTv, VizioRemote vizio) {
        this.context = context;
        this.fireTv = fireTv;
        this.vizio = vizio;
    }

    List<JSObject> scan(List<String> hosts) throws Exception {
        Map<String, JSObject> found = Collections.synchronizedMap(new LinkedHashMap<>());
        WifiManager wifi = (WifiManager) context.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        WifiManager.MulticastLock lock = null;
        try {
            if (wifi != null) {
                lock = wifi.createMulticastLock("maxcontroller-ssdp");
                lock.setReferenceCounted(false);
                lock.acquire();
            }
            if (hosts != null) {
                for (String host : hosts) {
                    if (onLocalLan(host)) probeHost(found, host);
                }
            }
            discoverAll(found);
            probeLan(found);
            List<JSObject> devices = new ArrayList<>();
            for (JSObject device : new ArrayList<>(found.values())) {
                JSObject refined = refine(device);
                if (refined != null) devices.add(refined);
            }
            return devices;
        } finally {
            if (lock != null && lock.isHeld()) lock.release();
        }
    }

    String resolvePlatform(String host, String platform) {
        if (RokuRemote.speaks(host)) return "roku";
        if ("samsung".equals(platform)) return platform;
        if ("lg".equals(platform) || LgRemote.speaks(host, true)) return "lg";
        if ("firetv".equals(platform) || fireTv.speaks(host)) return "firetv";
        if ("vizio".equals(platform) || vizio.speaks(host, true)) return "vizio";
        if (AndroidTvRemote.speaks(host, true)) return "androidtv";
        if ("roku".equals(platform)) return "roku";
        try {
            LanHttp.request("POST", "http://" + host + ":8009/apps/FireTVRemote", null, null);
            if (fireTv.speaks(host)) return "firetv";
        } catch (Exception ignored) {
            return platform;
        }
        return platform;
    }

    private void discoverAll(Map<String, JSObject> found) throws Exception {
        String[] targets = {
            "ssdp:all",
            "roku:ecp",
            "urn:dial-multiscreen-org:service:dial:1",
            "urn:schemas-kinoma-com:device:shell:1",
        };
        List<String[]> replies = new ArrayList<>();
        try (DatagramSocket socket = new DatagramSocket()) {
            socket.setSoTimeout(350);
            InetAddress group = InetAddress.getByName("239.255.255.250");
            for (String target : targets) {
                byte[] query = (
                    "M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 1\r\nST: " + target + "\r\n\r\n"
                ).getBytes(StandardCharsets.UTF_8);
                socket.send(new DatagramPacket(query, query.length, group, 1900));
            }
            long end = System.currentTimeMillis() + 2400;
            byte[] buffer = new byte[2048];
            while (System.currentTimeMillis() < end) {
                DatagramPacket packet = new DatagramPacket(buffer, buffer.length);
                try {
                    socket.receive(packet);
                } catch (Exception timeout) {
                    if (System.currentTimeMillis() >= end) break;
                    continue;
                }
                replies.add(new String[] {
                    new String(packet.getData(), 0, packet.getLength(), StandardCharsets.UTF_8),
                    packet.getAddress().getHostAddress(),
                });
            }
        }
        for (String[] reply : replies) {
            JSObject device = deviceFromSsdp(reply[0], reply[1]);
            if (device == null) continue;
            JSObject previous = found.get(device.getString("id"));
            if (previous == null || score(device) >= score(previous)) found.put(device.getString("id"), merge(previous, device));
        }
    }

    private void probeLan(Map<String, JSObject> found) {
        ExecutorService pool = Executors.newFixedThreadPool(40);
        Set<String> seen = Collections.synchronizedSet(new HashSet<>());
        try {
            for (String local : localIpv4()) {
                if (!privateLan(local)) continue;
                String prefix = local.substring(0, local.lastIndexOf('.') + 1);
                for (int i = 1; i <= 254; i++) {
                    String host = prefix + i;
                    if (host.equals(local) || !seen.add(host) || found.containsKey("wifi-" + host)) continue;
                    pool.execute(() -> probeHost(found, host));
                }
            }
            pool.shutdown();
            pool.awaitTermination(10, TimeUnit.SECONDS);
        } catch (Exception ignored) {
            // Stopping the pool below ends any probe still queued.
        } finally {
            pool.shutdownNow();
            try {
                pool.awaitTermination(2, TimeUnit.SECONDS);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
            }
        }
    }

    private List<String> localIpv4() {
        Set<String> ips = new LinkedHashSet<>();
        try {
            WifiManager wifi = (WifiManager) context.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wifi != null && wifi.getConnectionInfo() != null) {
                int raw = wifi.getConnectionInfo().getIpAddress();
                if (raw != 0) {
                    ips.add(String.format(Locale.US, "%d.%d.%d.%d", raw & 0xff, (raw >> 8) & 0xff, (raw >> 16) & 0xff, (raw >> 24) & 0xff));
                }
            }
        } catch (Exception ignored) {
            // The interface list below still covers Wi-Fi and Ethernet.
        }
        try {
            Enumeration<NetworkInterface> interfaces = NetworkInterface.getNetworkInterfaces();
            while (interfaces != null && interfaces.hasMoreElements()) {
                NetworkInterface network = interfaces.nextElement();
                if (!network.isUp() || network.isLoopback()) continue;
                Enumeration<InetAddress> addresses = network.getInetAddresses();
                while (addresses.hasMoreElements()) {
                    InetAddress address = addresses.nextElement();
                    if (address instanceof Inet4Address && !address.isLoopbackAddress()) ips.add(address.getHostAddress());
                }
            }
        } catch (Exception ignored) {
            return new ArrayList<>(ips);
        }
        return new ArrayList<>(ips);
    }

    boolean onLocalLan(String host) {
        if (host == null || host.isEmpty()) return false;
        boolean sawPrivate = false;
        for (String local : localIpv4()) {
            if (!privateLan(local)) continue;
            sawPrivate = true;
            if (LanNet.sameSubnet(local, host)) return true;
        }
        return !sawPrivate;
    }

    String localAddress() {
        for (String local : localIpv4()) {
            if (privateLan(local)) return local;
        }
        return "";
    }

    private boolean privateLan(String ip) {
        if (ip == null || ip.startsWith("10.0.2.") || ip.startsWith("127.")) return false;
        if (ip.startsWith("10.") || ip.startsWith("192.168.")) return true;
        if (!ip.startsWith("172.")) return false;
        String[] parts = ip.split("\\.");
        if (parts.length < 2) return false;
        try {
            int second = Integer.parseInt(parts[1]);
            return second >= 16 && second <= 31;
        } catch (Exception ignored) {
            return false;
        }
    }

    private JSObject deviceFromSsdp(String body, String fallbackHost) {
        String location = LanHttp.header(body, "LOCATION");
        String details = body;
        if (location != null && !location.isEmpty()) {
            try {
                details = body + "\n" + LanHttp.request("GET", location, null, null, 400, 400);
            } catch (Exception ignored) {
                details = body;
            }
        }
        String friendly = LanHttp.header(body, "X-Friendly-Name");
        if (friendly != null && !friendly.isEmpty()) {
            try {
                details = details + "\n" + new String(Base64.decode(friendly, Base64.DEFAULT), StandardCharsets.UTF_8);
            } catch (Exception ignored) {
                details = details + "\n" + friendly;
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
        String name = LanHttp.xmlField(details, "friendlyName");
        if (haystack.contains("roku")) {
            platform = "roku";
            brand = haystack.contains("jvc") ? "JVC" : haystack.contains("tcl") ? "TCL" : haystack.contains("hisense") ? "Hisense" : "Roku";
            pair = "none";
        } else if (isFireTv(haystack)) {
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
        } else if (haystack.contains("vizio") || haystack.contains("kinoma")) {
            platform = "vizio";
            brand = "Vizio";
            pair = "pin";
        } else if (haystack.contains("android") || haystack.contains("google") || haystack.contains("chromecast")) {
            platform = "androidtv";
            brand = haystack.contains("sony") ? "Sony" : haystack.contains("tcl") ? "TCL" : haystack.contains("hisense") ? "Hisense" : "Google TV";
            pair = "pin";
        } else if (haystack.contains("dial")) {
            platform = "dial";
            brand = "TV";
            pair = "pin";
        } else {
            return null;
        }
        if (name == null || name.isEmpty()) {
            String decoded = "";
            try {
                if (friendly != null && !friendly.isEmpty()) decoded = new String(Base64.decode(friendly, Base64.DEFAULT), StandardCharsets.UTF_8);
            } catch (Exception ignored) {
                decoded = "";
            }
            name = decoded == null || decoded.isEmpty() ? brand + " " + host : decoded;
        }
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

    private boolean isFireTv(String haystack) {
        return haystack.contains("amazon")
            || haystack.contains("amazo")
            || haystack.contains("fire tv")
            || haystack.contains("firetv")
            || haystack.contains("aft")
            || haystack.contains("ftv");
    }

    private int score(JSObject device) {
        String platform = device.getString("platform");
        if ("firetv".equals(platform) || "roku".equals(platform) || "samsung".equals(platform) || "lg".equals(platform) || "vizio".equals(platform) || "androidtv".equals(platform)) {
            return "Toshiba".equals(device.getString("brand")) ? 4 : 3;
        }
        return 1;
    }

    private JSObject merge(JSObject previous, JSObject next) {
        if (previous == null) return next;
        if (score(next) > score(previous)) return next;
        if (score(next) == score(previous) && "Toshiba".equals(next.getString("brand"))) return next;
        return previous;
    }

    private void probeHost(Map<String, JSObject> found, String host) {
        if (host == null || host.isEmpty()) return;
        boolean rokuPort = LanHttp.portOpen(host, 8060, 220);
        boolean lgPort = LgRemote.speaks(host, true);
        if (!rokuPort && !lgPort && !LanHttp.portOpen(host, 8009, 280) && !LanHttp.portOpen(host, 7345, 220) && !LanHttp.portOpen(host, 9000, 220) && !LanHttp.portOpen(host, 6466, 220) && !LanHttp.portOpen(host, 6467, 220)) {
            return;
        }
        JSObject device = new JSObject();
        device.put("id", "wifi-" + host);
        device.put("kind", "tv");
        device.put("transport", "wifi");
        device.put("host", host);
        device.put("pair", "pin");
        if (rokuPort && RokuRemote.speaks(host)) {
            String name = RokuRemote.describe(host, "friendly-device-name");
            String vendor = RokuRemote.describe(host, "vendor-name");
            device.put("name", name.isEmpty() ? "Roku " + host : name);
            device.put("brand", vendor.isEmpty() ? "Roku" : vendor);
            device.put("platform", "roku");
            device.put("pair", "none");
        } else if (fireTv.speaks(host, true)) {
            device.put("name", "Fire TV " + host);
            device.put("brand", "Fire TV");
            device.put("platform", "firetv");
        } else if (vizio.speaks(host, true)) {
            device.put("name", "Vizio " + host);
            device.put("brand", "Vizio");
            device.put("platform", "vizio");
        } else if (AndroidTvRemote.speaks(host, true)) {
            device.put("name", "Google TV " + host);
            device.put("brand", "Google TV");
            device.put("platform", "androidtv");
        } else if (lgPort) {
            device.put("name", "LG " + host);
            device.put("brand", "LG");
            device.put("platform", "lg");
            device.put("pair", "approve");
        } else {
            return;
        }
        found.put(device.getString("id"), device);
    }

    private JSObject refine(JSObject device) {
        String host = device.getString("host");
        String platform = device.getString("platform");
        if (RokuRemote.speaks(host)) {
            platform = "roku";
            device.put("pair", "none");
            String vendor = RokuRemote.describe(host, "vendor-name");
            if (!vendor.isEmpty()) device.put("brand", vendor);
            String name = RokuRemote.describe(host, "friendly-device-name");
            if (!name.isEmpty()) device.put("name", name);
        } else if (!"roku".equals(platform) && !"samsung".equals(platform) && !"lg".equals(platform) && fireTv.speaks(host, true)) {
            platform = "firetv";
        } else if (!"roku".equals(platform) && !"samsung".equals(platform) && !"lg".equals(platform) && !"firetv".equals(platform) && vizio.speaks(host, true)) {
            platform = "vizio";
            device.put("brand", "Vizio");
        } else if (!"roku".equals(platform) && !"samsung".equals(platform) && !"lg".equals(platform) && !"firetv".equals(platform) && AndroidTvRemote.speaks(host, true)) {
            platform = "androidtv";
            if ("TV".equals(device.getString("brand")) || device.getString("brand") == null) device.put("brand", "Google TV");
        } else if ("dial".equals(platform) || "androidtv".equals(platform)) {
            return null;
        }
        device.put("platform", platform);
        if ("firetv".equals(platform) || "vizio".equals(platform) || "androidtv".equals(platform)) {
            device.put("pair", "pin");
            if ("firetv".equals(platform) && "Google TV".equals(device.getString("brand"))) device.put("brand", "Fire TV");
            if ("androidtv".equals(platform) && ("TV".equals(device.getString("name")) || device.getString("name") == null || device.getString("name").isEmpty())) {
                device.put("name", "Google TV " + host);
            }
        }
        return device;
    }
}
