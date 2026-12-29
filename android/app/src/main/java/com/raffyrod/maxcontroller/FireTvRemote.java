package com.raffyrod.maxcontroller;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

final class FireTvRemote {
    boolean speaks(String host) {
        return speaks(host, false);
    }

    boolean speaks(String host, boolean quick) {
        try {
            String xml = quick
                ? LanHttp.request("GET", "http://" + host + ":8009/apps/FireTVRemote", null, null, 700, 700)
                : LanHttp.request("GET", "http://" + host + ":8009/apps/FireTVRemote", null, null);
            return xml != null && xml.toLowerCase(Locale.US).contains("firetvremote");
        } catch (Exception ignored) {
            return false;
        }
    }

    boolean tokenWorks(String host, String token) {
        try {
            String status = LanHttp.request("GET", "https://" + host + ":8080/v1/FireTV/status", null, headers(token));
            if (status != null && !status.toLowerCase(Locale.US).contains("unauthorized")) return true;
        } catch (Exception ignored) {
            // Some firmware answers the paired token on the app list instead of status.
        }
        try {
            String apps = LanHttp.request("GET", "https://" + host + ":8080/v1/FireTV/appsV2", null, headers(token));
            return apps != null && !apps.toLowerCase(Locale.US).contains("unauthorized");
        } catch (Exception ignored) {
            return false;
        }
    }

