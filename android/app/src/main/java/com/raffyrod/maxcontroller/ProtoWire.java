package com.raffyrod.maxcontroller;

import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

final class ProtoWire {
    private ProtoWire() {}

    static final class Writer {
        private final ByteArrayOutputStream out = new ByteArrayOutputStream();

        void uint(int field, long value) {
            tag(field, 0);
            varint(value);
        }

        void bytes(int field, byte[] value) {
            tag(field, 2);
            varint(value.length);
            out.write(value, 0, value.length);
        }

        void string(int field, String value) {
            bytes(field, value.getBytes(StandardCharsets.UTF_8));
        }

        void message(int field, Writer nested) {
            bytes(field, nested.toByteArray());
        }

        byte[] toByteArray() {
            return out.toByteArray();
        }

        private void tag(int field, int wire) {
            varint(((long) field << 3) | wire);
        }

        private void varint(long value) {
            long current = value;
            while ((current & ~0x7fL) != 0) {
                out.write((int) ((current & 0x7f) | 0x80));
                current >>>= 7;
            }
            out.write((int) current);
        }
    }

    static final class Field {
        final int number;
        final int wire;
        final long varint;
        final byte[] bytes;

        Field(int number, int wire, long varint, byte[] bytes) {
            this.number = number;
            this.wire = wire;
            this.varint = varint;
            this.bytes = bytes;
        }
    }

    static List<Field> parse(byte[] data) {
        List<Field> fields = new ArrayList<>();
        int offset = 0;
        while (offset < data.length) {
            long[] key = readVarint(data, offset);
            offset = (int) key[1];
            int number = (int) (key[0] >>> 3);
            int wire = (int) (key[0] & 7);
            if (wire == 0) {
                long[] value = readVarint(data, offset);
                offset = (int) value[1];
                fields.add(new Field(number, wire, value[0], null));
            } else if (wire == 2) {
                long[] length = readVarint(data, offset);
                offset = (int) length[1];
                int size = (int) length[0];
                if (size < 0 || offset + size > data.length) break;
                byte[] slice = new byte[size];
                System.arraycopy(data, offset, slice, 0, size);
                offset += size;
                fields.add(new Field(number, wire, size, slice));
            } else if (wire == 1) {
                offset += 8;
            } else if (wire == 5) {
                offset += 4;
            } else {
                break;
            }
        }
        return fields;
    }

    static Field first(List<Field> fields, int number) {
        for (Field field : fields) {
            if (field.number == number) return field;
        }
        return null;
    }

    static boolean has(List<Field> fields, int number) {
        return first(fields, number) != null;
    }

    static long uint(List<Field> fields, int number, long fallback) {
        Field field = first(fields, number);
        return field == null || field.wire != 0 ? fallback : field.varint;
    }

    static void writeFrame(OutputStream out, byte[] message) throws IOException {
        writeVarint(out, message.length);
        out.write(message);
        out.flush();
    }

    static byte[] readFrame(InputStream in) throws IOException {
        int length = readVarint(in);
        if (length < 0 || length > 64 * 1024) throw new IOException("Mensaje remoto inválido");
        byte[] data = new byte[length];
        int offset = 0;
        while (offset < length) {
            int read = in.read(data, offset, length - offset);
            if (read < 0) throw new EOFException("La TV cerró el control");
            offset += read;
        }
        return data;
    }

    private static void writeVarint(OutputStream out, int value) throws IOException {
        int current = value;
        while ((current & ~0x7f) != 0) {
            out.write((current & 0x7f) | 0x80);
            current >>>= 7;
        }
        out.write(current);
    }

    private static int readVarint(InputStream in) throws IOException {
        int result = 0;
        int shift = 0;
        while (shift < 32) {
            int next = in.read();
            if (next < 0) throw new EOFException("La TV cerró el control");
            result |= (next & 0x7f) << shift;
            if ((next & 0x80) == 0) return result;
            shift += 7;
        }
        throw new IOException("Mensaje remoto inválido");
    }

    private static long[] readVarint(byte[] data, int offset) {
        long result = 0;
        int shift = 0;
        int index = offset;
        while (index < data.length && shift < 64) {
            int next = data[index++] & 0xff;
            result |= (long) (next & 0x7f) << shift;
            if ((next & 0x80) == 0) return new long[] { result, index };
            shift += 7;
        }
        return new long[] { 0, data.length };
    }
}
