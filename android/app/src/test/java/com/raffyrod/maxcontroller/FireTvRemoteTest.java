package com.raffyrod.maxcontroller;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class FireTvRemoteTest {
    private final FireTvRemote remote = new FireTvRemote();

    @Test
    public void mapsWrongPinToAStableSpanishReason() {
        assertEquals("PIN incorrecto", remote.pairReason("invalid pin"));
    }

    @Test
    public void mapsATransientNetworkFailureToARetryReason() {
        assertEquals(
            "La TV no respondió. Prueba el mismo PIN otra vez.",
            remote.pairReason("timed out")
        );
    }
}
