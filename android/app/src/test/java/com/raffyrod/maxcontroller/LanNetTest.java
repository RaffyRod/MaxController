package com.raffyrod.maxcontroller;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class LanNetTest {
    @Test
    public void phoneAndTvOnDifferentPrivateNetworksAreNotTheSameLan() {
        assertFalse(LanNet.sameSubnet("192.168.100.164", "10.0.0.135"));
        assertTrue(LanNet.sameSubnet("10.0.0.4", "10.0.0.135"));
    }
}
