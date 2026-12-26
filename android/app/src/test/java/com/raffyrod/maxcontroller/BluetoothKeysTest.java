package com.raffyrod.maxcontroller;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class BluetoothKeysTest {
    @Test
    public void mapsRemoteButtonsToKeyboardAndConsumerKeys() throws Exception {
        assertEquals(0x52, BluetoothKeys.keyboard("up"));
        assertEquals(0x28, BluetoothKeys.keyboard("ok"));
        assertEquals(0xE9, BluetoothKeys.consumer("vol-up"));
        assertEquals(0x30, BluetoothKeys.consumer("power"));
        assertEquals(0, BluetoothKeys.consumer("left"));
    }
}
