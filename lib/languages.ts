/**
 * Hindi and Telugu wording, in their own scripts and typed in English letters.
 * Kept apart from lib/wording.ts so a speaker of either language can check these lists alone.
 */
const HI_TE = "\\u0900-\\u097F\\u0C00-\\u0C7F\\u200c\\u200d";
/** Telugu and Hindi join endings to a word, so a stem may be followed by more letters. */
const stem = (s: string) => `(?:${s})[${HI_TE}]*`;

export const STYLE = [
  "(?:bahut |thoda |ekdum )?acch?h?[aie] (?:sa|si|se|wala|wali|design|website|site|look)", "(?:dikhne|dekhne) (?:mein|me) acch?h?[aie]", "acch?h?[aie] dikhn[aie]", "badh?iya", "sundar", "zabardast", "shaa?nda?ar", "saaf[- ]suthr[aie]", "mast (?:sa|si|design|look|website)", "aakarshak",
  "manchi(?:ga+)?(?: (?:design|look|website|site))", "manchigaa?", "baa?ga+ (?:undali|kanipinchali|kanapadali)", "baa?gundali", "andam(?:ga+|aina)", "(?:super|neat|simple|modern) ?ga+",
  "आकर्षक", "सुंदर", "सुन्दर", "बढ़िया", "बढ़िया", "शानदार", "आधुनिक", "सरल", "मॉडर्न", "सिंपल", "सिम्पल", "प्रोफेशनल", "प्रोफ़ेशनल", "साफ[- ]सुथर[ाीे]", "अच्छ[ाीे] (?:सा|सी|से|वाला|वाली|डिज़ाइन|डिजाइन|लुक|वेबसाइट)", "अच्छ[ाीे] दिख[नेा]+",
  stem("క్లీన్|కలర్\u200c?ఫుల్|మోడ్రన్|మోడర్న్|మోడరన్|సింపుల్|సింపల్|ఆకర్షణీయ|ప్రొఫెషనల్|ఆధునిక|అందమైన|అందంగా|బాగుండాలి"), "మంచిగా", "మంచి (?:డిజైన్|లుక్|వెబ్‌?సైట్)", "బాగా (?:ఉండాలి|కనిపించాలి)",
].join("|");

export const TIME = [
  "jaldi(?: se jaldi)?", "jald se jald", "jitn[ai] jaldi ho sake", "turant", "fatafat", "(?:kuch|thode) (?:hi )?din(?:on|o)? (?:mein|me)",
  "th?[vw]araga+", "th?ondaraga+", "ventane", "konni roju(?:lu|llo|lalo)", "veelaina(?:nta)? th?[vw]araga+",
  "जल्दी(?: से जल्दी)?", "जल्द(?: से जल्द)?", "तुरंत", "तुरन्त", "फटाफट", "कुछ (?:ही )?दिनों में",
  "త్వరగా", "తొందరగా", "వెంటనే", "కొన్ని రోజుల్లో",
].join("|");

export const AMOUNT = [
  "sast[aie]", "kam (?:budget|paise|paiso|daam|kharche?)(?: (?:mein|me))?", "(?:kuch|do[- ]cha+r|thode) pages?", "wagh?air(?:ah?|e)", "vagair(?:ah?|e)", "jo normal hota hai",
  "takkuva (?:budget|dabbu\\w*|rate|price|kharchu\\w*)", "konni pages?", "modalaina\\w*", "vagaira",
  "सस्त[ाीे]", "कम (?:बजट|पैसे|दाम|खर्च)", "कुछ पेज", "वगैरह", "वग़ैरह", "इत्यादि",
  `తక్కువ ${stem("బడ్జెట్|ధర|ఖర్చు|రేట్")}`, `కొన్ని ${stem("పేజీ")}`, stem("మొదలైన"), "వగైరా",
].join("|");

