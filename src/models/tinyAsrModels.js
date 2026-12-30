// TinyASR, Telegram's on-device speech models (https://github.com/dkaraush/tinyasr, Apache-2.0).
// The app ships this list itself rather than through model-registry/: published catalogs are read
// with a schema that knows no "tinyasr" engine, and changing it would cut this build off from them.
//
// Each pack covers a few languages. Packs with no language the app offers (Amharic, Burmese,
// Cantonese, Khmer, Kurdish, Mongolian, Tajik, Tatar, Turkmen, Uzbek) are left out.
// The files and src/workers/tinyasr/tinyasr.wasm come from the same commit: update them together.
const FILES_URL =
  "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models";

// Needed beside every pack: speech detection, and language detection for "Auto-detect".
export const TINYASR_SHARED_FILES = [
  {
    name: "silero_vad.onnx",
    url: `${FILES_URL}/silero_vad.onnx.gz`,
    bytes: 1936861,
    sha256: "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13",
  },
  {
    name: "tinylid.bin",
    url: `${FILES_URL}/tinylid.bin.gz`,
    bytes: 3878012,
    sha256: "3c5a84e8ef21c8245f07a9fe1f3ea2c0bf1366b2a2db7ecc26668d491ecf8e79",
  },
];

const LANGUAGE_NAMES = {
  en: "English",
  es: "Spanish",
  it: "Italian",
  pt: "Portuguese",
  ru: "Russian",
  uk: "Ukrainian",
  fr: "French",
  de: "German",
  fa: "Persian",
  ar: "Arabic",
  be: "Belarusian",
  bg: "Bulgarian",
  sr: "Serbian",
  hr: "Croatian",
  bs: "Bosnian",
  sl: "Slovenian",
  mk: "Macedonian",
  bn: "Bengali",
  el: "Greek",
  gu: "Gujarati",
  pa: "Punjabi",
  si: "Sinhala",
  or: "Odia",
  as: "Assamese",
  he: "Hebrew",
  hi: "Hindi",
  mr: "Marathi",
  ur: "Urdu",
  hu: "Hungarian",
  fi: "Finnish",
  et: "Estonian",
  id: "Indonesian",
  ms: "Malay",
  ja: "Japanese",
  ka: "Georgian",
  hy: "Armenian",
  kk: "Kazakh",
  ky: "Kyrgyz",
  ko: "Korean",
  lt: "Lithuanian",
  lv: "Latvian",
  nl: "Dutch",
  sv: "Swedish",
  no: "Norwegian",
  da: "Danish",
  is: "Icelandic",
  af: "Afrikaans",
  pl: "Polish",
  cs: "Czech",
  sk: "Slovak",
  ro: "Romanian",
  sq: "Albanian",
  ta: "Tamil",
  te: "Telugu",
  kn: "Kannada",
  ml: "Malayalam",
  th: "Thai",
  lo: "Lao",
  tr: "Turkish",
  az: "Azerbaijani",
  vi: "Vietnamese",
  zh: "Chinese",
};

