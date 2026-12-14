// Three-language support (English, Hindi, Urdu) with free IP-based default detection.
// Mapping: Pakistan (PK) -> Urdu (ur); India (IN) & everywhere else -> English (en).
// Manual choice saved in localStorage always overrides IP detection.

export const LANG_STORAGE_KEY = 'jafri_lang';

export const LANG_OPTIONS = [
  { code: 'en', label: 'EN', full: 'English' },
  { code: 'hi', label: 'हिंदी', full: 'हिन्दी' },
  { code: 'ur', label: 'اردو', full: 'اردو' }
];

export const UI_STRINGS = {
  en: {
    siteTitle: 'Shajra Khandan-e-Saadat (The Jafri Family Tree)',
    siteTitleMain: 'Shajra Khandan-e-Saadat',
    siteTitleSub: '(The Jafri Family Tree)',
    waInlineShort: 'Photo or child/spouse update?',
    searchPlaceholder: 'Search Your Name...',
    searchAria: 'Search Your Name in the family tree',
    noMatch: 'No matching person',
    parentLabel: 'Parent',
    grandparentLabel: 'Grandparent',
    spouseOf: 'Spouse of',
    external: 'Outside family',
    homeProgress: 'Home · Shajra Khandan-e-Saadat',
    prefaceTitle: 'Shajra Khandan-e-Saadat',
    prefaceSub: 'from Qazi Syed Naimatullah — Nov 2020',
    compiledBy: 'Compiled by Afsar Ali Jafri · Delhi, 2 Dec 2020',
    readNextSec: 'Read Next Section →',
    backSec1: 'Back to Section 1 ↺',
    photoCaption: 'Syed Rafiq Ali & Syed Zahoor Ali (Exact Photograph from Shajra Document)',
    enterTree: 'Enter the Interactive Family Tree',
    nextGen: 'The Next Generation',
    married: 'Married',
    family: 'Family',
    marriedSameFamily: 'Married in the same family · Their families came together',
    marriedOutsideFamily: 'Married outside the Jafri family',
    marriageWord: 'Marriage',
    ofWord: 'of',
    parentAndChildren: 'Parent & Children',
    meetPrefix: 'Meet',
    bothInTree: 'Both are in the Jafri family tree with lineage numbers — they came from two parts of the family and got married!',
    bothInTreeSimple: 'Both are in the Jafri family tree and got married.',
    notInTree: 'is not in the Jafri family tree (married from outside the family).',
    fromOutside: 'Married from outside the Jafri family',
    fromBranchA: 'From Syed Sarfaraz Ali’s family',
    fromBranchB: 'From Syed Asad Ali’s family',
    fromBranchC: 'Aleemun-nisa’s family',
    fromTrunk: 'From the Central Family Trunk',
    fromOrigins: 'From the early Jafri family',
    childOf: 'Child of',
    location: 'Location:',
    shiftedPakistan: 'Shifted to Pakistan',
    father: 'Father',
    mother: 'Mother',
    grandfather: 'Grandfather',
    grandmother: 'Grandmother',
    greatGrandparent: 'Great-Grandparent',
    motherWife: 'Mother / Wife',
    fatherHusband: 'Father / Husband',
    parentSpouse: 'Parent / Spouse',
    spouse: 'Spouse',
    notRecorded: 'Not recorded in the family archive',
    notRecordedDesc: 'Original 58-page family record does not list this spouse’s name.',
    theirChild: 'Their Child',
    theirChildren: (n) => `Their Children (${n} Brothers & Sisters)`,
    noChildrenRecorded: 'No children are recorded for this couple in the family archive.',
    childSingular: 'child',
    childPlural: 'children',
    marriedInSameShort: 'Married in same family',
    marriedOutShort: 'Married outside family',
    meetFamilyBtn: (first) => `Meet ${first}’s family`,
    viewBtn: (first) => `View ${first}`,
    copyLink: 'Copy Page Link',
    copiedLink: 'Link Copied!',
    familyCount: (i, n) => `Family ${i} of ${n}`,
    waTitle: 'Help Us Grow Our Family Tree!',
    waBody: 'Do you have your family photos or want to get anything updated? Please send us a message on WhatsApp.',
    waCta: 'Send on WhatsApp',
    waLater: 'Maybe Later',
    waBarText: 'Want to add your photo or update details under children or spouse names?',
    waBarTextMobile: 'Add your photo or update family details?',
    waBarBtn: 'Submit Photo / Update',
    waBarBtnMobile: 'Submit Update',
    lastUpdatedPrefix: 'Last Shajra Update:',
    subBadge: 'Admin Approval Required',
    subTitle: 'Submit Family Update',
    subMemberLbl: 'Select Family Member *',
    subNewNameLbl: 'Corrected Full Name *',
    subSpouseNameLbl: 'Spouse Full Name *',
    subSpouseParLbl: 'Spouse Parents (Optional)',
    subSpouseLocLbl: 'City / Location (Optional)',
    subChildNameLbl: 'Child / Newborn Full Name *',
    subGenderLbl: 'Gender',
    subBoy: 'Boy (Male)',
    subGirl: 'Girl (Female)',
    subDobLbl: 'Birth Date / Year (Optional)',
    subPhotoLbl: 'Choose Photo (JPG, PNG, WebP) *',
    subByLbl: 'Your Name (So Admin knows who sent it) *',
    subContactLbl: 'Your WhatsApp / Phone (Optional)',
    subBtn: 'Submit for Admin Approval',
    submitting: 'Submitting...',
    subNote: '✓ Nothing appears on the tree until reviewed & approved by Admin',
    subSuccess: 'Thank you! Your update has been sent to the Admin approval queue.',
    subOrWa: 'Prefer WhatsApp? Message Admin directly',
    waStepLabel: (n) => `Step ${n} of 2`,
    waStep1Title: 'What would you like to update?',
    waStep1Hint: 'Select an option to choose the family member →',
    waBack: '← Back',
    waPickPlaceholder: 'Type person’s name to search...',
    waPreviewLabel: 'Ready-to-send WhatsApp message:',
    waTypeName: 'Name Update',
    waTypeChild: 'Child Update',
    waTypeSpouse: 'Spouse Update',
    waTypePhoto: 'Photo Update',
    footerText: 'Symbolic Storybook Artwork · Read-Only Family Archive · 466 Canonical People · ₹0 Edition',
    adminLogin: '🔐 Admin Login',
    secLabels: ['1. Origins & Syeds', '2. Delhi & Amroha', '3. Bachhraon & Sources', '4. اردو معروضات'],
    tabs: {
      WELCOME: { label: 'Home (Shajra Preface)', mobile: 'Home' },
      ORIGINS: { label: 'Hazrat Ali to Syed Naimatullah', mobile: 'Origins' },
      TRUNK_1: { label: 'Qazi Syed Ibraheem to Qazi Syed Hafeez Ali', mobile: 'Ibraheem–Hafeez' },
      TRUNK_2: { label: 'Qazi Syed Hafeez Ali to Qazi Syed Shair Ali', mobile: 'Hafeez–Shair' },
      A: { label: 'Syed Sarfaraz Ali (A)', mobile: 'Branch A' },
      B: { label: 'Syed Asad Ali (B)', mobile: 'Branch B' },
      C: { label: 'Aleemun-nisa (C)', mobile: 'Branch C' }
    }
  },
  hi: {
    siteTitle: 'शजरा ख़ानदान-ए-सादात (जाफ़री परिवार वृक्ष)',
    siteTitleMain: 'शजरा ख़ानदान-ए-सादात',
    siteTitleSub: '(जाफ़री परिवार वृक्ष)',
    waInlineShort: 'फ़ोटो या विवरण अपडेट?',
    searchPlaceholder: 'अपना नाम खोजें...',
    searchAria: 'परिवार वृक्ष में अपना नाम खोजें',
    noMatch: 'कोई मिलान नहीं मिला',
    parentLabel: 'पिता/माता',
    grandparentLabel: 'दादा/दादी',
    spouseOf: 'जीवनसाथी:',
    external: 'परिवार के बाहर',
    homeProgress: 'होम · शजरा ख़ानदान-ए-सादात',
    prefaceTitle: 'शजरा ख़ानदान-ए-सादात',
    prefaceSub: 'क़ाज़ी सैयद नियामतुल्लाह से — नवंबर 2020',
    compiledBy: 'संकलनकर्ता: अफ़सर अली जाफ़री · दिल्ली, 2 दिसंबर 2020',
    readNextSec: 'अगला भाग पढ़ें →',
    backSec1: 'भाग 1 पर वापस ↺',
    photoCaption: 'सैयद रफ़ीक़ अली और सैयद ज़हूर अली (मूल शजरा दस्तावेज़ की तस्वीर)',
    enterTree: 'इंटरैक्टिव परिवार वृक्ष देखें',
    nextGen: 'अगली पीढ़ी',
    married: 'विवाहित',
    family: 'परिवार',
    marriedSameFamily: 'एक ही परिवार में विवाह · दोनों शाखाएँ साथ आईं',
    marriedOutsideFamily: 'जाफ़री परिवार के बाहर विवाह',
    marriageWord: 'विवाह',
    ofWord: 'में से',
    parentAndChildren: 'माता-पिता और बच्चे',
    meetPrefix: 'मिलिए',
    bothInTree: 'दोनों जाफ़री परिवार वृक्ष में वंश क्रमांक सहित हैं — दोनों परिवार के दो हिस्सों से हैं और उनका विवाह हुआ!',
    bothInTreeSimple: 'दोनों जाफ़री परिवार वृक्ष में हैं और उनका विवाह हुआ।',
    notInTree: 'जाफ़री परिवार वृक्ष में नहीं हैं (बाहरी परिवार से विवाह हुआ)।',
    fromOutside: 'जाफ़री परिवार के बाहर से विवाहित',
    fromBranchA: 'सैयद सरफ़राज़ अली के परिवार से',
    fromBranchB: 'सैयद असद अली के परिवार से',
    fromBranchC: 'अलीमुन्निसा के परिवार से',
    fromTrunk: 'मुख्य पारिवारिक शाखा से',
    fromOrigins: 'प्रारंभिक जाफ़री परिवार से',
    childOf: 'संतान:',
    location: 'स्थान:',
    shiftedPakistan: 'पाकिस्तान गए',
    father: 'पिता',
    mother: 'माता',
    grandfather: 'दादा',
    grandmother: 'दादी',
    greatGrandparent: 'परदादा / परदादी',
    motherWife: 'माता / पत्नी',
    fatherHusband: 'पिता / पति',
    parentSpouse: 'माता-पिता / जीवनसाथी',
    spouse: 'जीवनसाथी',
    notRecorded: 'पारिवारिक अभिलेख में दर्ज नहीं',
    notRecordedDesc: 'मूल 58 पृष्ठों के पारिवारिक रिकॉर्ड में जीवनसाथी का नाम दर्ज नहीं है।',
    theirChild: 'उनकी संतान',
    theirChildren: (n) => `उनके बच्चे (${n} भाई-बहन)`,
    noChildrenRecorded: 'पारिवारिक अभिलेख में इस दंपती के कोई बच्चे दर्ज नहीं हैं।',
    childSingular: 'संतान',
    childPlural: 'संतानें',
    marriedInSameShort: 'एक ही परिवार में विवाह',
    marriedOutShort: 'बाहरी परिवार में विवाह',
    meetFamilyBtn: (first) => `${first} का परिवार देखें`,
    viewBtn: (first) => `${first} को देखें`,
    copyLink: 'पेज लिंक कॉपी करें',
    copiedLink: 'लिंक कॉपी हो गया!',
    familyCount: (i, n) => `परिवार ${i} / ${n}`,
    waTitle: 'परिवार वृक्ष को पूरा करने में मदद करें!',
    waBody: 'क्या आपके पास परिवार की तस्वीरें हैं या कुछ अपडेट करवाना है? कृपया हमें व्हाट्सऐप पर भेजें।',
    waCta: 'व्हाट्सऐप पर भेजें',
    waLater: 'बाद में',
    waBarText: 'क्या आप अपनी तस्वीर जोड़ना चाहते हैं या बच्चों/जीवनसाथी का विवरण अपडेट करना चाहते हैं?',
    waBarTextMobile: 'तस्वीर जोड़ें या पारिवारिक विवरण अपडेट करें?',
    waBarBtn: 'फ़ोटो / अपडेट भेजें',
    waBarBtnMobile: 'अपडेट भेजें',
    lastUpdatedPrefix: 'अंतिम शजरा अपडेट:',
    subBadge: 'एडमिन स्वीकृति आवश्यक',
    subTitle: 'पारिवारिक अपडेट भेजें',
    subMemberLbl: 'परिवार का सदस्य चुनें *',
    subNewNameLbl: 'सही पूरा नाम *',
    subSpouseNameLbl: 'जीवनसाथी का पूरा नाम *',
    subSpouseParLbl: 'माता-पिता का नाम (वैकल्पिक)',
    subSpouseLocLbl: 'शहर / स्थान (वैकल्पिक)',
    subChildNameLbl: 'बच्चे / नवजात का पूरा नाम *',
    subGenderLbl: 'लिंग',
    subBoy: 'लड़का (पुत्र)',
    subGirl: 'लड़की (पुत्री)',
    subDobLbl: 'जन्म तिथि / वर्ष (वैकल्पिक)',
    subPhotoLbl: 'फ़ोटो चुनें (JPG, PNG, WebP) *',
    subByLbl: 'आपका नाम *',
    subContactLbl: 'आपका व्हाट्सऐप / फ़ोन (वैकल्पिक)',
    subBtn: 'एडमिन स्वीकृति के लिए भेजें',
    submitting: 'भेजा जा रहा है...',
    subNote: '✓ एडमिन की मंज़ूरी के बिना कुछ भी लाइव नहीं होगा',
    subSuccess: 'धन्यवाद! आपका अपडेट एडमिन स्वीकृति के लिए भेज दिया गया है।',
    subOrWa: 'सीधे व्हाट्सऐप पर भेजें',
    waStepLabel: (n) => `चरण ${n} / 2`,
    waStep1Title: 'आप क्या अपडेट करना चाहते हैं?',
    waStep1Hint: 'आगे बढ़ने के लिए एक विकल्प चुनें →',
    waBack: '← वापस',
    waPickPlaceholder: 'नाम खोजने के लिए टाइप करें...',
    waPreviewLabel: 'भेजने के लिए तैयार व्हाट्सऐप संदेश:',
    waTypeName: 'नाम अपडेट',
    waTypeChild: 'संतान अपडेट',
    waTypeSpouse: 'जीवनसाथी अपडेट',
    waTypePhoto: 'फ़ोटो अपडेट',
    footerText: 'प्रतीकात्मक चित्र · केवल पढ़ने योग्य पारिवारिक अभिलेख · 466 सदस्य · ₹0 संस्करण',
    adminLogin: '🔐 एडमिन लॉगिन',
    secLabels: ['1. मूल और सैयद', '2. दिल्ली और अमरोहा', '3. बछरायूँ और स्रोत', '4. اردو معروضات'],
    tabs: {
      WELCOME: { label: 'होम (शजरा भूमिका)', mobile: 'होम' },
      ORIGINS: { label: 'हज़रत अली से सैयद नियामतुल्लाह', mobile: 'मूल वंश' },
      TRUNK_1: { label: 'क़ाज़ी सैयद इब्राहीम से हफ़ीज़ अली', mobile: 'इब्राहीम–हफ़ीज़' },
      TRUNK_2: { label: 'क़ाज़ी सैयद हफ़ीज़ अली से शेर अली', mobile: 'हफ़ीज़–शेर' },
      A: { label: 'सैयद सरफ़राज़ अली (A)', mobile: 'शाखा A' },
      B: { label: 'सैयद असद अली (B)', mobile: 'शाखा B' },
      C: { label: 'अलीमुन्निसा (C)', mobile: 'शाखा C' }
    }
  },
  ur: {
    siteTitle: 'شجرہ خاندانِ سادات (جعفری فیملی ٹری)',
    siteTitleMain: 'شجرہ خاندانِ سادات',
    siteTitleSub: '(جعفری فیملی ٹری)',
    waInlineShort: 'تصویر یا تفصیل اپ ڈیٹ؟',
    searchPlaceholder: 'اپنا نام تلاش کریں...',
    searchAria: 'شجرہ نسب میں اپنا نام تلاش کریں',
    noMatch: 'کوئی نام نہیں ملا',
    parentLabel: 'والد/والدہ',
    grandparentLabel: 'دادا/دادی',
    spouseOf: 'شریکِ حیات:',
    external: 'خاندان سے باہر',
    homeProgress: 'ہوم · شجرہ خاندانِ سادات',
    prefaceTitle: 'شجرہ خاندانِ سادات',
    prefaceSub: 'از قاضی سید نعمت اللہ — نومبر 2020',
    compiledBy: 'مرتب کردہ: افسر علی جعفری · دہلی، 2 دسمبر 2020',
    readNextSec: 'اگلا حصہ پڑھیں ←',
    backSec1: 'حصہ 1 پر واپس ↻',
    photoCaption: 'سید رفیق علی اور سید ظہور علی (اصل شجرہ دستاویز کی تصویر)',
    enterTree: 'شجرہ نسب دیکھیں',
    nextGen: 'اگلی نسل',
    married: 'شادی شدہ',
    family: 'خاندان',
    marriedSameFamily: 'ایک ہی خاندان میں شادی · دونوں شاخیں ایک ہوئیں',
    marriedOutsideFamily: 'جعفری خاندان سے باہر شادی',
    marriageWord: 'شادی',
    ofWord: 'از',
    parentAndChildren: 'والدین اور بچے',
    meetPrefix: 'ملیے',
    bothInTree: 'دونوں جعفری شجرہ نسب میں نمبر کے ساتھ شامل ہیں — دونوں خاندان کے دو حصوں سے ہیں اور شادی شدہ ہیں!',
    bothInTreeSimple: 'دونوں جعفری خاندان کے شجرہ نسب میں شامل ہیں اور شادی شدہ ہیں۔',
    notInTree: 'جعفری خاندان کے شجرہ نسب میں نہیں ہیں (خاندان سے باہر شادی ہوئی)۔',
    fromOutside: 'جعفری خاندان سے باہر سے شادی ہوئی',
    fromBranchA: 'سید سرفراز علی کے خاندان سے',
    fromBranchB: 'سید اسد علی کے خاندان سے',
    fromBranchC: 'علیم النساء کے خاندان سے',
    fromTrunk: 'مرکزی خاندانی شاخ سے',
    fromOrigins: 'ابتدائی جعفری خاندان سے',
    childOf: 'فرزند / دختر:',
    location: 'مقام:',
    shiftedPakistan: 'پاکستان ہجرت کی',
    father: 'والد',
    mother: 'والدہ',
    grandfather: 'دادا',
    grandmother: 'دادی',
    greatGrandparent: 'پردادا / پردادی',
    motherWife: 'والدہ / اہلیہ',
    fatherHusband: 'والد / شوہر',
    parentSpouse: 'والدین / شریکِ حیات',
    spouse: 'شریکِ حیات',
    notRecorded: 'خاندانی ریکارڈ میں درج نہیں',
    notRecordedDesc: 'اصل 58 صفحات کے ریکارڈ میں شریکِ حیات کا نام درج نہیں ہے۔',
    theirChild: 'ان کا بچہ',
    theirChildren: (n) => `ان کے بچے (${n} بہن بھائی)`,
    noChildrenRecorded: 'خاندانی ریکارڈ میں اس جوڑے کے بچے درج نہیں ہیں۔',
    childSingular: 'بچہ',
    childPlural: 'بچے',
    marriedInSameShort: 'خاندان میں شادی',
    marriedOutShort: 'باہر شادی',
    meetFamilyBtn: (first) => `${first} کا خاندان دیکھیں`,
    viewBtn: (first) => `${first} کو دیکھیں`,
    copyLink: 'صفحہ کا لنک کاپی کریں',
    copiedLink: 'لنک کاپی ہو گیا!',
    familyCount: (i, n) => `خاندان ${i} از ${n}`,
    waTitle: 'ہمارا شجرہ مکمل کرنے میں مدد کریں!',
    waBody: 'کیا آپ کے پاس خاندانی تصاویر ہیں یا کچھ اپ ڈیٹ کروانا ہے؟ برائے مہربانی واٹس ایپ پر بھیجیں۔',
    waCta: 'واٹس ایپ پر بھیجیں',
    waLater: 'بعد میں',
    waBarText: 'کیا آپ اپنی تصویر شامل کرنا چاہتے ہیں یا بچوں یا شریکِ حیات کی تفصیلات اپ ڈیٹ کروانا چاہتے ہیں؟',
    waBarTextMobile: 'تصویر شامل کریں یا خاندانی تفصیلات اپ ڈیٹ کریں؟',
    waBarBtn: 'تصویر / اپ ڈیٹ بھیجیں',
    waBarBtnMobile: 'اپ ڈیٹ بھیجیں',
    lastUpdatedPrefix: 'آخری شجرہ اپ ڈیٹ:',
    subBadge: 'ایڈمن کی منظوری ضروری ہے',
    subTitle: 'خاندانی اپ ڈیٹ جمع کروائیں',
    subMemberLbl: 'خاندان کا رکن منتخب کریں *',
    subNewNameLbl: 'درست پورا نام *',
    subSpouseNameLbl: 'شریکِ حیات کا پورا نام *',
    subSpouseParLbl: 'والدین کا نام (اختیاری)',
    subSpouseLocLbl: 'شہر / مقام (اختیاری)',
    subChildNameLbl: 'بچے کا پورا نام *',
    subGenderLbl: 'جنس',
    subBoy: 'لڑکا',
    subGirl: 'لڑکی',
    subDobLbl: 'تاریخِ پیدائش / سال (اختیاری)',
    subPhotoLbl: 'تصویر منتخب کریں (JPG, PNG, WebP) *',
    subByLbl: 'آپ کا نام *',
    subContactLbl: 'آپ کا واٹس ایپ / فون (اختیاری)',
    subBtn: 'ایڈمن کی منظوری کے لیے بھیجیں',
    submitting: 'جمع ہو رہا ہے...',
    subNote: '✓ ایڈمن کی منظوری کے بغیر شجرہ میں کوئی تبدیلی ظاہر نہیں ہوگی',
    subSuccess: 'شکریہ! آپ کی درخواست ایڈمن کی منظوری کے لیے بھیج دی گئی ہے۔',
    subOrWa: 'براہِ راست واٹس ایپ پر پیغام بھیجیں',
    waStepLabel: (n) => `مرحلہ ${n} از 2`,
    waStep1Title: 'آپ کیا اپ ڈیٹ کرنا چاہتے ہیں؟',
    waStep1Hint: 'رکن منتخب کرنے کے لیے ایک آپشن چنیں ←',
    waBack: '→ واپس',
    waPickPlaceholder: 'نام تلاش کرنے کے لیے لکھیں...',
    waPreviewLabel: 'واٹس ایپ پیغام کا پیش نظارہ:',
    waTypeName: 'نام اپ ڈیٹ',
    waTypeChild: 'بچے کا اپ ڈیٹ',
    waTypeSpouse: 'شریکِ حیات اپ ڈیٹ',
    waTypePhoto: 'تصویر اپ ڈیٹ',
    footerText: 'علامتی تصاویر · محفوظ خاندانی ریکارڈ · 466 افراد · ₹0 ایڈیشن',
    adminLogin: '🔐 ایڈمن لاگ ان',
    secLabels: ['1. اصل اور سادات', '2. دہلی اور امروہہ', '3. بچھراؤں اور مآخذ', '4. اردو معروضات'],
    tabs: {
      WELCOME: { label: 'ہوم (پیش لفظ)', mobile: 'ہوم' },
      ORIGINS: { label: 'حضرت علی سے سید نعمت اللہ', mobile: 'اصل شجرہ' },
      TRUNK_1: { label: 'قاضی سید ابراہیم سے حفیظ علی', mobile: 'ابراہیم–حفیظ' },
      TRUNK_2: { label: 'قاضی سید حفیظ علی سے شیر علی', mobile: 'حفیظ–شیر' },
      A: { label: 'سید سرفراز علی (A)', mobile: 'شاخ A' },
      B: { label: 'سید اسد علی (B)', mobile: 'شاخ B' },
      C: { label: 'علیم النساء (C)', mobile: 'شاخ C' }
    }
  }
};