export const HEDGE = [
  "shay?ad", "(?<!ke )baad (?:mein|me|main)", "dekh(?:te|enge|ta)(?: (?:hain|hai|he|hun|hoon))?", "soch(?:enge|na padega|na hai| ?ke bata\\w*| ?kar bata\\w*| rahe)", "pata nah?i+n?", "nah?i+n? pata", "(?:decide|final|fix|tay|pakka) nah?i+n?", "nah?i+n? (?:decide|socha)", "(?:agar )?ho sake to?h?", "agar possible ho", "aap(?:ko)? (?:jo|jaisa) (?:theek|thik|sahi) lage", "aap(?:ki)? (?:dekh lo|marzi)",
  "bahus[h]?a+", "(?:tar[uv]*[av]*th?a|tharvath?a) (?:ch?oo?d\\w*|chu[sd]\\w*|chep?p?\\w*|a+loch\\w*)", "ch(?:u|oo)d+h?a+m", "a+lochinchi chep\\w*", "inka (?:decide|final|fix|confirm|anuko)\\w*(?: (?:cheyaledu|cheyyaledu|kaledu|avvaledu|avaledu|ledu))?", "th?eliy?adh?u", "veelaith?e", "kudirith?e", "mee ishtam",
  "शायद", "(?<!के )बाद में", "देखते हैं", "देखेंगे", "पता नहीं", "नहीं पता", "सोच(?:ेंगे|कर बता[\\u0900-\\u097F]*| कर बता[\\u0900-\\u097F]*)", "(?:तय|फाइनल|फ़ाइनल|पक्का|डिसाइड) नहीं", "(?:अगर )?हो सके तो", "आपको जो (?:ठीक|सही) लगे",
  "బహుశా", stem("చూద్దాం|చూద్దాము"), `(?:తర్వాత|తరువాత) ${stem("చూ|చెప్|చెబు|ఆలోచి")}`, `ఆలోచించి ${stem("చెప్|చెబు")}`, "తెలియదు", `ఇంకా ${stem("నిర్ణయించ|అనుకో|ఫైనల్|డిసైడ్")}`, "వీలైతే", "కుదిరితే", "మీ ఇష్టం",
].join("|");

export const YES = "ha+n?(?: ?ji)?|ji(?: ha+n?)?|bilkul|th(?:ee|i)k (?:hai|he)|sahi hai|kar (?:do|dijiye|dena)|zaroor|avunu|sare+|alage|ala+ge|th?appakunda|cheyandi|cheyyandi|pettandi|हाँ|हां|जी|बिल्कुल|बिलकुल|ठीक है|ज़रूर|जरूर|कर दो|అవును|సరే|తప్పకుండా|అలాగే|చేయండి|పెట్టండి";
export const NO = "nah?i+n?|ji nah?i+n?|mat|va?dh?du|oddu|ledu|नहीं|जी नहीं|मत|వద్దు|లేదు|అక్కర్లేదు|అవసరం లేదు";
/** A refusal anywhere in the sentence, such as "payment nahi chahiye" or "blog vaddu". */
export const REFUSAL = "nah?i+n? cha+hiye?|(?:zaroorat|jarurat|zarurat) nah?i+n?|(?:mat|nah?i+n?) (?:da+l\\w*|kar\\w*|rakh\\w*|laga\\w*|jod\\w*)|rehne do|hata (?:do|dijiye|dena)|nikal (?:do|dijiye|dena)|chh?od (?:do|dijiye)|va?dh?du|oddu|avasaram ledu|akk?ara?ledu|th?eeseyandi|th?eesey\\w*|नहीं चाहिए|ज़रूरत नहीं|जरूरत नहीं|मत (?:डाल|कर|रख|लगा)[\\u0900-\\u097F]*|रहने दो|हटा (?:दो|दीजिए|देना)|వద్దు|అవసరం లేదు|అక్కర్లేదు|తీసేయండి";

