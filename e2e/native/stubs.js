/** Minimal Android and Capacitor classes that let MaxBridgePlugin run on a desktop JVM. */
export const STUBS = {
  "com/getcapacitor/JSObject.java": `package com.getcapacitor;
public class JSObject extends org.json.JSONObject {
  public String getString(String key) { return optString(key, null); }
}`,
  "com/getcapacitor/JSArray.java": `package com.getcapacitor;
public class JSArray extends org.json.JSONArray {
  public JSArray() {}
  public JSArray(org.json.JSONArray source) { super(source.toString()); }
}`,
  "com/getcapacitor/PluginMethod.java": `package com.getcapacitor;
@java.lang.annotation.Retention(java.lang.annotation.RetentionPolicy.RUNTIME)
public @interface PluginMethod {}`,
  "com/getcapacitor/annotation/CapacitorPlugin.java": `package com.getcapacitor.annotation;
public @interface CapacitorPlugin { String name(); }`,
  "com/getcapacitor/PluginCall.java": `package com.getcapacitor;
public class PluginCall {
  private final JSObject data;
  public JSObject result = new JSObject();
  public String error;
  public PluginCall(JSObject data) { this.data = data; }
  public String getString(String key, String fallback) { Object v = data.opt(key); return v instanceof String ? (String) v : fallback; }
  public Boolean getBoolean(String key, Boolean fallback) { Object v = data.opt(key); return v instanceof Boolean ? (Boolean) v : fallback; }
  public Integer getInt(String key, Integer fallback) { Object v = data.opt(key); return v instanceof Number ? ((Number) v).intValue() : fallback; }
  public JSArray getArray(String key) { Object v = data.opt(key); return v instanceof org.json.JSONArray ? new JSArray((org.json.JSONArray) v) : null; }
  public void resolve() {}
  public void resolve(JSObject value) { result = value; }
  public void reject(String message) { error = message; }
  public void reject(String message, Exception cause) { error = message; }
}`,
  "com/getcapacitor/Bridge.java": `package com.getcapacitor;
public class Bridge {
  public void execute(Runnable task) { task.run(); }
  public void executeOnMainThread(Runnable task) { task.run(); }
  public android.view.View getWebView() { return new android.view.View(); }
}`,
  "com/getcapacitor/Plugin.java": `package com.getcapacitor;
public class Plugin {
  private final android.app.Activity activity = new android.app.Activity();
  private final Bridge bridge = new Bridge();
  public void load() {}
  public Bridge getBridge() { return bridge; }
  public android.app.Activity getActivity() { return activity; }
  public android.content.Context getContext() { return activity; }
}`,
  "android/app/Activity.java": `package android.app;
public class Activity extends android.content.Context {
  public android.view.Window getWindow() { return new android.view.Window(); }
}`,
  "android/content/Context.java": `package android.content;
public class Context {
  public static final String WIFI_SERVICE = "wifi";
  public static final String CONSUMER_IR_SERVICE = "consumer_ir";
  public static final int MODE_PRIVATE = 0;
  private static final SharedPreferences PREFS = new SharedPreferences();
  public Context getApplicationContext() { return this; }
  public Object getSystemService(String name) {
    return WIFI_SERVICE.equals(name) ? new android.net.wifi.WifiManager() : new android.hardware.ConsumerIrManager();
  }
  public SharedPreferences getSharedPreferences(String name, int mode) { return PREFS; }
}`,
  "android/content/SharedPreferences.java": `package android.content;
public class SharedPreferences {
  private final java.util.Map<String, Integer> values = new java.util.concurrent.ConcurrentHashMap<>();
  public int getInt(String key, int fallback) { return values.getOrDefault(key, fallback); }
  public SharedPreferences edit() { return this; }
  public SharedPreferences putInt(String key, int value) { values.put(key, value); return this; }
  public void apply() {}
}`,
  "android/hardware/ConsumerIrManager.java": `package android.hardware;
public class ConsumerIrManager {
  public boolean hasIrEmitter() { return com.raffyrod.maxcontroller.SimNet.ir; }
  public void transmit(int frequency, int[] pattern) { com.raffyrod.maxcontroller.SimNet.irSent++; }
}`,
  "android/net/wifi/WifiManager.java": `package android.net.wifi;
public class WifiManager {
  public static class MulticastLock {
    public void setReferenceCounted(boolean value) {}
    public void acquire() {}
    public boolean isHeld() { return false; }
    public void release() {}
  }
  public static class WifiInfo {
    public int getIpAddress() { return com.raffyrod.maxcontroller.SimNet.localRaw(); }
  }
  public MulticastLock createMulticastLock(String tag) { return new MulticastLock(); }
  public WifiInfo getConnectionInfo() { return new WifiInfo(); }
}`,
  "android/util/Base64.java": `package android.util;
public class Base64 {
  public static final int DEFAULT = 0;
  public static final int NO_WRAP = 2;
  public static String encodeToString(byte[] data, int flags) { return java.util.Base64.getEncoder().encodeToString(data); }
  public static byte[] decode(String data, int flags) { return java.util.Base64.getDecoder().decode(data); }
}`,
  "android/view/HapticFeedbackConstants.java": `package android.view;
public class HapticFeedbackConstants { public static final int KEYBOARD_TAP = 3; }`,
  "android/view/View.java": `package android.view;
public class View {
  public boolean performHapticFeedback(int type) { com.raffyrod.maxcontroller.SimNet.haptics++; return true; }
  public void setBackgroundColor(int color) {}
}`,
  "android/view/Window.java": `package android.view;
public class Window {
  public void setBackgroundDrawable(Object drawable) {}
  public View getDecorView() { return new View(); }
}`,
  "android/graphics/Color.java": `package android.graphics;
public class Color { public static int parseColor(String hex) { return (int) Long.parseLong(hex.substring(1), 16); } }`,
  "android/graphics/drawable/ColorDrawable.java": `package android.graphics.drawable;
public class ColorDrawable { public ColorDrawable(int color) {} }`,
  "android/security/keystore/KeyProperties.java": `package android.security.keystore;
public class KeyProperties {
  public static final String KEY_ALGORITHM_RSA = "RSA", DIGEST_NONE = "NONE", DIGEST_SHA256 = "SHA-256", DIGEST_SHA512 = "SHA-512";
  public static final String SIGNATURE_PADDING_RSA_PKCS1 = "PKCS1", SIGNATURE_PADDING_RSA_PSS = "PSS";
  public static final String ENCRYPTION_PADDING_NONE = "NoPadding", ENCRYPTION_PADDING_RSA_PKCS1 = "PKCS1Padding";
  public static final int PURPOSE_SIGN = 4, PURPOSE_VERIFY = 8, PURPOSE_ENCRYPT = 1, PURPOSE_DECRYPT = 2;
}`,
  "android/security/keystore/KeyGenParameterSpec.java": `package android.security.keystore;
public class KeyGenParameterSpec implements java.security.spec.AlgorithmParameterSpec {
  public static class Builder {
    public Builder(String alias, int purposes) {}
    public Builder setKeySize(int v) { return this; }
    public Builder setDigests(String... v) { return this; }
    public Builder setSignaturePaddings(String... v) { return this; }
    public Builder setEncryptionPaddings(String... v) { return this; }
    public Builder setRandomizedEncryptionRequired(boolean v) { return this; }
    public Builder setCertificateSubject(Object v) { return this; }
    public Builder setCertificateSerialNumber(Object v) { return this; }
    public Builder setCertificateNotBefore(Object v) { return this; }
    public Builder setCertificateNotAfter(Object v) { return this; }
    public KeyGenParameterSpec build() { return new KeyGenParameterSpec(); }
  }
}`,
};
