# Keep AndroidBridge JS interface methods intact if minification is ever enabled
-keepclassmembers class com.dkl.charactercreator.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
