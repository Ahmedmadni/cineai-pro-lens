# CineAI Camera Pro — release rules.
# The app is a Capacitor WebView shell: keep bridge entry points reachable
# from JavaScript, everything else may be shrunk.

-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keep class com.cineai.camerapro.** { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes *Annotation*, JavascriptInterface, Signature, InnerClasses, EnclosingMethod

# Cordova plugin compatibility layer (loaded reflectively).
-keep class org.apache.cordova.** { *; }
-dontwarn org.apache.cordova.**
-dontwarn com.google.android.gms.**