export function t(lang, key) {
  const dict = UI_STRINGS[lang] || UI_STRINGS.en;
  return dict[key] !== undefined ? dict[key] : UI_STRINGS.en[key];
}

export function getSavedLang() {
  try {
    const v = localStorage.getItem(LANG_STORAGE_KEY);
    if (v === 'en' || v === 'hi' || v === 'ur') return v;
  } catch {}
  return null;
}

export function saveLang(lang) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {}
}

export async function detectInitialLang() {
  const saved = getSavedLang();
  if (saved) return saved;
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 3500) : null;
    const res = await fetch('https://get.geojs.io/v1/ip/country.json', {
      signal: ctrl ? ctrl.signal : undefined
    });
    if (timer) clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (String(data?.country || '').toUpperCase() === 'PK') return 'ur';
      return 'en';
    }
  } catch {}
  // Fallback if IP API is blocked/offline
  return 'en';
}

// Accurate Devanagari transliteration for Hindi mode (no external API cost)
const HI_DICT = {
  syed: 'सैयद', syeda: 'सैयदा', qazi: 'क़ाज़ी', qauzi: 'क़ाज़ी', haji: 'हाजी', maulvi: 'मौलवी', maulana: 'मौलाना',
  hazrat: 'हज़रत', imam: 'इमाम', prophet: 'पैग़म्बर',
  ali: 'अली', jafri: 'जाफ़री', jaufri: 'जाफ़री', khan: 'ख़ान', siddiqui: 'सिद्दीक़ी', qureshi: 'क़ुरैशी', farooqui: 'फ़ारूक़ी',
  rizvi: 'रिज़वी', naqvi: 'नक़वी', zaidi: 'ज़ैदी', kazmi: 'काज़मी', abidi: 'आबिदी', hashmi: 'हाशमी', ansari: 'अंसारी',
  mohammad: 'मोहम्मद', muhammad: 'मुहम्मद', mohd: 'मोहम्मद', ahmad: 'अहमद', ahmed: 'अहमद', hussain: 'हुसैन', husain: 'हुसैन',
  hasan: 'हसन', hassan: 'हसन', fatima: 'फ़ातिमा', khatoon: 'ख़ातून', begum: 'बेगम', bano: 'बानो', jahan: 'जहाँ', ara: 'आरा',
  nisa: 'निसा', aleemun: 'अलीमुन', jamal: 'जमाल', hamza: 'हमज़ा', zainab: 'ज़ैनब', ayesha: 'आयशा', aaisha: 'आयशा',
  sana: 'सना', uzma: 'उज़्मा', afzal: 'अफ़ज़ल', afsar: 'अफ़सर', rehan: 'रेहान', perveen: 'परवीन', parveen: 'परवीन',
  akif: 'आक़िफ़', atique: 'अतीक़', haaziq: 'हाज़िक़', aaira: 'आयरा', izyaan: 'इज़्यान', zia: 'ज़िया', azhar: 'अज़हर',
  asad: 'असद', sarfaraz: 'सरफ़राज़', shair: 'शेर', ibraheem: 'इब्राहीम', ibrahim: 'इब्राहीम', hafeez: 'हफ़ीज़',
  rafiq: 'रफ़ीक़', ashiq: 'आशिक़', shafiq: 'शफ़ीक़', laiq: 'लायक़', shaiq: 'शायक़', murtaza: 'मुर्तज़ा',
  irtaza: 'इर्तज़ा', istifa: 'इस्तिफ़ा', iqbal: 'इक़बाल', kaneez: 'कनीज़', shamim: 'शमीम', noor: 'नूर',
  zahoor: 'ज़हूर', aftab: 'आफ़ताब', anwar: 'अनवर', umar: 'उमर', usman: 'उस्मान', bilal: 'बिलाल', tariq: 'तारिक़',
  faisal: 'फ़ैसल', zoya: 'ज़ोया', zara: 'ज़ारा', maya: 'माया', sara: 'सारा', inaya: 'इनाया', ayaan: 'अयान',
  areeb: 'अरीब', reem: 'रीम', naimatullah: 'नियामतुल्लाह', inayatullah: 'इनायतुल्लाह', sadruddin: 'सद्रुद्दीन',
  sadreuddin: 'सद्रुद्दीन', ghulam: 'ग़ुलाम', mohiuddin: 'मोहिउद्दीन', naseem: 'नसीम', rehana: 'रेहाना',
  nida: 'निदा', maria: 'मारिया', kulsoom: 'कुलसूम', mujtaba: 'मुज्तबा', akhtar: 'अख़्तर', faiza: 'फ़ाइज़ा',
  asfar: 'असफ़र', rashid: 'रशीद', addeba: 'अदीबा', adeeba: 'अदीबा', ribiya: 'रिबिया', mirza: 'मिर्ज़ा',
  saeed: 'सईद', saeedullah: 'सईदुल्लाह', abbas: 'अब्बास', jafar: 'जाफ़र', moosa: 'मूसा', baqar: 'बाक़र',
  taqi: 'तक़ी', naqi: 'नक़ी', askari: 'अस्करी', mahdi: 'महदी', razi: 'रज़ी', saadiq: 'सादिक़', sadiq: 'सादिक़'
};

