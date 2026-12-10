// The app follows the phone's language: Arabic UI runs right-to-left, like
// WhatsApp in Arabic; anything else runs in English, left-to-right.
const STRINGS = {
  ar: {
    dir: "rtl",
    message: "رسالة",
    online: "متصل الآن",
    offline: "غير متصل",
    lastSeen: "آخر ظهور",
    justNow: "الآن",
    minAgo: "قبل {n} دقيقة",
    hourAgo: "قبل {n} ساعة",
    dayAgo: "قبل {n} يوم",
    today: "اليوم",
    yesterday: "أمس",
    deleted: "تم حذف هذه الرسالة",
    viewOnce: "صورة تُفتح مرة واحدة",
    photoViews: "صورة · {n} مرات",
    tapToOpen: "اضغط للفتح · متبقي {n}",
    openedAlready: "اتفتحت خلاص",
    openedOf: "اتفتحت {a} من {b}",
    reply: "رد",
    copy: "نسخ",
    deleteMe: "حذف لدي",
    deleteEveryone: "حذف لدي الجميع",
    cancel: "إلغاء",
    saveSticker: "حفظ في ملصقاتي",
    sendPhoto: "إرسال صورة",
    howMany: "تتفتح كام مرة؟",
    unlimited: "بلا حد",
    once: "مرة واحدة",
    views5: "٥ مرات",
    views6: "٦ مرات",
    send: "إرسال",
    profilePhoto: "صورة البروفايل",
    profileHint: "اضغط الدايرة تغيّر صورتك، وهتظهر لـ{other} في الهيدر.",
    done: "تم",
    stickers: "ملصقات",
    gifs: "GIF",
    newSticker: "جديد",
    searchGifs: "ابحث عن GIF",
    noStickers: "مفيش ملصقات لسه. اضغط جديد وتحوّل أي صورة لملصق، أو اضغط مطوّل على أي ملصق في الشات واحفظه.",
    gifNeedsKey: "بحث الـGIF محتاج مفتاح Giphy.",
    noGifs: "مفيش نتايج للبحث ده.",
    clearChat: "مسح المحادثة",
    profile: "صورة البروفايل",
    logout: "تسجيل الخروج",
    meet: "نتقابل",
    meetsIn: "بعد",
    itsTime: "الوقت جه",
    minutes: "دقيقة",
    set: "تم",
    copied: "اتنسخ",
    deletedForYou: "اتحذف ليك",
    deletedForAll: "اتحذف للجميع",
    clearedForYou: "اتمسحت ليك",
    photoUpdated: "اتحدثت الصورة",
    cantSend: "مش قادر أبعت",
    cantSendPhoto: "مش قادر أبعت الصورة",
    cantOpen: "مش قادر أفتح الصورة",
    cantAgain: "الصورة دي مش هتتفتح تاني",
    cantReact: "مش قادر أعمل رياكشن",
    cantDelete: "مش قادر أحذف",
    cantSticker: "مش قادر أحفظ الملصق",
    stickerSaved: "اتحفظ في ملصقاتك",
    cantAvatar: "مش قادر أحدّث الصورة",
    cantReadImage: "مش قادر أقرا الصورة دي",
    cantStickerMake: "مش قادر أعمل الملصق ده",
    stickerAdded: "الملصق اتضاف لمجموعتك",
    removeSticker: "أشيل الملصق ده من مجموعتك؟",
    remove: "شيل",
    clearConfirm: "نمسح الشات؟ ده هيخفيه من عندك بس، الطرف التاني هيفضل شايفه.",
    lastView: "آخر فتحة",
    viewsLeft: "متبقي {n} فتحة",
    newMessage: "رسالة جديدة",
  },
  en: {
    dir: "ltr",
    message: "Message",
    online: "online",
    offline: "offline",
    lastSeen: "last seen",
    justNow: "just now",
    minAgo: "{n}m ago",
    hourAgo: "{n}h ago",
    dayAgo: "{n}d ago",
    today: "TODAY",
    yesterday: "YESTERDAY",
    deleted: "This message was deleted",
    viewOnce: "View once photo",
    photoViews: "Photo · {n} views",
    tapToOpen: "Tap to open · {n} left",
    openedAlready: "Opened already",
    openedOf: "Opened {a} of {b}",
    reply: "Reply",
    copy: "Copy",
    deleteMe: "Delete for me",
    deleteEveryone: "Delete for everyone",
    cancel: "Cancel",
    saveSticker: "Save to my stickers",
    sendPhoto: "Send photo",
    howMany: "How many times can it be opened?",
    unlimited: "Unlimited",
    once: "View once",
    views5: "5 views",
    views6: "6 views",
    send: "Send",
    profilePhoto: "Profile photo",
    profileHint: "Tap the circle to change your photo. {other} sees it in the chat header.",
    done: "Done",
    stickers: "Stickers",
    gifs: "GIFs",
    newSticker: "New",
    searchGifs: "Search GIFs",
    noStickers: "No stickers yet. Tap New to turn a photo into a sticker, or hold any sticker in the chat and save it.",
    gifNeedsKey: "GIF search needs a Giphy key.",
    noGifs: "No GIFs for that search.",
    clearChat: "Clear chat",
    profile: "Profile photo",
    logout: "Log out",
    meet: "Let's meet",
    meetsIn: "Meets in",
    itsTime: "It's time",
    minutes: "min",
    set: "Set",
    copied: "Copied",
    deletedForYou: "Deleted for you",
    deletedForAll: "Deleted for everyone",
    clearedForYou: "Chat cleared for you",
    photoUpdated: "Photo updated",
    cantSend: "Couldn't send",
    cantSendPhoto: "Couldn't send photo",
    cantOpen: "Couldn't open photo",
    cantAgain: "This photo can't be opened again",
    cantReact: "Couldn't react",
    cantDelete: "Couldn't delete",
    cantSticker: "Couldn't save sticker",
    stickerSaved: "Saved to my stickers",
    cantAvatar: "Couldn't update photo",
    cantReadImage: "Couldn't read that image",
    cantStickerMake: "Couldn't make that sticker",
    stickerAdded: "Sticker added to your set",
    removeSticker: "Remove this sticker from your set?",
    remove: "Remove",
    clearConfirm: "Clear this chat? It only hides the messages on your side - the other person still sees them.",
    lastView: "Last view",
    viewsLeft: "{n} views left",
    newMessage: "New message",
  },
};

const STORAGE_KEY = "plane_lang";

export function detectLang() {
  // The interface is English and lays out left-to-right, whatever the phone's
  // language is. The Arabic table stays for text he may send later.
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === "ar" || saved === "en") return saved;
  return "en";
}

export function setLang(lang) {
  localStorage.setItem(STORAGE_KEY, lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = STRINGS[lang].dir;
}

export function makeT(lang) {
  const table = STRINGS[lang] || STRINGS.en;
  return function t(key, vars) {
    let out = table[key] ?? STRINGS.en[key] ?? key;
    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        out = out.replaceAll(`{${k}}`, String(v));
      });
    }
    return out;
  };
}
