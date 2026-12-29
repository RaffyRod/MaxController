package com.raffyrod.maxcontroller;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;

import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPublicKey;
import org.junit.Test;

public class AndroidTvRemoteTest {
    private static RSAPublicKey key() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(1024);
        return (RSAPublicKey) generator.generateKeyPair().getPublic();
    }

    @Test
    public void acceptsOnlyTheChecksumThatMatchesBothKeys() throws Exception {
        RSAPublicKey client = key();
        RSAPublicKey server = key();
        int matches = 0;
        byte[] found = null;
        for (int i = 0; i < 256; i++) {
            byte[] secret = AndroidTvRemote.pairingSecret(client, server, String.format("%02XABCD", i));
            if (secret != null) {
                matches++;
                found = secret;
                assertEquals(i, secret[0] & 0xff);
            }
        }
        assertEquals(1, matches);
        assertNotNull(found);
        String wrong = String.format("%02XABCD", ((found[0] & 0xff) + 1) % 256);
        assertNull(AndroidTvRemote.pairingSecret(client, server, wrong));
    }

    @Test
    public void asksForANewCodeWhenTheTvClosesPairing() {
        assertEquals("PIN incorrecto. Pide uno nuevo.", AndroidTvRemote.finishReason(402));
        assertEquals("Pide el PIN otra vez", AndroidTvRemote.finishReason(400));
    }

    @Test
    public void opensAppsThroughTheirDeepLinks() {
        assertEquals("https://www.youtube.com", AndroidTvRemote.appLink("com.google.android.youtube.tv"));
        assertEquals("spotify://", AndroidTvRemote.appLink("spotify://"));
        assertEquals("market://launch?id=com.other", AndroidTvRemote.appLink("com.other"));
    }

    @Test
    public void encodesSymbolsTypedOnARoku() throws Exception {
        assertEquals("%20", RokuRemote.literal(' '));
        assertEquals("%23", RokuRemote.literal('#'));
        assertEquals("a", RokuRemote.literal('a'));
    }
}
