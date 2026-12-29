package com.raffyrod.maxcontroller;

final class BluetoothKeys {
    private BluetoothKeys() {}

    static int keyboard(String command) throws Exception {
        if ("up".equals(command)) return 0x52;
        if ("down".equals(command)) return 0x51;
        if ("left".equals(command)) return 0x50;
        if ("right".equals(command)) return 0x4F;
        if ("ok".equals(command)) return 0x28;
        if ("back".equals(command)) return 0x29;
        if ("home".equals(command)) return 0x4A;
        if ("delete".equals(command)) return 0x2A;
        throw new Exception("Esa tecla Bluetooth no está lista");
    }

    static int consumer(String command) {
        if ("vol-up".equals(command)) return 0xE9;
        if ("vol-down".equals(command)) return 0xEA;
        if ("mute".equals(command)) return 0xE2;
        if ("power".equals(command)) return 0x30;
        if ("play".equals(command)) return 0xCD;
        if ("rewind".equals(command)) return 0xB4;
        if ("forward".equals(command)) return 0xB3;
        if ("ch-up".equals(command)) return 0x9C;
        if ("ch-down".equals(command)) return 0x9D;
        if ("menu".equals(command)) return 0x40;
        return 0;
    }
}
