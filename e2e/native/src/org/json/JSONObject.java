package org.json;

import java.util.LinkedHashMap;
import java.util.Map;

public class JSONObject {
    final Map<String, Object> map = new LinkedHashMap<>();

    public JSONObject() {}

    public JSONObject(String source) {
        Object parsed = Json.parse(source);
        if (!(parsed instanceof JSONObject)) throw new IllegalArgumentException("Expected object");
        map.putAll(((JSONObject) parsed).map);
    }

    public JSONObject put(String key, Object value) {
        map.put(key, value);
        return this;
    }

    public JSONObject put(String key, boolean value) {
        return put(key, (Object) value);
    }

    public JSONObject put(String key, int value) {
        return put(key, (Object) value);
    }

    public String optString(String key, String fallback) {
        Object value = map.get(key);
        return value == null ? fallback : String.valueOf(value);
    }

    public String optString(String key) {
        return optString(key, "");
    }

    public boolean optBoolean(String key, boolean fallback) {
        Object value = map.get(key);
        return value instanceof Boolean ? (Boolean) value : fallback;
    }

    public java.util.Set<String> keys() {
        return map.keySet();
    }

    public Object opt(String key) {
        return map.get(key);
    }

    @Override
    public String toString() {
        return Json.write(this);
    }
}
