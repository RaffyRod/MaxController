package com.raffyrod.maxcontroller;

import android.app.Activity;
import android.content.Context;
import com.getcapacitor.JSObject;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Simulated Bluetooth HID service for the desktop bridge. */
final class BluetoothHidRemote {
    BluetoothHidRemote(Context context) {}

    boolean available() {
        return SimNet.bluetooth.optBoolean("enabled", false);
    }

    void ensureReady(Activity activity) throws Exception {
        if (!available()) throw new Exception("Enciende el Bluetooth del teléfono");
    }

    List<JSObject> scan() {
        List<JSObject> result = new ArrayList<>();
        Object list = SimNet.bluetooth.opt("devices");
        if (!(list instanceof JSONArray)) return result;
        JSONArray devices = (JSONArray) list;
        for (int i = 0; i < devices.length(); i++) {
            JSONObject item = devices.getJSONObject(i);
            JSObject device = new JSObject();
            String host = item.optString("host");
            device.put("id", "bt-" + host);
            device.put("name", item.optString("name"));
            device.put("brand", "Bluetooth");
            device.put("kind", "tv");
            device.put("platform", "bluetooth");
            device.put("transport", "bluetooth");
            device.put("host", host);
            device.put("pair", "approve");
            result.add(device);
        }
        return result;
    }

    void connect(String host) throws Exception {
        if (SimNet.bluetooth.optBoolean("reject", false)) throw new Exception("La TV no aceptó el control Bluetooth");
    }

    void command(String host, String command, String text) throws Exception {
        if (!"text".equals(command) && BluetoothKeys.consumer(command) == 0) BluetoothKeys.keyboard(command);
        SimNet.bluetoothSent.put("text".equals(command) ? "text:" + text : command);
    }
}
