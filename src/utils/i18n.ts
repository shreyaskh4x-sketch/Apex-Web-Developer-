import type { LanguageCode } from '../../shared/types';

export interface LanguageMeta {
  code: LanguageCode;
  label: string;
  native: string;
}

export const LANGUAGES: LanguageMeta[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'sa', label: 'Sanskrit', native: 'संस्कृतम्' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
];

export interface UiCopy {
  categories: string;
  ownerLogin: string;
  ownerStudio: string;
  wishlist: string;
  cart: string;
  searchPlaceholder: string;
  mainProducts: string;
  moreProducts: string;
  moreProductsDesc: string;
  addToCart: string;
  upiPayment: string;
  copyUpi: string;
  whatsappScreenshot: string;
  callShop: string;
  copyAddress: string;
  callStore: string;
  whatsappChat: string;
  shopPhoto: string;
  storeDetails: string;
  backToHome: string;
}

const EN: UiCopy = {
  categories: 'Categories',
  ownerLogin: 'Owner Login',
  ownerStudio: 'Owner Studio',
  wishlist: 'Wishlist',
  cart: 'Cart',
  searchPlaceholder: 'Search idols, brass, copper, steel, German silver…',
  mainProducts: 'Main Products',
  moreProducts: 'More Products',
  moreProductsDesc: 'Explore all extra handcrafted items added by the owner.',
  addToCart: 'Add to Cart',
  upiPayment: 'Direct UPI Payment',
  copyUpi: 'Copy UPI ID',
  whatsappScreenshot: 'WhatsApp Screenshot',
  callShop: 'Call Shop',
  copyAddress: 'Copy Address',
  callStore: 'Call Store',
  whatsappChat: 'WhatsApp Chat',
  shopPhoto: 'Inside Our Malleshwaram Showroom',
  storeDetails: 'Store & Owner Details',
  backToHome: 'Back to Showroom',
};