const HI_NUM = "ek|do|teen|cha+r|pa+nch|che+h?|sa+t|aa?th|nau|das|pandrah|bees|pachees|tees", TE_NUM = "oka|rendu|m(?:oo|u)du|na+lugu|aidu|a+ru|e+du|enimidi|padi|padihenu|iravai|muppai";
const NATIVE_NUM = "एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|दस|पंद्रह|बीस|ఒక|రెండు|మూడు|నాలుగు|ఐదు|ఆరు|పది|పదిహేను|ఇరవై";
const MONTH = "जनवरी|फरवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर|" + stem("జనవరి|ఫిబ్రవరి|మార్చి|ఏప్రిల్|మే|జూన్|జూలై|జులై|ఆగస్టు|ఆగస్ట్|సెప్టెంబర్|అక్టోబర్|నవంబర్|డిసెంబర్");
export const EXACT_TIME = [
  `\\p{Nd}{1,2}\\s*(?:${MONTH})`, `(?:${MONTH})\\s*\\p{Nd}{1,2}`, "\\p{Nd}{1,2}(?:th|st|nd|rd|వ|వీ|वीं|वी)?\\s*(?:ta+r(?:ee|i)kh?|tareeq|tedee|th?edhi|तारीख|తారీఖు|తేదీ)[\\p{L}\\p{M}]*",
  `(?:\\p{Nd}+|${HI_NUM}|${TE_NUM}|${NATIVE_NUM})\\s*(?:haf[tf]+[aeo]\\w*|hafth?e|mahin[aeo]\\w*|va+ra+l\\w*|va+ram\\w*|nelal\\w*|nela(?:lo|lopu)?|हफ्त[\\u0900-\\u097F]*|हफ़्त[\\u0900-\\u097F]*|सप्ताह|महीन[\\u0900-\\u097F]*|వార[\\u0C00-\\u0C7F]*|నెల[\\u0C00-\\u0C7F]*)`,
  `(?:\\p{Nd}+|(?!ek\\b|oka\\b)(?:${HI_NUM}|${TE_NUM})|(?!एक|ఒక)(?:${NATIVE_NUM}))\\s*(?:din(?:on?)?|roju\\w*|दिन[\\u0900-\\u097F]*|రోజు[\\u0C00-\\u0C7F]*)`,
].join("|");
export const MONEY = `(?:\\p{Nd}[\\p{Nd},.]*|(?:${HI_NUM}|${TE_NUM}|chalis|pacha+s|nalabhai|yabhai|पच्चीस|तीस|चालीस|पचास|${NATIVE_NUM})(?: (?:${TE_NUM}))?)\\s*(?:haza+r|hajaa?r|velu?a?|vela|la+kh\\w*|rupay\\w*|rupai\\w*|हज़ार|हजार|लाख|रुपये|रुपए|रूपये|వేలు|వేల|లక్ష[\\u0C00-\\u0C7F]*|రూపాయ[\\u0C00-\\u0C7F]*)|(?:रु\\.?|రూ\\.?)\\s*\\p{Nd}+`;

/** Used by the reader that works without a model. */
export const TOPIC = {
  goal: `(?:web ?site|site|app|store|shop|logo|portal|वेबसाइट|साइट|ऐप|दुकान|వెబ్‌?సైట్|యాప్|లోగో)[\\p{L}\\p{M}]*.{0,60}(?:cha+hiye?|banwa\\w*|bana(?:na|ni|do| do| dijiye|o)|ka+vali|cheyinchali|cheyali|cheyyali|चाहिए|बनवा[\\u0900-\\u097F]*|बनाना|बनानी|కావాలి|చేయాలి|చేయించాలి)`,
  pages: `(?:\\p{Nd}+|${HI_NUM}|${TE_NUM}|${NATIVE_NUM})[ -]?(?:pages?|पेज|पन्ने|${stem("పేజీ")})`,
  features: `(?:फॉर्म|फ़ॉर्म|पेमेंट|गैलरी|बुकिंग|ब्लॉग|${stem("ఫారం|ఫామ్|పేమెంట్|గ్యాలరీ|బుకింగ్|బ్లాగ్")})`,
  content: `(?:photos?|images?|logo|text|content|matter|फोटो|फ़ोटो|लोगो|कंटेंट|${stem("ఫోటో|లోగో|కంటెంట్")}).{0,50}(?:bhej\\w*|de? ?(?:dunga|dungi|denge|doonga)|dunga|denge|pamp\\w*|istha\\w*|istanu|भेज[\\u0900-\\u097F]*|दूंगा|दूँगा|देंगे|${stem("పంపిస్తా|పంపుతా|ఇస్తా")})`,
  budget: `बजट|${stem("బడ్జెట్")}`,
  acceptance: `check kar(?:ke|ne ke baad)|(?:approve|final) kar\\w*|chusi (?:ok|approve|final)\\w*|approve chest\\w*|चेक करके|अप्रूव|फाइनल करूं?गा|${stem("అప్రూవ్")}|చూసి ఓకే`,
  deadline: "(?:se )?pa?eh?le|mundu|lopu|loga+|se pahle|से पहले|के पहले|ముందు|లోపు|లోగా|నాటికి",
} as const;
export const TIME_HINT = "tak|andar|mein|me|cha+hiye?|lopu|loga+|lo|kalla|varaku|ka+vali|तक|अंदर|में|चाहिए|లోపు|లోగా|కల్లా|కావాలి|లో";
