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

/**
 * Splits long single-line Sanskrit shlokas and transliterations into structured multi-line text blocks 
 * by cleanly breaking at traditional line endings (dandas "।", "॥", pipes "|", or slashes "/").
 */
export function formatShlokaText(text: string): string {
  if (!text) return "";
  
  let formatted = text;
  
  // Normalize and clean up existing newlines
  if (formatted.includes("\n")) {
    formatted = formatted
      .split("\n")
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .join("\n");
  } else {
    // Split at dandas (।, ॥), pipes (|), or slashes (/) while preserving them
    const parts = formatted.split(/([।॥|/]+\s*)/);
    const lines: string[] = [];
    let currentLine = "";
    
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part) continue;
      
      if (/[।॥|/]/.test(part)) {
        // Keep a normal space before appending the danda to process it uniformly later
        currentLine = currentLine.trimEnd() + " " + part.trim();
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        currentLine = "";
      } else {
        currentLine += part;
      }
    }
    
    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }
    
    formatted = lines.join("\n");
  }

  // Replace spaces before dandas, pipes, or slashes with a non-breaking space (Unicode \u00A0)
  // to prevent the browser from wrapping the punctuation marker to a new line.
  formatted = formatted.replace(/\s+([।॥|/])/g, "\u00A0$1");
  
  return formatted;
}

