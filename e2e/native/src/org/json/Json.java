package org.json;

import java.util.Map;

final class Json {
    private final String text;
    private int at;

    private Json(String text) {
        this.text = text;
    }

    static Object parse(String text) {
        Json json = new Json(text);
        Object value = json.value();
        json.space();
        if (json.at != text.length()) throw new IllegalArgumentException("Trailing JSON");
        return value;
    }

    private void space() {
        while (at < text.length() && Character.isWhitespace(text.charAt(at))) at++;
    }

    private char peek() {
        space();
        if (at >= text.length()) throw new IllegalArgumentException("Unexpected end of JSON");
        return text.charAt(at);
    }

    private void expect(char c) {
        if (peek() != c) throw new IllegalArgumentException("Expected " + c);
        at++;
    }

    private Object value() {
        char c = peek();
        if (c == '{') {
            at++;
            JSONObject object = new JSONObject();
            if (peek() == '}') { at++; return object; }
            while (true) {
                String key = string();
                expect(':');
                object.map.put(key, value());
                char next = peek();
                at++;
                if (next == '}') return object;
                if (next != ',') throw new IllegalArgumentException("Bad object");
            }
        }
        if (c == '[') {
            at++;
            JSONArray array = new JSONArray();
            if (peek() == ']') { at++; return array; }
            while (true) {
                array.list.add(value());
                char next = peek();
                at++;
                if (next == ']') return array;
                if (next != ',') throw new IllegalArgumentException("Bad array");
            }
        }
        if (c == '"') return string();
        int start = at;
        while (at < text.length() && ",}] \n\r\t".indexOf(text.charAt(at)) < 0) at++;
        String word = text.substring(start, at);
        if (word.equals("true")) return true;
        if (word.equals("false")) return false;
        if (word.equals("null")) return null;
        return word.contains(".") ? (Object) Double.parseDouble(word) : (Object) Long.parseLong(word);
    }

    private String string() {
        expect('"');
        StringBuilder out = new StringBuilder();
        while (true) {
            char c = text.charAt(at++);
            if (c == '"') return out.toString();
            if (c != '\\') { out.append(c); continue; }
            char e = text.charAt(at++);
            switch (e) {
                case 'n': out.append('\n'); break;
                case 'r': out.append('\r'); break;
                case 't': out.append('\t'); break;
                case 'b': out.append('\b'); break;
                case 'f': out.append('\f'); break;
                case 'u': out.append((char) Integer.parseInt(text.substring(at, at + 4), 16)); at += 4; break;
                default: out.append(e);
            }
        }
    }

    static String write(Object value) {
        if (value == null) return "null";
        if (value instanceof JSONObject) {
            StringBuilder out = new StringBuilder("{");
            for (Map.Entry<String, Object> entry : ((JSONObject) value).map.entrySet()) {
                if (out.length() > 1) out.append(',');
                out.append(quote(entry.getKey())).append(':').append(write(entry.getValue()));
            }
            return out.append('}').toString();
        }
        if (value instanceof JSONArray) {
            StringBuilder out = new StringBuilder("[");
            for (Object item : ((JSONArray) value).list) {
                if (out.length() > 1) out.append(',');
                out.append(write(item));
            }
            return out.append(']').toString();
        }
        if (value instanceof Number || value instanceof Boolean) return value.toString();
        return quote(value.toString());
    }

    private static String quote(String value) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : value.toCharArray()) {
            if (c == '"' || c == '\\') out.append('\\').append(c);
            else if (c < 0x20) out.append(String.format("\\u%04x", (int) c));
            else out.append(c);
        }
        return out.append('"').toString();
    }
}
