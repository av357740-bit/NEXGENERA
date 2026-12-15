import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { BRAND_NAME } from '../../shared/version';
import { isHindiLike, useApp } from '../context/AppContext';

export const LegalModal: React.FC = () => {
  const { legalModal, setLegalModal, lang } = useApp();

  if (!legalModal) return null;

  const isPrivacy = legalModal === 'privacy';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isPrivacy ? 'Privacy Policy' : 'Terms of Use'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={() => setLegalModal(null)}
    >
      <div
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {isPrivacy
                  ? isHindiLike(lang)
                    ? 'गोपनीयता नीति (Privacy Policy)'
                    : 'Privacy Policy'
                  : isHindiLike(lang)
                    ? 'उपयोग की शर्तें (Terms of Use)'
                    : 'Terms of Use'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{BRAND_NAME}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLegalModal(null)}
            aria-label={isHindiLike(lang) ? 'बंद करें' : 'Close'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {isPrivacy ? (
            isHindiLike(lang) ? (
              <>
                <p>
                  <strong>1. 100% निःशुल्क व बिना लॉगिन पब्लिक उपयोग:</strong> {BRAND_NAME} एक स्वतंत्र डिजिटल सूचना पोर्टल है। पब्लिक विज़िटर्स को नौकरियाँ, एडमिट कार्ड, रिज़ल्ट, समसामयिकी या वीडियो देखने के लिए कोई खाता बनाने या व्यक्तिगत जानकारी देने की आवश्यकता नहीं होती।
                </p>
                <p>
                  <strong>2. लोकल ऑफ़लाइन स्टोरेज:</strong> आपके द्वारा सेव किए गए बुकमार्क्स, भाषा (हिंदी/English) और थीम (Light/Dark) केवल आपके डिवाइस के ब्राउज़र में सुरक्षित रहते हैं ताकि ऐप ऑफ़लाइन भी तेज़ी से चल सके।
                </p>
                <p>
                  <strong>3. तृतीय-पक्ष लिंक:</strong> आवेदन और नोटिफ़िकेशन लिंक सीधे आधिकारिक सरकारी या संस्थागत पोर्टल पर ले जाते हैं। बाहरी वेबसाइटों की गोपनीयता नीतियाँ संबंधित संस्थानों द्वारा नियंत्रित होती हैं।
                </p>
                <p>
                  <strong>4. शून्य डेटा बिक्री:</strong> हम किसी भी उपयोगकर्ता का व्यक्तिगत डेटा एकत्र, ट्रैक या विक्रय नहीं करते हैं।
                </p>
              </>
            ) : (
              <>
                <p>
                  <strong>1. Free Public Access Without Login:</strong> {BRAND_NAME} is a free public information and digital service hub. Visitors do not need to create an account or submit personal data to browse jobs, admit cards, results, current affairs, or explainer videos.
                </p>
                <p>
                  <strong>2. Local Offline Storage:</strong> Your saved bookmarks, language choice (Hindi/English), and theme preference (Light/Dark/System) are stored strictly on your own device so the app works reliably offline.
                </p>
                <p>
                  <strong>3. Official External Links:</strong> Application and notification links redirect to official government or institutional websites. Their respective privacy policies govern activity on those external portals.
                </p>
                <p>
                  <strong>4. Zero Data Selling:</strong> We do not collect, sell, or share personal visitor information with third-party advertisers.
                </p>
              </>
            )
          ) : isHindiLike(lang) ? (
            <>
              <p>
                <strong>1. स्वतंत्र सूचना पोर्टल:</strong> {BRAND_NAME} किसी भी सरकारी विभाग या भर्ती बोर्ड से संबद्ध नहीं है। यहाँ प्रकाशित सभी जानकारियाँ जनहित और परीक्षार्थियों की सुविधा हेतु आधिकारिक सूचनाओं के आधार पर संकलित की जाती हैं।
              </p>
              <p>
                <strong>2. आधिकारिक सत्यापन अनिवार्य:</strong> किसी भी परीक्षा के लिए आवेदन करने, शुल्क जमा करने या यात्रा की योजना बनाने से पहले संबंधित आधिकारिक नोटिफ़िकेशन PDF और सरकारी वेबसाइट पर तिथियों व योग्यता की पुष्टि अवश्य करें।
              </p>
              <p>
                <strong>3. सामग्री उपयोग:</strong> इस पोर्टल पर उपलब्ध संक्षिप्त सारांश, अभ्यास MCQs और लिखित नोट्स केवल शैक्षणिक व व्यक्तिगत तैयारी के लिए हैं।
              </p>
            </>
          ) : (
            <>
              <p>
                <strong>1. Independent Information Hub:</strong> {BRAND_NAME} is an independent digital service center and is not affiliated with any government agency or recruitment board.
              </p>
              <p>
                <strong>2. Verify Official Notices:</strong> While every post links directly to verified official portals, candidates must always verify final dates, fees, and eligibility from the official notification PDF before applying.
              </p>
              <p>
                <strong>3. Fair Educational Use:</strong> Bilingual summaries, practice MCQs, and written explainer notes are provided free of cost for personal exam preparation.
              </p>
            </>
          )}
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setLegalModal(null)}
            className="h-10 rounded-lg bg-[#0F172A] px-5 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {isHindiLike(lang) ? 'समझ गया / बंद करें' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
