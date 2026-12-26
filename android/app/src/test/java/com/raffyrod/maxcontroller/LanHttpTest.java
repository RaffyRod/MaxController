package com.raffyrod.maxcontroller;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class LanHttpTest {
    @Test
    public void readsJsonAndXmlFieldsFromTvResponses() {
        assertEquals("paired-token", LanHttp.jsonField("{\"description\":\"paired-token\"}", "description"));
        assertEquals("running", LanHttp.xmlField("<state>running</state>", "state"));
        assertEquals("FireTVRemote", LanHttp.header("Content-Type: text/xml\r\nX-App: FireTVRemote\r\n", "x-app"));
    }

    @Test
    public void returnsEmptyWhenTheFieldIsMissing() {
        assertEquals("", LanHttp.jsonField("{}", "description"));
        assertEquals("", LanHttp.xmlField("<apps/>", "state"));
        assertEquals("", LanHttp.header("Host: tv\r\n", "x-app"));
    }
}