export function autoHindiName(englishName) {
  const translitWord = (w) => {
    const clean = w.toLowerCase().replace(/[^a-z]/g, '');
    if (!clean) return w;
    if (HI_DICT[clean]) return HI_DICT[clean];
    const digraphs = [
      ['kh', 'ख़'], ['sh', 'श'], ['ch', 'च'], ['gh', 'ग़'], ['ph', 'फ़'],
      ['th', 'थ'], ['dh', 'ध'], ['bh', 'भ'], ['jh', 'झ'], ['zh', 'ज़'],
      ['aa', 'ा'], ['ee', 'ी'], ['ii', 'ी'], ['oo', 'ू'], ['uu', 'ू'], ['ai', 'ै'], ['au', 'ौ']
    ];
    const cons = {
      b: 'ब', c: 'क', d: 'द', f: 'फ़', g: 'ग', h: 'ह', j: 'ज', k: 'क',
      l: 'ल', m: 'म', n: 'न', p: 'प', q: 'क़', r: 'र', s: 'स', t: 'त',
      v: 'व', w: 'व', x: 'क्स', y: 'य', z: 'ज़'
    };
    const vowelsInit = { a: 'अ', e: 'ए', i: 'इ', o: 'ओ', u: 'उ' };
    const matras = { a: '', e: 'े', i: 'ि', o: 'ो', u: 'ु' };
    let out = '';
    let i = 0;
    while (i < clean.length) {
      const two = clean.slice(i, i + 2);
      const dm = digraphs.find(d => d[0] === two);
      if (dm) {
        if (i === 0 && (two === 'aa' || two === 'ee' || two === 'oo' || two === 'ai' || two === 'au')) {
          out += { aa: 'आ', ee: 'ई', oo: 'ऊ', ai: 'ऐ', au: 'औ' }[two];
        } else {
          out += dm[1];
        }
        i += 2;
      } else {
        const ch = clean[i];
        if (vowelsInit[ch]) {
          out += i === 0 ? vowelsInit[ch] : matras[ch];
        } else if (cons[ch]) {
          out += cons[ch];
        }
        i += 1;
      }
    }
    return out || w;
  };
  return String(englishName || '')
    .trim()
    .split(/(\s+|-)/)
    .map(part => (/^\s+$/.test(part) || part === '-') ? part : translitWord(part))
    .join('');
}
