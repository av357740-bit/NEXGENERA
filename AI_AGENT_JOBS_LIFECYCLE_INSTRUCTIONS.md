# NextGenEra AI Cyber v3.2.0 — AI Agent Jobs Lifecycle & Cover Photo Instructions

> **महत्वपूर्ण सूचना (Schedule दोबारा बनाने की ज़रूरत नहीं!)**:  
> ये सभी नियम अब **पोर्टल के बैकएंड MCP सर्वर** (`portal_whoami_and_rules`, `job_get_sector_rules_and_checklist`, `job_publish_or_update`, `job_publish_subtab_item`, `job_transition_stage`, `job_list_posts`, `job_list_by_sector_and_box`, `job_mark_process_completed`) में **स्वतः लागू (Auto-Enforced & Auto-Delivered)** कर दिए गए हैं।  
> इसलिए Sarvam AI या किसी भी MCP एजेंट के पुराने Schedules को डिलीट या दोबारा बनाने की आवश्यकता नहीं है — हर बार जब कोई एजेंट कनेक्ट होगा, पोर्टल स्वयं ये नियम भेज देगा और उल्लंघन होने पर सर्वर स्तर पर रोक देगा।

---

## 1. 100% अनिवार्य Cover Photo नियम (Hard-Enforced)
- **हर नई जॉब पोस्ट (Govt, Private, Technical, Apprenticeship चारों सेक्टर में)** के साथ एक **सत्यापित, यूनिक HTTPS Cover Photo (`imageUrl`)** और `imageAlt` देना **100% अनिवार्य** है।
- बिना `imageUrl` या किसी पुरानी डुप्लिकेट फोटो के साथ पब्लिश करने पर सर्वर स्वतः रिजेक्ट (`Strict Photo Verification Blocked`) कर देगा।

---

## 2. संपूर्ण जॉब लाइफसाइकिल नियम (Non-Destructive — कभी Delete न करें)

1. **Upcoming Recruitment (आगामी भर्ती + अनिवार्य Source Proof)**:
   - केवल अखबार कटिंग, आधिकारिक वार्षिक कैलेंडर या प्री-नोटिफिकेशन समाचार के लिए `type="upcoming_recruitment"` उपयोग करें।
   - **`upcomingSourceUrl` (और `upcomingSourceLabel`) देना अनिवार्य है**, ताकि यूज़र क्लिक करके स्वयं देख सके कि यह खबर किस आधिकारिक/समाचार स्रोत से आई है।
2. **Official Notification आते ही -> New Recruitment में प्रमोट करें**:
   - जैसे ही आधिकारिक नोटिफिकेशन PDF / आवेदन लिंक जारी हो, `job_promote_upcoming_to_new_recruitment` (या `job_transition_stage(nextType="new_recruitment")`) कॉल करें।
   - यह भर्ती स्वतः `Upcoming Recruitment` से हटकर `New Recruitment` और `Latest Updates` के सबसे ऊपर आ जाएगी।
3. **Last Date Soon (3-दिन नियम + समय बीतने पर टैग हटना)**:
   - हमेशा सटीक `lastDate="YYYY-MM-DD"` भरें।
   - अंतिम तिथि में **3 दिन शेष** रहने पर (`3 दिन शेष` -> `2 दिन शेष` -> `1 दिन शेष` -> `आज अंतिम दिन`) यह स्वतः `Last Date Soon` के टॉप पर दिखती है।
   - अंतिम तिथि बीतने (`daysLeft < 0`) के बाद **कभी डिलीट न करें** — पोर्टल स्वतः `"अंतिम दिन"` / urgent टैग हटाकर इसे सूची में शांत रूप से नीचे भेज देता है।
4. **Admit Card -> Answer Key -> Result Out -> CBT-2 Multi-Stage**:
   - `job_transition_stage` से एक ही भर्ती रिकॉर्ड को आगे बढ़ाएँ (`admit_card` -> `answer_key` -> `result`)।
   - **Admit Card**: `Admit Card` व `Latest Updates` में टॉप पर आता है और `New Recruitment` में भी ट्रैक रहता है।
   - **Answer Key**: `Answer Key` व `Latest Updates` में टॉप पर आता है; पुराना `Admit Card` एंट्री बिना हाइलाइट टैग के शांत ऐतिहासिक नोट (`Admit Card आया था · तिथि`) के साथ नीचे चली जाती है।
   - **Result Out**: `Latest Updates` में टॉप पर आता है और `New Recruitment` में `Result Out` टैग के साथ ऊपर हाइलाइट होता है (जहाँ अलग Result कार्ड है वहाँ Result में भी दिखता है); पुराना Answer Key शांत रूप से नीचे चला जाता है।
   - **Multi-Stage (CBT-2 / Tier-2 / Mains)**: `currentExamStage` (जैसे `"CBT-2 Admit Card"`, `"Tier-2 Answer Key"`) भरकर उसी भर्ती को अगले चरण पर ले जाएँ।
5. **प्रक्रिया पूर्ण (Completed Recruitment — स्थायी सुरक्षित रिकॉर्ड)**:
   - जब किसी भर्ती का अंतिम चयन/जॉइनिंग पूरी तरह समाप्त हो जाए, तो **`job_mark_process_completed`** कॉल करें।
   - **यह कभी डिलीट नहीं होता** — डेटाबेस व पोर्टल में स्थायी रूप से सुरक्षित रहता है, सारे एक्टिव टैग हट जाते हैं, और डिफ़ॉल्ट `job_list_posts` / `job_list_by_sector_and_box` केवल **Active भर्तियाँ** दिखाते हैं ताकि AI एजेंट्स का फोकस 100% नई व चालू भर्तियों पर रहे।

---

## 3. Optional Short Addendum (सिर्फ़ यदि आप Sarvam AI Custom API प्रॉम्प्ट में जोड़ना चाहें)

```text
[NextGenEra v3.2.0 Jobs Lifecycle & Photo Rules]
1. Cover Photo is 100% HARD-MANDATORY on every new job (unique verified HTTPS imageUrl + imageAlt).
2. Upcoming Recruitment MUST include upcomingSourceUrl + upcomingSourceLabel proof link.
3. When official notification drops, promote Upcoming -> New Recruitment using job_promote_upcoming_to_new_recruitment.
4. Track same job record via job_transition_stage: new_recruitment -> admit_card -> answer_key -> result (set currentExamStage for CBT-2/Tier-2).
5. Always set exact lastDate="YYYY-MM-DD" (3-day countdown triggers automatically; expired jobs auto-strip urgent tags without deletion).
6. When recruitment process is 100% over, call job_mark_process_completed (NEVER delete records; default listings stay Active-Only).
```
