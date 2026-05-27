/**
 * A highly accurate local Sanskrit Devanagari to IAST (International Alphabet of Sanskrit Transliteration) transliteration utility.
 */
export function devanagariToIast(text: string): string {
  if (!text) return "";
  
  const vowels: Record<string, string> = {
    'अ': 'a', 'आ': 'ā', 'इ': 'i', 'ई': 'ī', 'उ': 'u', 'ऊ': 'ū',
    'ऋ': 'ṛ', 'ॠ': 'ṝ', 'ऌ': 'ḷ', 'ॡ': 'ḹ', 'ए': 'e', 'ऐ': 'ai',
    'ओ': 'o', 'औ': 'au'
  };
  
  const matras: Record<string, string> = {
    'ा': 'ā', 'ि': 'i', 'ी': 'ī', 'ु': 'u', 'ू': 'ū',
    'ृ': 'ṛ', 'ॄ': 'ṝ', 'ॢ': 'ḷ', 'ॣ': 'ḹ', 'े': 'e', 'ै': 'ai',
    'ो': 'o', 'ौ': 'au'
  };
  
  const consonants: Record<string, string> = {
    'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ṅ',
    'च': 'c', 'छ': 'ch', 'ज': 'j', 'झ': 'jh', 'ञ': 'ñ',
    'ट': 'ṭ', 'ठ': 'ṭh', 'ड': 'ḍ', 'ढ': 'ḍh', 'ण': 'ṇ',
    'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
    'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
    'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
    'श': 'ś', 'ष': 'ṣ', 'स': 's', 'ह': 'h',
    'ळ': 'ḷ', 'क्ष': 'kṣ', 'त्र': 'tr', 'ज्ञ': 'jñ'
  };

  const specials: Record<string, string> = {
    'ं': 'ṃ',
    'ः': 'ḥ',
    'ँ': 'm̐',
    'ऽ': '\''
  };

  let result = "";
  let i = 0;
  
  while (i < text.length) {
    const char = text[i];
    
    if (consonants[char] !== undefined) {
      const consonant = consonants[char];
      const nextChar = text[i + 1];
      
      if (nextChar === '्') {
        result += consonant;
        i += 2;
      } else if (nextChar !== undefined && matras[nextChar] !== undefined) {
        result += consonant + matras[nextChar];
        i += 2;
      } else {
        result += consonant + 'a';
        i += 1;
      }
    } 
    else if (vowels[char] !== undefined) {
      result += vowels[char];
      i += 1;
    }
    else if (specials[char] !== undefined) {
      result += specials[char];
      i += 1;
    }
    else if (char === '्') {
      i += 1;
    }
    else {
      result += char;
      i += 1;
    }
  }
  
  return result;
}

/**
 * Checks if the fetched IAST contains mismatched academic footnotes, commentary,
 * or general non-transliterated text instead of the true Sanskrit verse.
 */
export function isMismatchedIast(iast: string, devanagari: string): boolean {
  if (!iast) return true;
  if (!devanagari) return false;
  
  const lowercase = iast.toLowerCase();
  
  const indicators = [
    "reads differently",
    "reads as",
    "not clear",
    "explains",
    "variant reading",
    "manuscript",
    "footnote",
    "ed. p.",
    "see oka",
    "jivananda",
    "sivarama",
    "tripathi",
    "subandhu",
    "vāsavadattā",
  ];

  for (const ind of indicators) {
    if (lowercase.includes(ind)) return true;
  }

  // Check for academic citation symbols or variants (e.g. "C.", "K.")
  if (/\b[A-Z]\b\./.test(iast)) return true; // C. or K.
  if (/\b[A-Z]\b\s*[\(]/.test(iast)) return true; // standalone capital before parenthesis

  // Word count mismatch check (e.g. commentary has far fewer or more words)
  const iastWords = iast.split(/\s+/).filter(w => w.length > 1).length;
  const devanagariWords = devanagari.split(/\s+/).filter(w => w.length > 1).length;
  
  if (Math.abs(iastWords - devanagariWords) > devanagariWords * 0.8 && iastWords > 3) {
    return true;
  }

  return false;
}
