# Keep JavascriptInterface bridge methods used by WebView
-keepclassmembers class com.dkl.charactercreator.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
