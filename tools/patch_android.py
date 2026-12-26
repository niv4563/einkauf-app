#!/usr/bin/env python3
"""Passt das von Capacitor erzeugte Android-Projekt an (wird im GitHub-Build nach «cap add/sync android» ausgeführt):
Version aus dem Build, Signatur nur aus GitHub Secrets, kein Cloud-Backup der App-Daten, eigenes Icon,
Cordova-Freigabe <access origin="*"> entfernen."""
import pathlib, re, shutil
root = pathlib.Path(__file__).resolve().parent.parent
app = root / 'android' / 'app'
g = (app / 'build.gradle').read_text(encoding='utf-8')
if 'appVersionCode' not in g:
    g = re.sub(r'versionCode \d+', "versionCode((project.findProperty('appVersionCode') ?: '1') as Integer)", g)
    g = re.sub(r'versionName "[^"]*"', "versionName((project.findProperty('appVersionName') ?: '1.0.0') as String)", g)
    signing = """
    // Signatur-Schlüssel nur aus Umgebungsvariablen (GitHub Secrets) – nie im Projekt gespeichert
    signingConfigs {
        release {
            def ks = System.getenv('ANDROID_KEYSTORE_FILE')
            if (ks) {
                storeFile file(ks)
                storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
                keyAlias System.getenv('ANDROID_KEY_ALIAS')
                keyPassword System.getenv('ANDROID_KEY_PASSWORD')
            }
        }
    }
    buildTypes {"""
    g = g.replace('\n    buildTypes {', signing, 1)
    g = g.replace('        release {\n            minifyEnabled false', "        release {\n            if (System.getenv('ANDROID_KEYSTORE_FILE')) { signingConfig signingConfigs.release }\n            debuggable false\n            minifyEnabled false", 1)
    g = g.replace('android {', 'android {\n    dependenciesInfo { includeInApk = false; includeInBundle = true }', 1)
    assert 'appVersionCode' in g and 'signingConfigs.release' in g, 'build.gradle konnte nicht angepasst werden'
    (app / 'build.gradle').write_text(g, encoding='utf-8')
m = app / 'src' / 'main' / 'AndroidManifest.xml'
x = m.read_text(encoding='utf-8')
x = x.replace('android:allowBackup="true"', 'android:allowBackup="false"')
if 'usesCleartextTraffic' not in x:
    x = x.replace('<application', '<application\n        android:usesCleartextTraffic="false"', 1)
for r in ('REQUEST_INSTALL_PACKAGES', 'UPDATE_PACKAGES_WITHOUT_USER_ACTION'):      # Updates direkt in der App (native/AppUpdatePlugin.java)
    if r not in x: x = x.replace('</manifest>', f'    <uses-permission android:name="android.permission.{r}" />\n</manifest>')
assert 'android:allowBackup="false"' in x and 'REQUEST_INSTALL_PACKAGES' in x
m.write_text(x, encoding='utf-8')
res = app / 'src' / 'main' / 'res'
shutil.rmtree(res / 'mipmap-anydpi-v26', ignore_errors=True)
for d in (root / 'build' / 'android-res').iterdir():
    for f in d.iterdir():
        (res / d.name).mkdir(exist_ok=True); shutil.copy(f, res / d.name / f.name)
    for extra in ['ic_launcher_foreground.png', 'ic_launcher_background.png']:
        (res / d.name / extra).unlink(missing_ok=True)
cfg = res / 'xml' / 'config.xml'
if cfg.exists():
    cfg.write_text(cfg.read_text(encoding='utf-8').replace('<access origin="*" />', ''), encoding='utf-8')
var = root / 'android' / 'variables.gradle'
v = var.read_text(encoding='utf-8')
v = re.sub(r'minSdkVersion = \d+', 'minSdkVersion = 29', v)
var.write_text(v, encoding='utf-8')
assert 'minSdkVersion = 29' in v
# Symbol für One UI/Android: gelber Grund, eigener Vordergrund (auch für einfarbige Symbole); Startbild gelb statt Capacitor-Logo
any_ = res / 'mipmap-anydpi-v26'; any_.mkdir(exist_ok=True)
xml = '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_vorne"/>\n    <monochrome android:drawable="@mipmap/ic_launcher_vorne"/>\n</adaptive-icon>\n'
for f in ('ic_launcher', 'ic_launcher_round'): (any_ / f'{f}.xml').write_text(xml, encoding='utf-8')
(res / 'values' / 'ic_launcher_background.xml').write_text('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#FFD21F</color>\n</resources>\n', encoding='utf-8')
st = res / 'values' / 'styles.xml'; t = st.read_text(encoding='utf-8')
if 'windowSplashScreenBackground' not in t:
    assert t.count('<item name="android:background">@drawable/splash</item>') == 1
    t = t.replace('<item name="android:background">@drawable/splash</item>', '<item name="windowSplashScreenBackground">@color/ic_launcher_background</item>\n        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_vorne</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>')
    st.write_text(t, encoding='utf-8')
j = app / 'src' / 'main' / 'java' / 'ch' / 'nivaram' / 'einkauf'; assert (j / 'MainActivity.java').exists()
shutil.copy(root / 'native' / 'AppUpdatePlugin.java', j)
(j / 'MainActivity.java').write_text('package ch.nivaram.einkauf;\n\nimport android.os.Bundle;\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        registerPlugin(AppUpdatePlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n}\n', encoding='utf-8')
print('Android-Projekt angepasst')
