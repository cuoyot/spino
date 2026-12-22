package com.miguecoll.spino;

import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;

/** Remove common location-bearing boxes in a staged ISO BMFF movie without repacking the tracks. */
final class SocialVideoMetadata {
    private static final int MOOV = 0x6d6f6f76, TRAK = 0x7472616b, UDTA = 0x75647461;
    private static final int META = 0x6d657461, XYZ = 0xa978797a, LOCI = 0x6c6f6369, FREE = 0x66726565;

    private SocialVideoMetadata() {}

    static void clean(File copy) throws IOException {
        try (RandomAccessFile file = new RandomAccessFile(copy, "rw")) {
            strip(file, 0, file.length(), 0);
        }
    }

    private static void strip(RandomAccessFile file, long start, long end, int depth) throws IOException {
        if (depth > 4) throw new IOException("Unexpected video metadata nesting.");
        while (end - start >= 8) {
            file.seek(start);
            long size = file.readInt() & 0xffffffffL;
            int kind = file.readInt();
            if (size == 1) {
                if (end - start < 16) throw new IOException("Invalid video header.");
                size = file.readLong();
            } else if (size == 0) {
                size = end - start;
            }
            long payload = file.getFilePointer();
            if (size < payload - start || size > end - start) throw new IOException("Invalid video box.");
            long next = start + size;
            if (kind == MOOV || kind == TRAK || kind == UDTA) {
                strip(file, payload, next, depth + 1);
            } else if (kind == XYZ || kind == LOCI || (kind == META && depth > 0)) {
                // QuickTime location, 3GPP location and keyed movie/track metadata.
                // Keep box lengths and absolute sample offsets intact, including fast-start movies.
                file.seek(start + 4);
                file.writeInt(FREE);
                file.seek(payload);
                byte[] zeros = new byte[8192];
                while (file.getFilePointer() < next) {
                    file.write(zeros, 0, (int) Math.min(zeros.length, next - file.getFilePointer()));
                }
            }
            start = next;
        }
    }
}
