package org.json;

import java.util.ArrayList;
import java.util.List;

public class JSONArray {
    final List<Object> list = new ArrayList<>();

    public JSONArray() {}

    public JSONArray(String source) {
        Object parsed = Json.parse(source);
        if (!(parsed instanceof JSONArray)) throw new IllegalArgumentException("Expected array");
        list.addAll(((JSONArray) parsed).list);
    }

    public JSONArray put(Object value) {
        list.add(value);
        return this;
    }

    public int length() {
        return list.size();
    }

    public JSONObject getJSONObject(int index) {
        return (JSONObject) list.get(index);
    }

    public JSONObject optJSONObject(int index) {
        Object value = list.get(index);
        return value instanceof JSONObject ? (JSONObject) value : null;
    }

    public String getString(int index) {
        return String.valueOf(list.get(index));
    }

    public int getInt(int index) {
        return ((Number) list.get(index)).intValue();
    }

    @Override
    public String toString() {
        return Json.write(this);
    }
}