// [pack, languages, compressed bytes, SHA-256 of the compressed file]
const PACKS = [
  [
    "en-es-it-pt",
    ["en", "es", "it", "pt"],
    32201841,
    "7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20",
  ],
  [
    "en-ru-uk",
    ["en", "ru", "uk"],
    33400935,
    "5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53",
  ],
  [
    "fr-de",
    ["fr", "de"],
    32274593,
    "bad824503ae2250abab9004e36e863746e540209e01200a2294314e185a6b226",
  ],
  [
    "en-fa",
    ["en", "fa"],
    30111631,
    "026ec5da9f9eede7619f2c18e1fe2766a389dd6368f998572d2edc7cb9e36411",
  ],
  ["ar", ["ar"], 31288207, "5fe1ead077de58c3ad899b9ca8f25bf64797872ca8f8a380d41a8ed927e8cbb4"],
  ["be", ["be"], 36771925, "550c75a2e67f7d9a8f9a294a30d174ea3d4e6823035ce7905581f034c406f744"],
  [
    "bg-sr-hr-bs-sl-mk",
    ["bg", "sr", "hr", "bs", "sl", "mk"],
    36792926,
    "633afa5ce0d5f8395bf340c40d74135e8c688e9039d7a29b2f3793ceb1fe55a9",
  ],
  ["bn", ["bn"], 35834382, "acf676cdf33b97072f83224a5af7af105f1a4d86d7e448b6a4afc5d387cba791"],
  ["el", ["el"], 35845004, "d3f8672c1908d2bcc34c92ee33b32ea89deea0c0e94559b923d5b4a7f3cc2361"],
  ["fa", ["fa"], 35815700, "aaec798b1752cac92070a21f76ade1eb5773d118990345006f92891978a81514"],
  [
    "gu-bn-pa-si-or-as",
    ["gu", "bn", "pa", "si", "or", "as"],
    38290793,
    "5199fb8981ed019731d7baa1b078043607814b9c10ee76f0ef741a4583d9c83d",
  ],
  ["he", ["he"], 37799563, "dcda824d137c690816796803af6dfccaab82beb3a1d9387e446803b12aa2d365"],
  [
    "hi-mr-ur",
    ["hi", "mr", "ur"],
    31845599,
    "5f537351717b1770462a9d5b5c073e02a8f861b7610afcf517f7b7127cff3840",
  ],
  [
    "hu-fi-et",
    ["hu", "fi", "et"],
    37774766,
    "1a9748a89206e1dd0d34111d36e9c26e6ce81118da9258287601adcaaebca353",
  ],
  [
    "id-ms",
    ["id", "ms"],
    31307751,
    "6182c427226c7ac59e92690fb86cde8414eba8ecb41af1d048bfb19d0e552756",
  ],
  ["ja", ["ja"], 38764152, "a45ae9ceefd835f445129186d305162ee40a2c7603b2c8bd762e4a51cbb303d7"],
  [
    "ka-hy",
    ["ka", "hy"],
    36813389,
    "28977ea8f4dae34968e1bc8f717dc8c34773fdbad97e5991c4fa369e22e5d73b",
  ],
  [
    "kk-ky",
    ["kk", "ky"],
    37766871,
    "8cebf29c2f128fbbeed46a93681f47303dc80d0418a723671ba56fe2c2da1f06",
  ],
  ["ko", ["ko"], 37771646, "90628502ceb88b0d06f7d47a0d01f2a2c5be7ff5df940050c8a58837396a24f0"],
  [
    "lt-lv",
    ["lt", "lv"],
    36807639,
    "908d833e27a77289c20ff114b9567e45836d33eb7b79af037df649906b7d6991",
  ],
  [
    "nl-sv-no-da-is-af",
    ["nl", "sv", "no", "da", "is", "af"],
    38278216,
    "f3953e13b986071c11fc333ae6d9ca973fc0a67e9364fb5203e4ac7082e8d234",
  ],
  [
    "pl-cs-sk",
    ["pl", "cs", "sk"],
    31813790,
    "571550b959e5214de3d8426db75cf108eda63bb532795200c32f0838fbb91849",
  ],
  [
    "ro-sq",
    ["ro", "sq"],
    36809390,
    "3ded1e7a2330cf38ebabbf1521d90f91ab6f3c32fbf01be009910fc190546d91",
  ],
  [
    "ta-te-kn-ml",
    ["ta", "te", "kn", "ml"],
    38749394,
    "650a602c38c3472f0edc7aed79419fa059dc1b8887dc2e49e2333503add04853",
  ],
  [
    "th-lo",
    ["th", "lo"],
    36804890,
    "eb8454822468b5d6b84846cd51ad92b1714278d435cefb818f8b43de68916e5c",
  ],
  [
    "tr-az",
    ["tr", "az"],
    31313514,
    "84120b4649fa4d0d44888ef149d03cac9e4cdfd895d3dd17739f07cc63c85f67",
  ],
  ["vi", ["vi"], 36794081, "3181dd5e2382c447fb09e204b90dd43f5cf93d44dab32ee20bb2b162cee139bb"],
  ["zh", ["zh"], 37248441, "5c381dab6ed388ac485c957835e3fe0d67edaebf00c98163b0666dabab478eea"],
];

const sharedBytes = TINYASR_SHARED_FILES.reduce((total, file) => total + file.bytes, 0);

/** @type {Record<string, import("./ModelRegistry").ParakeetModelInfo>} */
export const TINYASR_MODELS = Object.fromEntries(
  PACKS.map(([pack, languages, bytes, sha256]) => {
    const expectedSizeBytes = bytes + sharedBytes;
    const sizeMb = Math.round(expectedSizeBytes / 1_000_000);
    const names = languages.map((code) => LANGUAGE_NAMES[code]).join(", ");
    return [
      `tinyasr-${pack}`,
      {
        name: `TinyASR ${languages.map((code) => code.toUpperCase()).join(" · ")}`,
        description: `Tiny model, low memory: ${names}`,
        size: `${sizeMb}MB`,
        sizeMb,
        expectedSizeBytes,
        language: languages.length === 1 ? languages[0] : "multilingual",
        supportedLanguages: languages,
        downloadUrl: `${FILES_URL}/${pack}.tzf.gz`,
        extractDir: `tinyasr-${pack}`,
        sha256,
        runtime: "offline",
        modelType: "tinyasr",
        organization: { id: "telegram", name: "Telegram" },
        license: "Apache-2.0",
        modelCardUrl: "https://huggingface.co/TelegramMessenger/TinyASR",
      },
    ];
  })
);
