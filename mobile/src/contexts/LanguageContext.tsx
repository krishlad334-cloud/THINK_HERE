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
    homeTapPlus: 'Ask a question, career dilemma, or business challenge — matched within 24h.',
    askSpecialistCta: 'Ask a Specialist',
    matchingSpecialist: 'Matching Specialist',
    matchingDesc: 'Matching with a verified specialist • 24h guarantee',
    waitingExpert: 'Waiting for Expert',
    recentActivity: 'Recent Activity',
    viewAll: 'View All',
    noThoughtsYet: 'No thoughts yet',
    noThoughtsHint: 'Tap Ask a Specialist above or the + button to share your first question.',
    newChatTitle: 'Start a Consultation',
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
    messagesTitle: 'Messages',
    searchConversations: 'Search conversations...',
    callsShortLabel: 'Call History',
    syncConnected: 'Real-time sync connected',
    syncConnecting: 'Connecting real-time sync...',
    noChatsTitle: 'No active chats yet',
    noChatsClientDesc:
      'Tap + on Home to share your problem. Once a verified specialist accepts, your direct chat appears here.',
    noChatsStaffDesc: 'Accept a client OverThink from the Feed tab to open a consultation room.',
    goToHome: 'Back to Home',
    browseFeed: 'Browse Feed',
    myThoughtsTitle: 'My Thoughts',
    myConsultationsTitle: 'My Consultations',
    allTab: 'All',
    consultantTab: 'Specialist',
    aiTab: 'AI Solutions',
    searchThoughts: 'Search title, keyword, or category...',
    noFilteredThoughtsDesc: 'Tap + on Home or Start Consultation to share a new thought, or clear your filters.',
    startConsultationCta: 'Start a Consultation',
    acceptedBy: 'Accepted by',
    waitingDesc: 'Matching with a verified specialist...',
    detailsBtn: 'Details',
    openChatBtn: 'Open Chat',
    exploreTitle: 'Explore',
    findSpecialists: 'Verified Specialists',
    jobCareerHub: '21-Industry Career Hub',
    exploreBannerText: 'Connect with verified experts or explore 21-industry career & resume roadmaps.',
    savedSolutionsSubtitle: 'Bookmarked roadmaps & specialist strategies',
    noSavedTitle: 'No saved solutions yet',
    noSavedDesc: 'Bookmark discussions or roadmaps from Details to keep them handy anytime.',
    browseThoughtsAction: 'Browse My Thoughts',
    callsTitle: 'Call History',
    callsSubtitle: 'Audio & video consultation call logs',
    noCallsTitle: 'No call history yet',
    noCallsDesc: 'Audio and video consultations started inside your chats appear here.',
    openMessagesAction: 'Open Messages',
    notificationsTitle: 'Notifications',
    allCaughtUp: 'All caught up',
    markAllRead: 'Mark all read',
    noNotifTitle: 'No notifications yet',
    noNotifDesc: 'Updates about specialist matches, solutions, and replies appear here.',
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
    homeTapPlus: 'कोई सवाल, करियर दुविधा या बिज़नेस चुनौती पूछें — 24 घंटे में विशेषज्ञ मिलान।',
    askSpecialistCta: 'विशेषज्ञ से पूछें',
    matchingSpecialist: 'विशेषज्ञ मिलान जारी',
    matchingDesc: 'सत्यापित विशेषज्ञ से मिलान • 24 घंटे की गारंटी',
    waitingExpert: 'विशेषज्ञ की प्रतीक्षा',
    recentActivity: 'हाल की गतिविधि',
    viewAll: 'सभी देखें',
    noThoughtsYet: 'अभी कोई विचार नहीं है',
    noThoughtsHint: 'अपना पहला सवाल भेजने के लिए ऊपर विशेषज्ञ से पूछें या नीचे + बटन दबाएं।',
    newChatTitle: 'परामर्श शुरू करें',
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
    messagesTitle: 'संदेश',
    searchConversations: 'बातचीत या नाम खोजें...',
    callsShortLabel: 'कॉल इतिहास',
    syncConnected: 'रीयल-टाइम सिंक चालू है',
    syncConnecting: 'रीयल-टाइम सिंक जुड़ रहा है...',
    noChatsTitle: 'अभी कोई सक्रिय चैट नहीं',
    noChatsClientDesc:
      'होम पर + दबाकर अपनी समस्या लिखें। जैसे ही कोई विशेषज्ञ इसे स्वीकार करेगा, आपकी सीधी चैट यहाँ दिखेगी।',
    noChatsStaffDesc: 'परामर्श चैट शुरू करने के लिए फ़ीड से कोई अनुरोध स्वीकार करें।',
    goToHome: 'होम पर जाएं',
    browseFeed: 'फ़ीड देखें',
    myThoughtsTitle: 'मेरे विचार',
    myConsultationsTitle: 'मेरे परामर्श',
    allTab: 'सभी',
    consultantTab: 'विशेषज्ञ',
    aiTab: 'AI समाधान',
    searchThoughts: 'शीर्षक, कीवर्ड या श्रेणी खोजें...',
    noFilteredThoughtsDesc: 'नया विचार साझा करने के लिए + दबाएं या अपने फ़िल्टर हटाएं।',
    startConsultationCta: 'परामर्श शुरू करें',
    acceptedBy: 'स्वीकृत:',
    waitingDesc: 'सत्यापित विशेषज्ञ से मिलान जारी है...',
    detailsBtn: 'विवरण',
    openChatBtn: 'चैट खोलें',
    exploreTitle: 'एक्सप्लोर',
    findSpecialists: 'सत्यापित विशेषज्ञ',
    jobCareerHub: '21-इंडस्ट्री करियर हब',
    exploreBannerText: 'सत्यापित विशेषज्ञों से जुड़ें या 21 उद्योगों के करियर रोडमैप देखें।',
    savedSolutionsSubtitle: 'सहेजे गए रोडमैप और विशेषज्ञ रणनीतियाँ',
    noSavedTitle: 'अभी कोई सहेजा गया समाधान नहीं',
    noSavedDesc: 'अपनी ज़रूरी चर्चाओं को यहाँ सेव करने के लिए विवरण पेज से बुकमार्क करें।',
    browseThoughtsAction: 'मेरे विचार देखें',
    callsTitle: 'कॉल इतिहास',
    callsSubtitle: 'ऑडियो और वीडियो परामर्श कॉल लॉग्स',
    noCallsTitle: 'अभी कोई कॉल इतिहास नहीं',
    noCallsDesc: 'चैट रूम के अंदर की गई ऑडियो और वीडियो कॉल यहाँ दिखेंगी।',
    openMessagesAction: 'संदेश खोलें',
    notificationsTitle: 'नोटिफ़िकेशन',
    allCaughtUp: 'सब पढ़ लिया गया',
    markAllRead: 'सभी पढ़ा मानें',
    noNotifTitle: 'अभी कोई नोटिफ़िकेशन नहीं',
    noNotifDesc: 'विशेषज्ञों के उत्तर, समाधान और नए संदेशों के अपडेट यहाँ दिखेंगे।',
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
