package com.miguecoll.spino;

import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Arrays;

import static org.junit.Assert.*;

public class SocialVideoMetadataTest {
    @Rule public TemporaryFolder folder = new TemporaryFolder();

    private static byte[] concat(byte[]... parts) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        for (byte[] part : parts) out.write(part);
        return out.toByteArray();
    }

    private static byte[] box(String name, byte[] payload) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        DataOutputStream data = new DataOutputStream(out);
        data.writeInt(payload.length + 8);
        data.writeBytes(name);
        data.write(payload);
        return out.toByteArray();
    }

    @Test public void stripsMovieAndTrackLocationMetadataWithoutMovingSampleData() throws Exception {
        File copy = folder.newFile("staged.mp4");
        byte[] coordinates = "+00.000-000.000/".getBytes(StandardCharsets.US_ASCII);
        byte[] location = box("\u00a9xyz", coordinates);
        byte[] header = box("ftyp", new byte[8]);
        byte[] metadata = box("meta", coordinates);
        byte[] movie = box("moov", concat(
            box("udta", concat(location, box("loci", coordinates))), box("trak", metadata)));
        byte[] samples = box("mdat", location);
        byte[] input = concat(header, movie, samples);
        Files.write(copy.toPath(), input);
        SocialVideoMetadata.clean(copy);
        byte[] result = Files.readAllBytes(copy.toPath());
        byte[] empty = box("free", new byte[coordinates.length]);
        byte[] expected = box("moov", concat(box("udta", concat(empty, empty)), box("trak", empty)));
        assertEquals(input.length, result.length);
        assertArrayEquals(concat(header, expected, samples), result);
        assertArrayEquals(samples, Arrays.copyOfRange(result, header.length + movie.length, result.length));
    }

    @Test public void rejectsBoxesLargerThanTheirContainer() throws Exception {
        File copy = folder.newFile("truncated.mp4");
        byte[] invalid = box("moov", box("loci", new byte[4]));
        invalid[11] = 100;
        Files.write(copy.toPath(), invalid);
        assertThrows(IOException.class, () -> SocialVideoMetadata.clean(copy));
        assertArrayEquals(invalid, Files.readAllBytes(copy.toPath()));
    }
}
