package com.raffyrod.maxcontroller;

final class RokuRemote {
    void command(String host, String command, String target, String text) throws Exception {
        if ("launch".equals(command)) {
            LanHttp.request("POST", "http://" + host + ":8060/launch/" + target, null, null);
            return;
        }
        if ("text".equals(command)) {
            for (char letter : text.toCharArray()) {
                LanHttp.request("POST", "http://" + host + ":8060/keypress/Lit_" + letter, null, null);
            }
            return;
        }
        LanHttp.request("POST", "http://" + host + ":8060/keypress/" + RemoteKeys.roku(command), null, null);
    }
}
