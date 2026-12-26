package com.raffyrod.maxcontroller;

import android.Manifest;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothHidDevice;
import android.bluetooth.BluetoothHidDeviceAppSdpSettings;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

final class BluetoothHidRemote {
    private static final byte[] DESCRIPTOR = new byte[] {
        0x05, 0x01, 0x09, 0x06, (byte) 0xA1, 0x01, (byte) 0x85, 0x01,
        0x05, 0x07, 0x19, (byte) 0xE0, 0x29, (byte) 0xE7, 0x15, 0x00, 0x25, 0x01,
        0x75, 0x01, (byte) 0x95, 0x08, (byte) 0x81, 0x02,
        (byte) 0x95, 0x01, 0x75, 0x08, (byte) 0x81, 0x01,
        (byte) 0x95, 0x06, 0x75, 0x08, 0x15, 0x00, 0x25, 0x65,
        0x05, 0x07, 0x19, 0x00, 0x29, 0x65, (byte) 0x81, 0x00, (byte) 0xC0,
        0x05, 0x0C, 0x09, 0x01, (byte) 0xA1, 0x01, (byte) 0x85, 0x02,
        0x15, 0x00, 0x26, (byte) 0xFF, 0x03, 0x19, 0x00, 0x2A, (byte) 0xFF, 0x03,
        0x75, 0x10, (byte) 0x95, 0x01, (byte) 0x81, 0x00, (byte) 0xC0,
    };

    private final Context context;
    private BluetoothHidDevice hid;
    private BluetoothDevice connected;
    private boolean appRegistered;
    private CountDownLatch proxyReady = new CountDownLatch(1);
    private final BluetoothHidDevice.Callback hidCallback = new BluetoothHidDevice.Callback() {
        @Override
        public void onAppStatusChanged(BluetoothDevice plugged, boolean registeredNow) {
            appRegistered = registeredNow;
        }

        @Override
        public void onConnectionStateChanged(BluetoothDevice remote, int state) {
            if (state == BluetoothProfile.STATE_CONNECTED) connected = remote;
            if (state == BluetoothProfile.STATE_DISCONNECTED && remote.equals(connected)) connected = null;
        }
    };

    BluetoothHidRemote(Context context) {
        this.context = context.getApplicationContext();
    }

    boolean available() {
        BluetoothAdapter adapter = adapter();
        return adapter != null && Build.VERSION.SDK_INT >= 28;
    }

    void ensureReady(Activity activity) throws Exception {
        if (!available()) throw new Exception("Este teléfono no puede controlar por Bluetooth");
        if (!permissionsGranted()) {
            requestPermissions(activity);
            throw new Exception("Permite Bluetooth para buscar dispositivos");
        }
        BluetoothAdapter adapter = adapter();
        if (adapter == null || !adapter.isEnabled()) throw new Exception("Enciende el Bluetooth del teléfono");
        openProxy(adapter);
    }