export const UI_STRINGS: Record<LanguageCode, UiCopy> = {
  en: EN,
  kn: {
    ...EN,
    categories: 'ವರ್ಗಗಳು',
    ownerLogin: 'ಮಾಲೀಕರ ಲಾಗಿನ್',
    ownerStudio: 'ಮಾಲೀಕರ ಸ್ಟುಡಿಯೋ',
    wishlist: 'ಇಷ್ಟಪಟ್ಟವು',
    cart: 'ಬ್ಯಾಗ್',
    searchPlaceholder: 'ವಿಗ್ರಹ, ಹಿತ್ತಾಳೆ, ತಾಮ್ರ, ಸ್ಟೀಲ್ ಹುಡುಕಿ…',
    mainProducts: 'ಮುಖ್ಯ ಉತ್ಪನ್ನಗಳು',
    moreProducts: 'ಇನ್ನಷ್ಟು ಉತ್ಪನ್ನಗಳು',
    moreProductsDesc: 'ಮಾಲೀಕರು ಸೇರಿಸಿದ ಎಲ್ಲಾ ಹೆಚ್ಚುವರಿ ಉತ್ಪನ್ನಗಳನ್ನು ನೋಡಿ.',
    addToCart: 'ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ',
    upiPayment: 'ನೇರ UPI ಪಾವತಿ',
    copyUpi: 'UPI ID ನಕಲಿಸಿ',
    whatsappScreenshot: 'WhatsApp ಸ್ಕ್ರೀನ್‌ಶಾಟ್',
    callShop: 'ಅಂಗಡಿಗೆ ಕರೆ ಮಾಡಿ',
    copyAddress: 'ವಿಳಾಸ ನಕಲಿಸಿ',
    callStore: 'ಕರೆ ಮಾಡಿ',
    whatsappChat: 'WhatsApp ಚಾಟ್',
    storeDetails: 'ಅಂಗಡಿ ಮತ್ತು ಮಾಲೀಕರ ವಿವರಗಳು',
    backToHome: 'ಮುಖ್ಯ ಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ',
  },
  ta: {
    ...EN,
    categories: 'வகைகள்',
    ownerLogin: 'உரிமையாளர் உள்நுழைவு',
    ownerStudio: 'உரிமையாளர் ஸ்டுடியோ',
    wishlist: 'விருப்பப்பட்டியல்',
    cart: 'கூடை',
    searchPlaceholder: 'சிலை, பித்தளை, செம்பு, எஃகு தேடுக…',
    mainProducts: 'முக்கிய தயாரிப்புகள்',
    moreProducts: 'மேலும் தயாரிப்புகள்',
    addToCart: 'கூடையில் சேர்',
    upiPayment: 'நேரடி UPI கட்டணம்',
    copyUpi: 'UPI ID நகலெடு',
    callShop: 'கடையை அழைக்கவும்',
    copyAddress: 'முகவரி நகலெடு',
    storeDetails: 'கடை & உரிமையாளர் விவரங்கள்',
    backToHome: 'முகப்புக்குத் திரும்பு',
  },
  te: {
    ...EN,
    categories: 'వర్గాలు',
    ownerLogin: 'యజమాని లాగిన్',
    ownerStudio: 'యజమాని స్టూడియో',
    wishlist: 'కోరికల జాబితా',
    cart: 'కార్ట్',
    searchPlaceholder: 'విగ్రహాలు, ఇత్తడి, రాగి, స్టీల్ వెతకండి…',
    mainProducts: 'ప్రధాన ఉత్పత్తులు',
    moreProducts: 'మరిన్ని ఉత్పత్తులు',
    addToCart: 'కార్ట్‌లో చేర్చు',
    upiPayment: 'నేరుగా UPI చెల్లింపు',
    copyUpi: 'UPI ID కాపీ చేయండి',
    callShop: 'షాప్‌కు కాల్ చేయండి',
    copyAddress: 'చిరునామా కాపీ చేయండి',
    storeDetails: 'స్టోర్ & యజమాని వివరాలు',
    backToHome: 'హోమ్‌కు తిరిగి వెళ్ళండి',
  },
  hi: {
    ...EN,
    categories: 'श्रेणियाँ',
    ownerLogin: 'ओनर लॉगिन',
    ownerStudio: 'ओनर स्टूडियो',
    wishlist: 'पसंद सूची',
    cart: 'कार्ट',
    searchPlaceholder: 'मूर्तियाँ, पीतल, तांबा, स्टील खोजें…',
    mainProducts: 'मुख्य उत्पाद',
    moreProducts: 'और उत्पाद देखें',
    addToCart: 'कार्ट में जोड़ें',
    upiPayment: 'डायरेक्ट UPI भुगतान',
    copyUpi: 'UPI ID कॉपी करें',
    whatsappScreenshot: 'WhatsApp स्क्रीनशॉट',
    callShop: 'दुकान पर कॉल करें',
    copyAddress: 'पता कॉपी करें',
    callStore: 'स्टोर कॉल करें',
    storeDetails: 'स्टोर व ओनर विवरण',
    backToHome: 'शोरूम पर वापस',
  },
  sa: {
    ...EN,
    categories: 'वर्गाः',
    ownerLogin: 'स्वामी प्रवेशः',
    wishlist: 'इष्टसूची',
    cart: 'स्यूतः',
    mainProducts: 'मुख्यवस्तूनि',
    moreProducts: 'अधिकवस्तूनि',
    addToCart: 'योजयतु',
    upiPayment: 'साक्षात् UPI शुल्कम्',
    copyUpi: 'UPI अनुलिप्यताम्',
    storeDetails: 'आपणस्य विवरणम्',
  },
  ml: {
    ...EN,
    categories: 'വിഭാഗങ്ങൾ',
    ownerLogin: 'ഉടമ ലോഗിൻ',
    wishlist: 'ഇഷ്ടപ്പെട്ടവ',
    cart: 'കാർട്ട്',
    mainProducts: 'പ്രധാന ഉൽപ്പന്നങ്ങൾ',
    moreProducts: 'കൂടുതൽ ഉൽപ്പന്നങ്ങൾ',
    addToCart: 'കാർട്ടിൽ ചേർക്കുക',
    upiPayment: 'നേരിട്ടുള്ള UPI പേയ്‌മെന്റ്',
    copyUpi: 'UPI ID പകർത്തുക',
    storeDetails: 'കട & ഉടമ വിവരങ്ങൾ',
  },
  mr: {
    ...EN,
    categories: 'श्रेण्या',
    ownerLogin: 'मालक लॉगिन',
    wishlist: 'आवडते',
    cart: 'कार्ट',
    mainProducts: 'मुख्य उत्पादने',
    moreProducts: 'अधिक उत्पादने',
    addToCart: 'कार्टमध्ये जोडा',
    upiPayment: 'थेट UPI पेमेंट',
    copyUpi: 'UPI ID कॉपी करा',
    storeDetails: 'दुकान व मालक तपशील',
  },
  gu: {
    ...EN,
    categories: 'શ્રેણીઓ',
    ownerLogin: 'માલિક લોગિન',
    wishlist: 'પસંદગી',
    cart: 'કાર્ટ',
    mainProducts: 'મુખ્ય ઉત્પાદનો',
    moreProducts: 'વધુ ઉત્પાદનો',
    addToCart: 'કાર્ટમાં ઉમેરો',
    upiPayment: 'સીધી UPI ચુકવણી',
    copyUpi: 'UPI ID કોપી કરો',
    storeDetails: 'સ્ટોર અને માલિક વિગતો',
  },
  bn: {
    ...EN,
    categories: 'বিভাগসমূহ',
    ownerLogin: 'মালিক লগইন',
    wishlist: 'পছন্দ তালিকা',
    cart: 'কার্ট',
    mainProducts: 'প্রধান পণ্যসমূহ',
    moreProducts: 'আরও পণ্য',
    addToCart: 'কার্টে যোগ করুন',
    upiPayment: 'সরাসরি UPI পেমেন্ট',
    copyUpi: 'UPI ID কপি করুন',
    storeDetails: 'দোকান ও মালিকের তথ্য',
  },
};
