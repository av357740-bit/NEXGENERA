# NextGenEra AI Cyber — 1-Click GitHub Signed Android APK Guide (100% Free)

यह पूरा प्रोजेक्ट **Android APK** बनाने के लिए तैयार है। इसे GitHub पर डालते ही **GitHub Actions (100% Free)** अपने-आप **Signed Release `.apk`** बना देगा जिसे आप सीधे किसी भी Android फ़ोन में इंस्टॉल कर सकते हैं।

---

## Step 1: GitHub पर अपलोड करें और 1 क्लिक में APK डाउनलोड करें
1. इस पूरे प्रोजेक्ट को अपनी GitHub Repository (`main` branch) पर push / upload करें।
2. GitHub Repository में ऊपर **Actions** टैब खोलें।
3. बाईं ओर **"Build Signed Android APK (NextGenEra AI Cyber)"** चुनें और **"Run workflow"** बटन दबाएँ (या `main` पर push करते ही यह अपने-आप चल जाएगा)।
4. लगभग 2–3 मिनट में बिल्ड पूरा होगा। नीचे **Artifacts** सेक्शन में जाकर **`NextGenEra-AI-Cyber-v3.2.0-Signed-APK`** डाउनलोड करें और ZIP से **`NextGenEra-AI-Cyber-v3.2.0-release.apk`** निकालकर Android फ़ोन में इंस्टॉल करें।

---

## Step 2 (Optional — Recommended): Permanent Signing Keystore Secrets जोड़ें
अगर आप चाहते हैं कि भविष्य में v3.3.0 / v3.4.0 अपडेट करने पर पुराने ऐप को अनइंस्टॉल किए बिना सीधे **Update** हो जाए और Google Play Protect आपकी ऐप पहचान को याद रखे, तो एक बार अपना स्थायी Keystore बना लें:

1. अपने कंप्यूटर / Termux पर एक बार चलाएँ:
   ```bash
   keytool -genkeypair -v -keystore nexgenera-release.jks -storetype PKCS12 -keyalg RSA -keysize 2048 -validity 10000 -alias nexgenera
   base64 -w 0 nexgenera-release.jks > keystore.b64
   ```
2. GitHub Repo → **Settings → Secrets and variables → Actions → New repository secret** में ये 4 Secrets जोड़ दें:
   - `KEYSTORE_BASE64`: `keystore.b64` का पूरा टेक्स्ट
   - `KEYSTORE_PASSWORD`: आपका keystore पासवर्ड
   - `KEY_ALIAS`: `nexgenera`
   - `KEY_PASSWORD`: आपका key पासवर्ड
3. *(Optional)* अगर आप अपनी कस्टम लाइव URL बदलना चाहते हैं तो **Settings → Secrets and variables → Actions → Variables** में `PORTAL_URL` सेट कर सकते हैं (डिफ़ॉल्ट: आपका लाइव डिप्लॉयड पोर्टल URL सेट है)।

---

## Step 3: Google Play Protect "Unsafe / Unknown Developer" पॉपअप स्थायी रूप से कैसे हटाएँ (100% Free)
हमने पहले ही ऐप को **Play-Protect-Friendly** बनाया है:
- केवल 2 न्यूनतम अनुमतियाँ (`INTERNET` और `ACCESS_NETWORK_STATE`) — कोई स्टोरेज, कैमरा, लोकेशन या कॉन्टैक्ट्स नहीं।
- `targetSdkVersion 35`, HTTPS-only (`usesCleartextTraffic="false"`), और **v2 + v3 Release Signing**।

पहली बार sideload करते समय अगर नया APK होने के कारण Android पर "Install anyway" या Google Play Protect का संदेश आए, तो आप Google के **आधिकारिक मुफ़्त Play Protect Developer Appeal फ़ॉर्म** पर एक बार अपना signed APK रजिस्टर कर सकते हैं:
- आधिकारिक लिंक: `https://support.google.com/googleplay/android-developer/contact/triage`
- वहाँ अपनी स्थायी signing key से बना APK सबमिट करें — Google के सुरक्षित वेरिफिकेशन के बाद सभी यूज़र्स के फ़ोन पर चेतावनी आना बंद हो जाती है।

---

## ऐप की ख़ासियतें (Android APK)
- **Live Portal URL + Automatic Offline Fallback**: ऑनलाइन रहने पर ताज़ा Jobs, Current Affairs, PYQ Mock Tests और Free AI Hub तुरंत लोड होते हैं; इंटरनेट न होने पर अपने-आप बंडल किए गए ऑफ़लाइन संस्करण (`assets/www/index.html`) पर चलता है।
- **Native Pull-to-Refresh + Back Button Support**: Android बैक बटन से सही हिस्ट्री नेविगेशन और बाहरी `.gov.in` / PDF लिंक्स सिस्टम ब्राउज़र में सुरक्षित खुलते हैं।