    List<JSObject> scan() throws Exception {
        BluetoothAdapter adapter = adapter();
        Map<String, JSObject> found = new LinkedHashMap<>();
        for (BluetoothDevice device : adapter.getBondedDevices()) add(found, device, true);
        CountDownLatch done = new CountDownLatch(1);
        BroadcastReceiver receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ignored, Intent intent) {
                if (BluetoothDevice.ACTION_FOUND.equals(intent.getAction())) {
                    BluetoothDevice device = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
                    add(found, device, false);
                } else if (BluetoothAdapter.ACTION_DISCOVERY_FINISHED.equals(intent.getAction())) {
                    done.countDown();
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(BluetoothDevice.ACTION_FOUND);
        filter.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
        if (Build.VERSION.SDK_INT >= 33) context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
        else context.registerReceiver(receiver, filter);
        try {
            if (adapter.isDiscovering()) adapter.cancelDiscovery();
            adapter.startDiscovery();
            done.await(6, TimeUnit.SECONDS);
        } finally {
            adapter.cancelDiscovery();
            context.unregisterReceiver(receiver);
        }
        return new ArrayList<>(found.values());
    }

    synchronized void connect(String address) throws Exception {
        if (connected != null && address.equalsIgnoreCase(connected.getAddress()) && hid != null) return;
        BluetoothAdapter adapter = adapter();
        BluetoothDevice device = adapter.getRemoteDevice(address);
        if (device.getBondState() != BluetoothDevice.BOND_BONDED) {
            if (!device.createBond()) throw new Exception("No pude vincular ese dispositivo");
            waitBond(device);
        }
        openProxy(adapter);
        if (hid == null) throw new Exception("El teléfono no abrió el control Bluetooth");
        registerHid();
        hid.connect(device);
        long end = System.currentTimeMillis() + 8000;
        while (System.currentTimeMillis() < end) {
            if (connected != null && address.equalsIgnoreCase(connected.getAddress())) return;
            Thread.sleep(200);
        }
        throw new Exception("La TV no aceptó el control Bluetooth");
    }

    synchronized void command(String address, String command, String text) throws Exception {
        if (connected == null || !address.equalsIgnoreCase(connected.getAddress())) connect(address);
        if ("text".equals(command)) {
            String clean = text == null ? "" : text;
            for (int i = 0; i < clean.length(); i++) type(clean.charAt(i));
            return;
        }
        int consumer = BluetoothKeys.consumer(command);
        if (consumer != 0) {
            send(2, new byte[] { (byte) (consumer & 0xff), (byte) ((consumer >> 8) & 0xff) });
            send(2, new byte[] { 0, 0 });
            return;
        }
        int key = BluetoothKeys.keyboard(command);
        send(1, new byte[] { 0, 0, (byte) key, 0, 0, 0, 0, 0 });
        send(1, new byte[] { 0, 0, 0, 0, 0, 0, 0, 0 });
    }

    private void registerHid() throws Exception {
        if (appRegistered) return;
        BluetoothHidDeviceAppSdpSettings sdp = new BluetoothHidDeviceAppSdpSettings(
            "MaxController",
            "Remote",
            "RaffyRod",
            BluetoothHidDevice.SUBCLASS1_COMBO,
            DESCRIPTOR
        );
        if (!hid.registerApp(sdp, null, null, Runnable::run, hidCallback)) {
            throw new Exception("No pude anunciar el control Bluetooth");
        }
        long end = System.currentTimeMillis() + 4000;
        while (System.currentTimeMillis() < end && !appRegistered) Thread.sleep(100);
        if (!appRegistered) throw new Exception("No pude anunciar el control Bluetooth");
    }

    private void type(char letter) throws Exception {
        int key;
        byte modifier = 0;
        if (letter >= 'a' && letter <= 'z') key = 0x04 + (letter - 'a');
        else if (letter >= 'A' && letter <= 'Z') {
            key = 0x04 + (letter - 'A');
            modifier = 0x02;
        } else if (letter >= '1' && letter <= '9') key = 0x1E + (letter - '1');
        else if (letter == '0') key = 0x27;
        else if (letter == ' ') key = 0x2C;
        else return;
        send(1, new byte[] { modifier, 0, (byte) key, 0, 0, 0, 0, 0 });
        send(1, new byte[] { 0, 0, 0, 0, 0, 0, 0, 0 });
    }

    private void send(int reportId, byte[] report) throws Exception {
        if (hid == null || connected == null || !hid.sendReport(connected, reportId, report)) {
            throw new Exception("La TV no recibió la tecla Bluetooth");
        }
        Thread.sleep(40);
    }

    private void openProxy(BluetoothAdapter adapter) throws Exception {
        if (hid != null) return;
        proxyReady = new CountDownLatch(1);
        adapter.getProfileProxy(context, new BluetoothProfile.ServiceListener() {
            @Override
            public void onServiceConnected(int profile, BluetoothProfile proxy) {
                hid = (BluetoothHidDevice) proxy;
                proxyReady.countDown();
            }

            @Override
            public void onServiceDisconnected(int profile) {
                hid = null;
                appRegistered = false;
                connected = null;
            }
        }, BluetoothProfile.HID_DEVICE);
        if (!proxyReady.await(4, TimeUnit.SECONDS) || hid == null) {
            throw new Exception("Este teléfono no puede anunciarse como control Bluetooth");
        }
    }

    private void waitBond(BluetoothDevice device) throws Exception {
        long end = System.currentTimeMillis() + 20000;
        while (System.currentTimeMillis() < end) {
            if (device.getBondState() == BluetoothDevice.BOND_BONDED) return;
            Thread.sleep(250);
        }
        throw new Exception("Acepta la vinculación Bluetooth en la TV");
    }

    private void add(Map<String, JSObject> found, BluetoothDevice device, boolean bonded) {
        if (device == null || device.getAddress() == null) return;
        String name = device.getName();
        if (name == null || name.trim().isEmpty()) name = "Bluetooth " + device.getAddress();
        JSObject item = new JSObject();
        item.put("id", "bt-" + device.getAddress());
        item.put("name", name);
        item.put("brand", "Bluetooth");
        item.put("kind", "tv");
        item.put("platform", "bluetooth");
        item.put("transport", "bluetooth");
        item.put("host", device.getAddress());
        item.put("pair", bonded ? "none" : "approve");
        found.put(device.getAddress(), item);
    }

    private boolean permissionsGranted() {
        if (Build.VERSION.SDK_INT >= 31) {
            return granted(Manifest.permission.BLUETOOTH_CONNECT)
                && granted(Manifest.permission.BLUETOOTH_SCAN)
                && granted(Manifest.permission.BLUETOOTH_ADVERTISE);
        }
        return granted(Manifest.permission.ACCESS_FINE_LOCATION);
    }

    private void requestPermissions(Activity activity) {
        if (activity == null) return;
        String[] permissions = Build.VERSION.SDK_INT >= 31
            ? new String[] {
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_SCAN,
                Manifest.permission.BLUETOOTH_ADVERTISE,
            }
            : new String[] { Manifest.permission.ACCESS_FINE_LOCATION };
        activity.runOnUiThread(() -> ActivityCompat.requestPermissions(activity, permissions, 71));
    }

    private boolean granted(String permission) {
        return ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED;
    }

    private BluetoothAdapter adapter() {
        BluetoothManager manager = (BluetoothManager) context.getSystemService(Context.BLUETOOTH_SERVICE);
        return manager == null ? BluetoothAdapter.getDefaultAdapter() : manager.getAdapter();
    }
}
