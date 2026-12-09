import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type AppLanguage = 'en' | 'hi';

const LANGUAGE_STORE_KEY = 'overthink_app_language_v1';

const TRANSLATIONS = {
  en: {
    tabHome: 'Home',
    tabFeed: 'Feed',
    tabThoughts: 'Thoughts',
    tabConsults: 'Consults',
    tabMessages: 'Messages',
    tabExplore: 'Explore',
    tabAnalytics: 'Analytics',
    tabProfile: 'Profile',
    homeGreetingPrefix: "What's on your mind today,",
    homeTapPlus: 'Tap the + button below to share a thought, attach files, and start a consultation.',
    recentActivity: 'Recent Activity',
    viewAll: 'View All',
    noThoughtsYet: 'No thoughts yet',
    noThoughtsHint: 'Tap the + button in the bottom-right corner to share your first thought or question.',
    newChatTitle: 'New Thought & Chat',
    newChatSub: 'Describe your problem & details below',
    shareProblemTitle: 'Share your problem',
    shareProblemDesc:
      'Write your question or problem details below and tap Send. You can also attach an image or file.',
    composerPlaceholder: 'Describe your problem & details...',
    profileTitle: 'Profile & Settings',
    darkMode: 'Dark Mode',
    languageLabel: 'Language',
    callHistory: 'Call History & Logs',
    notifications: 'Notifications',
    savedSolutions: 'Saved Solutions',
    signOut: 'Sign Out of OverThink',
  },
  hi: {
    tabHome: 'होम',
    tabFeed: 'फ़ीड',
    tabThoughts: 'विचार',
    tabConsults: 'परामर्श',
    tabMessages: 'संदेश',
    tabExplore: 'खोजें',
    tabAnalytics: 'एनालिटिक्स',
    tabProfile: 'प्रोफ़ाइल',
    homeGreetingPrefix: 'आज आपके मन में क्या है,',
    homeTapPlus: 'अपना विचार या सवाल साझा करने और चैट शुरू करने के लिए नीचे + बटन दबाएं।',
    recentActivity: 'हाल की गतिविधि',
    viewAll: 'सभी देखें',
    noThoughtsYet: 'अभी कोई विचार नहीं है',
    noThoughtsHint: 'अपना पहला विचार या सवाल भेजने के लिए नीचे दाईं तरफ + बटन दबाएं।',
    newChatTitle: 'नया विचार और चैट',
    newChatSub: 'अपनी समस्या और विवरण नीचे लिखें',
    shareProblemTitle: 'अपनी समस्या साझा करें',
    shareProblemDesc:
      'अपना सवाल या समस्या नीचे लिखें और Send दबाएं। आप चाहें तो फ़ोटो या फ़ाइल भी जोड़ सकते हैं।',
    composerPlaceholder: 'अपनी समस्या और विवरण यहाँ लिखें...',
    profileTitle: 'प्रोफ़ाइल और सेटिंग्स',
    darkMode: 'डार्क मोड',
    languageLabel: 'भाषा (Language)',
    callHistory: 'कॉल हिस्ट्री और लॉग्स',
    notifications: 'नोटिफ़िकेशन',
    savedSolutions: 'सेव किए गए समाधान',
    signOut: 'OverThink से साइन आउट करें',
  },
} as const;

export type TranslationKeys = keyof typeof TRANSLATIONS.en;

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKeys) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (key) => TRANSLATIONS.en[key],
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>('en');

  useEffect(() => {
    AsyncStorage.getItem(LANGUAGE_STORE_KEY)
      .then((stored) => {
        if (stored === 'hi' || stored === 'en') {
          setLanguageState(stored);
        }
      })
      .catch(() => {});
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    AsyncStorage.setItem(LANGUAGE_STORE_KEY, lang).catch(() => {});
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next: AppLanguage = prev === 'en' ? 'hi' : 'en';
      AsyncStorage.setItem(LANGUAGE_STORE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const t = useCallback((key: TranslationKeys) => TRANSLATIONS[language][key], [language]);

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage, t }),
    [language, setLanguage, toggleLanguage, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
