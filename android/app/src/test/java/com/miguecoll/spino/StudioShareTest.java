package com.miguecoll.spino;

import java.io.ByteArrayInputStream;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import org.junit.Test;
import static org.junit.Assert.*;

public class StudioShareTest {
    @Test public void decodesMusicalTitlesWithoutTruncation() throws Exception {
        String json = "{\"name\":\"Réexposition · 🎹\"}";
        assertEquals(json, StudioShare.readJson(new ByteArrayInputStream(json.getBytes(StandardCharsets.UTF_8))));
    }

    @Test public void rejectsOversizeInput() throws Exception {
        assertEquals("", StudioShare.readJson(new ByteArrayInputStream(new byte[250001])));
    }

    @Test(expected = CharacterCodingException.class) public void rejectsBrokenUtf8() throws Exception {
        StudioShare.readJson(new ByteArrayInputStream(new byte[]{(byte)0xc3}));
    }
}