    void showPin(String host) throws Exception {
        startRemote(host);
        long readyUntil = System.currentTimeMillis() + 2500;
        while (System.currentTimeMillis() < readyUntil && !remoteRunning(host) && !controlReady(host)) {
            Thread.sleep(200);
        }
        Exception last = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                String shown = requestPin(host);
                if (pinDisplayed(shown)) {
                    waitForPinScreen(host);
                    return;
                }
                last = new Exception("La TV no mostró el PIN");
            } catch (Exception error) {
                last = error;
            }
            if (attempt == 0) {
                startRemote(host);
                Thread.sleep(350);
            }
        }
        if (last != null) throw last;
        throw new Exception("La TV no mostró el PIN");
    }

    String verifyPin(String host, String pin) throws Exception {
        Exception last = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                return LanHttp.request(
                    "POST",
                    "https://" + host + ":8080/v1/FireTV/pin/verify",
                    "{\"pin\":\"" + pin + "\"}",
                    headers(null)
                );
            } catch (Exception error) {
                last = error;
                if (!transientFailure(error.getMessage()) || attempt == 1) throw error;
                Thread.sleep(350);
            }
        }
        throw last == null ? new Exception("La TV no respondió. Prueba el mismo PIN otra vez.") : last;
    }

    String pairReason(String reason) {
        if (transientFailure(reason)) return "La TV no respondió. Prueba el mismo PIN otra vez.";
        String text = reason == null ? "" : reason.toLowerCase(Locale.US);
        if (text.contains("pin") || text.contains("unauthorized") || text.contains("invalid")) return "PIN incorrecto";
        return reason == null || reason.isEmpty() ? "La TV no respondió. Prueba el mismo PIN otra vez." : reason;
    }

    synchronized void command(String host, String token, String command, String target, String text) throws Exception {
        if (!RemoteKeys.realFireToken(token)) throw new Exception("Falta emparejar la Fire TV");
        wake(host);
        Map<String, String> headers = headers(token);
        String response;
        if ("launch".equals(command)) {
            response = LanHttp.request("POST", "https://" + host + ":8080/v1/FireTV/app/" + resolveApp(host, token, target), null, headers);
        } else if ("text".equals(command)) {
            response = sendText(host, headers, text);
        } else if ("play".equals(command)) {
            response = LanHttp.request("POST", "https://" + host + ":8080/v1/media?action=play", null, headers);
        } else if ("rewind".equals(command) || "forward".equals(command)) {
            String direction = "forward".equals(command) ? "forward" : "backward";
            response = LanHttp.request(
                "POST",
                "https://" + host + ":8080/v1/media?action=scan",
                "{\"direction\":\"" + direction + "\",\"durationInSeconds\":\"10\",\"speed\":\"1\"}",
                headers
            );
        } else if ("input".equals(command) || (command != null && command.startsWith("hdmi")) || "input-tv".equals(command)) {
            openInput(host, headers);
            return;
        } else if ("settings".equals(command)) {
            openMenuItem(host, headers, 7);
            return;
        } else if ("menu".equals(command)) {
            openSideMenu(host, headers);
            return;
        } else {
            press(host, headers, RemoteKeys.fire(command));
            response = "";
        }
        if (response != null && response.toLowerCase(Locale.US).contains("unauthorized")) {
            throw new Exception("La Fire TV rechazó el control");
        }
    }

    private void wake(String host) throws Exception {
        if (controlReady(host)) return;
        startRemote(host);
        long end = System.currentTimeMillis() + 2500;
        while (System.currentTimeMillis() < end) {
            if (controlReady(host) || remoteRunning(host)) return;
            Thread.sleep(200);
        }
    }

    private boolean controlReady(String host) {
        return LanHttp.portOpen(host, 8080, 350);
    }

    private void startRemote(String host) throws Exception {
        try {
            LanHttp.request("POST", "http://" + host + ":8009/apps/FireTVRemote", null, null);
        } catch (Exception first) {
            Thread.sleep(400);
            LanHttp.request("POST", "http://" + host + ":8009/apps/FireTVRemote", null, null);
        }
    }

    private boolean remoteRunning(String host) {
        try {
            String xml = LanHttp.request("GET", "http://" + host + ":8009/apps/FireTVRemote", null, null);
            return xml != null && xml.toLowerCase(Locale.US).contains("<state>running</state>");
        } catch (Exception ignored) {
            return false;
        }
    }

    private void waitForPinScreen(String host) throws Exception {
        long end = System.currentTimeMillis() + 2000;
        while (System.currentTimeMillis() < end) {
            if (remoteRunning(host)) return;
            Thread.sleep(200);
        }
    }

    private boolean pinDisplayed(String shown) {
        if (shown == null) return false;
        String text = shown.toLowerCase(Locale.US);
        return text.contains("ok") || text.contains("success");
    }

    private String requestPin(String host) throws Exception {
        return LanHttp.request(
            "POST",
            "https://" + host + ":8080/v1/FireTV/pin/display",
            "{\"friendlyName\":\"MaxController\"}",
            headers(null)
        );
    }

    private boolean transientFailure(String reason) {
        String text = reason == null ? "" : reason.toLowerCase(Locale.US);
        return text.contains("unexpected end of stream")
            || text.contains("failed to connect")
            || text.contains("timed out")
            || text.contains("timeout")
            || text.contains("econnreset")
            || text.contains("connection reset")
            || text.contains("broken pipe");
    }

    private Map<String, String> headers(String token) {
        Map<String, String> headers = new LinkedHashMap<>();
        headers.put("X-Api-Key", "0987654321");
        if (token != null && !token.isEmpty()) headers.put("X-Client-Token", token);
        return headers;
    }

    private void openInput(String host, Map<String, String> headers) throws Exception {
        try {
            LanHttp.request("POST", "https://" + host + ":8080/v1/FireTV?action=input", null, headers);
            return;
        } catch (Exception rejected) {
            String reason = rejected.getMessage() == null ? "" : rejected.getMessage().toLowerCase(Locale.US);
            if (!reason.contains("bad arguments")) throw rejected;
        }
        openMenuItem(host, headers, 1);
    }

    private void openSideMenu(String host, Map<String, String> headers) throws Exception {
        press(host, headers, "home");
        pause(1200);
        for (int step = 0; step < 8; step++) {
            press(host, headers, "dpad_left");
            pause(280);
        }
        pause(250);
        press(host, headers, "select");
        pause(1200);
        releaseKeys(host, headers);
    }

    private void openMenuItem(String host, Map<String, String> headers, int downsFromTop) throws Exception {
        openSideMenu(host, headers);
        for (int step = 0; step < 10; step++) {
            press(host, headers, "dpad_up");
            pause(320);
        }
        for (int step = 0; step < downsFromTop; step++) {
            press(host, headers, "dpad_down");
            pause(320);
        }
        pause(250);
        press(host, headers, "select");
        releaseKeys(host, headers);
    }

    private void press(String host, Map<String, String> headers, String action) throws Exception {
        String url = "https://" + host + ":8080/v1/FireTV?action=" + action;
        if (action.startsWith("dpad_") || "select".equals(action)) {
            keyEdge(url, headers, "keyUp");
            try {
                keyEdge(url, headers, "keyDown");
                pause(45);
            } finally {
                keyEdge(url, headers, "keyUp");
                keyEdge(url, headers, "keyUp");
            }
            return;
        }
        LanHttp.request("POST", url, null, headers);
    }

    private void keyEdge(String url, Map<String, String> headers, String edge) throws Exception {
        LanHttp.request("POST", url, "{\"keyActionType\":\"" + edge + "\"}", headers);
    }

    private void releaseKeys(String host, Map<String, String> headers) throws Exception {
        for (String action : new String[] {"dpad_up", "dpad_down", "dpad_left", "dpad_right", "select"}) {
            keyEdge("https://" + host + ":8080/v1/FireTV?action=" + action, headers, "keyUp");
        }
    }

    private String sendText(String host, Map<String, String> headers, String text) throws Exception {
        String clean = text == null ? "" : text;
        if (clean.isEmpty()) throw new Exception("Escribe algo para enviar a la TV");
        String body = "{\"text\":\"" + clean.replace("\\", "\\\\").replace("\"", "\\\"") + "\"}";
        try {
            return LanHttp.request("POST", "https://" + host + ":8080/v1/FireTV/keyboard", body, headers);
        } catch (Exception rejected) {
            return LanHttp.request("POST", "https://" + host + ":8080/v1/FireTV/text", body, headers);
        }
    }

    private void pause(int ms) throws Exception {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            throw new Exception("Se interrumpió el control");
        }
    }

    private String resolveApp(String host, String token, String target) throws Exception {
        String apps = "";
        try {
            apps = LanHttp.request("GET", "https://" + host + ":8080/v1/FireTV/appsV2", null, headers(token));
        } catch (Exception ignored) {
            return target;
        }
        JSONArray list;
        try {
            list = new JSONArray(apps);
        } catch (Exception ignored) {
            if (target != null && apps.contains("\"appId\":\"" + target + "\"")) return target;
            if (isMaxApp(target)) throw new Exception("HBO Max no está instalada en esta TV");
            if (target != null && !target.isEmpty() && apps.contains("\"appId\"")) {
                throw new Exception("Esa app no está instalada en esta TV");
            }
            return target;
        }
        return resolveAppFromList(list, target);
    }

    private String resolveAppFromList(JSONArray apps, String target) throws Exception {
        String namedMax = "";
        String packagedMax = "";
        boolean targetInstalled = false;
        for (int index = 0; index < apps.length(); index++) {
            JSONObject app = apps.optJSONObject(index);
            if (app == null) continue;
            if (!app.optBoolean("isInstalled", true)) continue;
            String appId = app.optString("appId", "");
            String name = app.optString("name", "");
            if (target != null && target.equals(appId)) targetInstalled = true;
            if (looksLikeMax(appId, name)) {
                if (name.toLowerCase(Locale.US).contains("hbo")) namedMax = appId;
                else if (packagedMax.isEmpty()) packagedMax = appId;
            }
        }
        if (targetInstalled) return target;
        if (isPrimeApp(target)) {
            String namedPrime = "";
            for (int index = 0; index < apps.length(); index++) {
                JSONObject app = apps.optJSONObject(index);
                if (app == null) continue;
                String appId = app.optString("appId", "");
                String name = app.optString("name", "").toLowerCase(Locale.US);
                if (appId.equals("com.amazon.firebat") || name.contains("prime video")) namedPrime = appId;
            }
            return namedPrime.isEmpty() ? "com.amazon.firebat" : namedPrime;
        }
        if (isMaxApp(target)) {
            if (!namedMax.isEmpty()) return namedMax;
            if (!packagedMax.isEmpty()) return packagedMax;
            throw new Exception("HBO Max no está instalada en esta TV");
        }
        if (target != null && !target.isEmpty() && apps.length() > 0) {
            throw new Exception("Esa app no está instalada en esta TV");
        }
        return target;
    }

    private boolean isPrimeApp(String target) {
        if (target == null) return false;
        String value = target.toLowerCase(Locale.US);
        return value.contains("avod") || value.contains("firebat") || value.contains("amazonvideo") || value.contains("prime");
    }

    private boolean isMaxApp(String target) {
        if (target == null) return false;
        String value = target.toLowerCase(Locale.US);
        return value.contains("hbo") || value.contains("wbd") || value.contains("max");
    }

    private boolean looksLikeMax(String appId, String name) {
        String id = appId == null ? "" : appId.toLowerCase(Locale.US);
        String label = name == null ? "" : name.toLowerCase(Locale.US).trim();
        return id.contains("hbo") || id.contains("wbd") || label.contains("hbo") || label.equals("max") || label.startsWith("max ");
    }
}
