package com.raffyrod.maxcontroller;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class RemoteKeysTest {
    @Test
    public void mapsDirectionalAndVolumeKeysForEachPlatform() throws Exception {
        assertEquals("Select", RemoteKeys.roku("ok"));
        assertEquals("dpad_left", RemoteKeys.fire("left"));
        assertEquals("KEY_ENTER", RemoteKeys.samsung("ok"));
        assertEquals("ENTER", RemoteKeys.lg("ok"));
        assertEquals("InputTuner", RemoteKeys.roku("hdmi1"));
        assertEquals("mute", RemoteKeys.fire("mute"));
        assertEquals("VolumeMute", RemoteKeys.roku("mute"));
        assertEquals("KEY_MUTE", RemoteKeys.samsung("mute"));
        assertEquals("volume_up", RemoteKeys.fire("vol-up"));
        assertEquals("volume_down", RemoteKeys.fire("vol-down"));
    }

    @Test
    public void rejectsPlaceholderPairingTokens() {
        assertFalse(RemoteKeys.realPairToken("firetv-token"));
        assertFalse(RemoteKeys.realFireToken("OK"));
        assertTrue(RemoteKeys.realFireToken("abc123"));
    }

    @Test(expected = Exception.class)
    public void rejectsUnknownFireKeys() throws Exception {
        RemoteKeys.fire("settings");
    }
}
