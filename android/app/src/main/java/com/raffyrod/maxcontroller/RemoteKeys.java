package com.raffyrod.maxcontroller;

import java.util.Locale;

final class RemoteKeys {
    private RemoteKeys() {}

    static String roku(String command) {
        if ("vol-up".equals(command)) return "VolumeUp";
        if ("vol-down".equals(command)) return "VolumeDown";
        if ("mute".equals(command)) return "VolumeMute";
        if ("ch-up".equals(command)) return "ChannelUp";
        if ("ch-down".equals(command)) return "ChannelDown";
        if ("ok".equals(command)) return "Select";
        if ("back".equals(command)) return "Back";
        if ("home".equals(command)) return "Home";
        if ("play".equals(command)) return "Play";
        if ("rewind".equals(command)) return "Rev";
        if ("forward".equals(command)) return "Fwd";
        if ("up".equals(command)) return "Up";
        if ("down".equals(command)) return "Down";
        if ("left".equals(command)) return "Left";
        if ("right".equals(command)) return "Right";
        if ("power".equals(command)) return "Power";
        if ("delete".equals(command)) return "Backspace";
        if ("menu".equals(command)) return "Info";
        if ("input".equals(command) || (command != null && command.startsWith("hdmi"))) return "InputTuner";
        return "Home";
    }

    static String fire(String command) throws Exception {
        if ("up".equals(command)) return "dpad_up";
        if ("down".equals(command)) return "dpad_down";
        if ("left".equals(command)) return "dpad_left";
        if ("right".equals(command)) return "dpad_right";
        if ("ok".equals(command)) return "select";
        if ("vol-up".equals(command)) return "volume_up";
        if ("vol-down".equals(command)) return "volume_down";
        if ("mute".equals(command)) return "mute";
        if ("home".equals(command)) return "home";
        if ("back".equals(command)) return "back";
        if ("menu".equals(command)) return "menu";
        if ("guide".equals(command)) return "epg";
        if ("power".equals(command)) return "power";
        throw new Exception("Esa tecla no está en la Fire TV");
    }

    static String samsung(String command) {
        if ("vol-up".equals(command)) return "KEY_VOLUP";
        if ("vol-down".equals(command)) return "KEY_VOLDOWN";
        if ("mute".equals(command)) return "KEY_MUTE";
        if ("ch-up".equals(command)) return "KEY_CHUP";
        if ("ch-down".equals(command)) return "KEY_CHDOWN";
        if ("ok".equals(command)) return "KEY_ENTER";
        if ("back".equals(command)) return "KEY_RETURN";
        if ("home".equals(command)) return "KEY_HOME";
        if ("input".equals(command) || (command != null && command.startsWith("hdmi"))) return "KEY_SOURCE";
        if ("power".equals(command)) return "KEY_POWER";
        if ("up".equals(command)) return "KEY_UP";
        if ("down".equals(command)) return "KEY_DOWN";
        if ("left".equals(command)) return "KEY_LEFT";
        if ("right".equals(command)) return "KEY_RIGHT";
        if ("menu".equals(command)) return "KEY_MENU";
        if ("settings".equals(command)) return "KEY_MENU";
        if ("guide".equals(command)) return "KEY_GUIDE";
        if ("play".equals(command)) return "KEY_PLAY";
        if ("rewind".equals(command)) return "KEY_REWIND";
        if ("forward".equals(command)) return "KEY_FF";
        return "KEY_HOME";
    }

    static String lg(String command) {
        if ("ok".equals(command)) return "ENTER";
        if ("vol-up".equals(command)) return "VOLUMEUP";
        if ("vol-down".equals(command)) return "VOLUMEDOWN";
        if ("mute".equals(command)) return "MUTE";
        if ("ch-up".equals(command)) return "CHANNELUP";
        if ("ch-down".equals(command)) return "CHANNELDOWN";
        if ("back".equals(command)) return "BACK";
        if ("home".equals(command)) return "HOME";
        if ("up".equals(command)) return "UP";
        if ("down".equals(command)) return "DOWN";
        if ("left".equals(command)) return "LEFT";
        if ("right".equals(command)) return "RIGHT";
        if ("play".equals(command)) return "PLAY";
        if ("rewind".equals(command)) return "REWIND";
        if ("forward".equals(command)) return "FASTFORWARD";
        if ("guide".equals(command)) return "GUIDE";
        if ("menu".equals(command) || "settings".equals(command)) return "MENU";
        if ("input".equals(command) || (command != null && command.startsWith("hdmi"))) return "INPUT";
        return command == null ? "HOME" : command.toUpperCase(Locale.US).replace("-", "");
    }

    static boolean realPairToken(String token) {
        if (token == null) return false;
        String value = token.trim();
        return !value.isEmpty() && !value.endsWith("-token");
    }

    static boolean realFireToken(String token) {
        if (token == null) return false;
        String value = token.trim();
        return !value.isEmpty()
            && !"OK".equalsIgnoreCase(value)
            && !value.endsWith("-token")
            && !value.toLowerCase(Locale.US).contains("unauthorized");
    }
}
