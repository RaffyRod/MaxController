package com.raffyrod.maxcontroller;

final class RokuRemote {
    static boolean speaks(String host) {
        try {
            String info = LanHttp.request("GET", "http://" + host + ":8060/query/device-info", null, null, 700, 900);
            return info != null && info.toLowerCase(java.util.Locale.US).contains("roku");
        } catch (Exception ignored) {
            return false;
        }
    }

    static String describe(String host, String field) {
        try {
            String info = LanHttp.request("GET", "http://" + host + ":8060/query/device-info", null, null, 700, 900);
            return LanHttp.xmlField(info, field);
        } catch (Exception ignored) {
            return "";
        }
    }

    static String literal(char letter) throws Exception {
        return java.net.URLEncoder.encode(String.valueOf(letter), "UTF-8").replace("+", "%20");
    }

    void command(String host, String command, String target, String text) throws Exception {
        try {
            if ("launch".equals(command)) {
                LanHttp.request("POST", "http://" + host + ":8060/launch/" + target, null, null);
            } else if ("text".equals(command)) {
                for (char letter : text.toCharArray()) {
                    LanHttp.request("POST", "http://" + host + ":8060/keypress/Lit_" + literal(letter), null, null);
                }
            } else {
                LanHttp.request("POST", "http://" + host + ":8060/keypress/" + RemoteKeys.roku(command), null, null);
            }
        } catch (Exception error) {
            String reason = error.getMessage() == null ? "" : error.getMessage().toLowerCase(java.util.Locale.US);
            if (reason.contains("403") || reason.contains("forbidden") || reason.contains("limited mode")) {
                throw new Exception("En la Roku activa Control por apps móviles");
            }
            throw error;
        }
    }
}
