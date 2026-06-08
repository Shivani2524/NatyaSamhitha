/**
 * parseAIResponse — Converts the raw AI explanation text into clean,
 * well-structured HTML for the results page.
 *
 * Handles: paragraphs, bold headers, bullet lists, Devanagari shloka blocks,
 * italic terms, and the ---RELATED--- section.
 */
export function parseAIResponse(raw: string): string {
  if (!raw) return "";

  // 0. Strip ALL HTML tags from raw AI output — the AI must never emit HTML.
  //    This is a hard safety net: <br/>, <br>, or any stray tag is removed here
  //    before any further processing. Rendering is handled exclusively by this parser.
  let processed = raw.replace(/<[^>]+>/g, "");

  // 1. Strip structural emojis
  processed = processed.replace(
    /[\u{1F300}-\u{1F9FF}]|[\u{2700}-\u{27BF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]|[\u{2600}-\u{26FF}]|[\u{1F1E6}-\u{1F1FF}]|💫|🌠|✨|📜|🪷|✦|🤲|🌀|📚/gu,
    ""
  );

  // 1b. Safety-net: strip any residual "Not Available" sloka blocks
  //     Handles cases where the LLM still outputs "Not Available" under the SLOKA heading
  processed = processed.replace(
    /\*\*\s*(?:SHLOKA\s*REFERENCE|SLOKA)\s*\*\*\s*\n+\s*Not\s+Available[.\s]*/gi,
    ""
  );
  // Also strip standalone "Not Available" lines that follow a SLOKA heading detected as # or **
  processed = processed.replace(
    /^#{1,3}\s*(?:SHLOKA\s*REFERENCE|SLOKA)\s*\n+\s*Not\s+Available[.\s]*/gim,
    ""
  );

  // 2. Split off the ---RELATED--- section
  const relatedSplit = processed.split(/---RELATED---/i);
  let mainContent = relatedSplit[0].trim();
  const relatedContent = relatedSplit[1]?.trim() || "";

  // 3. Normalize line endings
  mainContent = mainContent.replace(/\r\n/g, "\n");

  // 3a. Ensure headings are always separated into their own distinct blocks.
  //     If a line is strictly a bold heading (**Heading**) or markdown heading (# Heading),
  //     we add blank lines before and after it. This prevents the heading from being
  //     grouped in the same block as an adjacent markdown table or bullet list.
  {
    const lines = mainContent.split("\n");
    const normalizedLines: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();
      
      const isBoldHeading = /^\*\*[^*]+?\*\*$/.test(trimmedLine);
      const isMdHeading = /^#{1,6}\s+.+$/.test(trimmedLine);
      
      if (isBoldHeading || isMdHeading) {
        if (normalizedLines.length > 0 && normalizedLines[normalizedLines.length - 1] !== "") {
          normalizedLines.push("");
        }
        normalizedLines.push(line);
        if (i < lines.length - 1 && lines[i + 1].trim() !== "") {
          normalizedLines.push("");
        }
      } else {
        normalizedLines.push(line);
      }
    }
    mainContent = normalizedLines.join("\n");
  }

  // 3b. Consolidate markdown table rows that may be separated by blank lines.
  //     LLMs often insert blank lines between table rows which breaks the block
  //     splitter below. We collapse those gaps so the table stays as one block.
  {
    let prev = "";
    while (prev !== mainContent) {
      prev = mainContent;
      // Collapse blank lines between two pipe-delimited rows
      mainContent = mainContent.replace(
        /(\|[^\n]*\|[ \t]*)\n[ \t]*\n+([ \t]*\|)/g,
        "$1\n$2"
      );
    }
  }

  // 3c. Split inline numbered items onto separate lines.
  //     LLMs sometimes output "1. Term: desc. 2. Term: desc." as a single run-on line.
  //     We detect patterns like " 2. " or " 3. " mid-sentence and insert a newline before them.
  mainContent = mainContent.replace(/([.!?])\s+(\d{1,2})\.\s+/g, (match, punct, num) => {
    // Don't split if it looks like a citation (e.g. "verse 2. of chapter")
    return `${punct}\n${num}. `;
  });

  // 4. Process the main content block-by-block
  //    Split on double-newline to get logical blocks (paragraphs, lists, headings)
  const blocks = mainContent.split(/\n{2,}/);
  let html = "";

  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;

    // Check if the entire block is a markdown table (lines with | separators)
    const lines = trimmed.split("\n").map((l) => l.trim());
    const isTable = lines.length >= 3 &&
      lines[0].includes("|") &&
      /^[\s|:\-]+$/.test(lines[1]) &&
      lines.slice(2).every((l) => l.includes("|"));

    if (isTable) {
      // Parse and render as a styled comparison table
      html += '<div class="comparison-table-wrapper">';
      html += '<table class="comparison-table">';

      // Header row
      let headerCells = splitTableCells(lines[0]).map(c => c.trim());
      if (headerCells[0] === "") headerCells.shift();
      if (headerCells[headerCells.length - 1] === "") headerCells.pop();

      html += "<thead><tr>";
      for (const cell of headerCells) {
        html += `<th>${inlineFormat(cell)}</th>`;
      }
      html += "</tr></thead>";

      // Body rows (skip the separator line at index 1)
      html += "<tbody>";
      for (let ri = 2; ri < lines.length; ri++) {
        let cells = splitTableCells(lines[ri]).map(c => c.trim());
        if (cells[0] === "") cells.shift();
        if (cells[cells.length - 1] === "") cells.pop();

        html += "<tr>";
        for (let ci = 0; ci < cells.length; ci++) {
          if (ci === 0) {
            // First column (Aspect) gets a label style
            html += `<td class="aspect-cell">${inlineFormat(cells[ci])}</td>`;
          } else {
            html += `<td>${inlineFormat(cells[ci])}</td>`;
          }
        }
        html += "</tr>";
      }
      html += "</tbody></table></div>";
      continue;
    }

    // Check if the entire block is a list (all lines start with - or *)
    const isAllList = lines.every((l) => /^[-*•]\s/.test(l));

    if (isAllList) {
      // Render as a bullet list
      html += "<ul>";
      for (const line of lines) {
        const content = line.replace(/^[-*•]\s+/, "");
        html += `<li>${inlineFormat(content)}</li>`;
      }
      html += "</ul>";
      continue;
    }

    // Check if the entire block is a numbered list (all lines start with N. or N))
    const isAllNumbered = lines.length > 0 && lines.every((l) => /^\d{1,2}[.)\s]\s*\S/.test(l));

    if (isAllNumbered) {
      // Render as an ordered list; split "TERM: description" into heading + body
      html += '<ol class="key-points-list">';
      for (const line of lines) {
        // Strip leading number marker (e.g. "1. ", "2) ")
        const content = line.replace(/^\d{1,2}[.)\s]\s*/, "").trim();
        // If the line has a TERM in all-caps or **bold** followed by colon, split it
        const termMatch = content.match(/^(\*\*[^*]+\*\*|[A-ZĀĪŪṬḌṆŚṢ][A-ZĀĪŪṬḌṆŚṢA-Za-z\u0100-\u024F\u1E00-\u1EFF\s-]{0,40}?)\s*:\s*([\s\S]+)$/);

        if (termMatch) {
          const term = termMatch[1].replace(/^\*\*|\*\*$/g, "").trim();
          const desc = termMatch[2].trim();
          html += `<li><strong class="key-term">${inlineFormat(term)}</strong><span class="key-desc">${inlineFormat(desc)}</span></li>`;
        } else {
          html += `<li>${inlineFormat(content)}</li>`;
        }
      }
      html += "</ol>";
      continue;
    }

    // Determine if this block is a Sloka block
    const cleanBlockText = trimmed.replace(/^([#*_\s]+)/, "").trim();
    const isSlokaBlock = 
      /^(?:SHLOKA\s*REFERENCE|REFERENCE|SHLOKA|SLOKA|SOURCE|ORIGIN)\b/i.test(cleanBlockText) ||
      /[\u0900-\u097F]/.test(trimmed);

    if (isSlokaBlock) {
      const lowerTrimmed = trimmed.toLowerCase();
      const shouldOmit = 
        lowerTrimmed.includes("not available") ||
        lowerTrimmed.includes("no specific") ||
        lowerTrimmed.includes("not provided") ||
        lowerTrimmed.includes("is not mentioned") ||
        lowerTrimmed.includes("context does not") ||
        lowerTrimmed.includes("no shloka");

      if (shouldOmit) {
        continue;
      }

      // Process the lines of the sloka block
      const allLines = trimmed.split("\n").map(l => l.trim()).filter(Boolean);
      const devanagariLines: string[] = [];
      const iastLines: string[] = [];
      
      for (const line of allLines) {
        const cleanLine = line.replace(/^([#*_\s]+)/, "").replace(/([#*_\s]+)$/, "").trim();
        const isHeader = 
          line.startsWith("#") ||
          /^(?:SHLOKA\s*REFERENCE|REFERENCE|SHLOKA|SLOKA|SOURCE|ORIGIN)$/i.test(cleanLine);

        if (isHeader) {
          // Normalize heading to exactly "Sloka"
          const headingText = "Sloka";
          html += `<strong aria-label="${headingText}">${headingText}</strong>`;
          continue;
        }

        // Skip "Not Available" lines in sloka blocks
        if (/^not\s+available/i.test(cleanLine)) continue;

        // Smart mixed line splitter: if a line contains BOTH Devanagari and Latin characters, split them!
        const hasDev = /[\u0900-\u097F]/.test(line);
        const hasLat = /[a-zA-Z\u0100-\u024F\u1E00-\u1EFF]/.test(line);

        if (hasDev && hasLat) {
          const match = line.match(/[a-zA-Z\u0100-\u024F\u1E00-\u1EFF]/);
          if (match && match.index !== undefined && match.index > 0) {
            const transitionIdx = match.index;
            let devPart = line.substring(0, transitionIdx).trim();
            let iastPart = line.substring(transitionIdx).trim();

            devPart = devPart.replace(/[\s\-({[*\uff08\uff0d:]+$/, "").trim();
            iastPart = iastPart.replace(/^IAST\s*:\s*/i, "")
                               .replace(/^[)\s\]}\uff09\uff0d:]+/, "")
                               .replace(/[)\s\]}\uff09]+$/, "")
                               .trim();

            if (devPart) devanagariLines.push(devPart);
            if (iastPart) iastLines.push(iastPart);
            continue;
          }
        }

        // Normal separate lines case
        const iastMatch = line.match(/\bIAST\s*:\s*/i);
        if (iastMatch && iastMatch.index !== undefined && iastMatch.index > 0) {
          const devPart = line.substring(0, iastMatch.index).replace(/<br\s*\/?>\s*$/i, "").trim();
          const iastPart = line.substring(iastMatch.index + iastMatch[0].length).replace(/<br\s*\/?>\s*$/i, "").trim();
          if (devPart) devanagariLines.push(devPart);
          if (iastPart) iastLines.push(iastPart);
        } else {
          const stripped = line.replace(/^IAST\s*:\s*/i, "").replace(/<br\s*\/?>\s*$/i, "").trim();
          if (!stripped) continue;
          
          if (/[\u0900-\u097F]/.test(stripped)) {
            devanagariLines.push(stripped);
          } else {
            iastLines.push(stripped);
          }
        }
      }
      
      if (devanagariLines.length > 0 || iastLines.length > 0) {
        html += '<div class="sloka-block" lang="sa">';
        const sanskritOneLine = devanagariLines.join("<br/>").trim();
        const englishOneLine = iastLines.join("<br/>").trim();
        
        if (sanskritOneLine) {
          html += `<span class="sloka-devanagari">${sanskritOneLine}</span>`;
        }
        if (englishOneLine) {
          html += `<span class="sloka-iast">${englishOneLine}</span>`;
        }
        html += '</div>';
      }
      continue;
    }

    // Check for Markdown-style headings: # Heading, ## Heading, ### Heading
    // Also handle cases where AI might put '*' or '**' at the start
    const mdHeadingMatch = trimmed.match(/^([#*]{1,6})\s+(.+)$/);
    if (mdHeadingMatch) {
      const headingText = mdHeadingMatch[2].replace(/^[*:]+|[*:]+$/g, "").trim();
      html += `<strong>${headingText}</strong>`;
      continue;
    }

    // Check if it starts with a bold heading line: **Heading**
    const headingMatch = trimmed.match(/^\*\*\s*(.+?)\s*\*\*/);
    if (headingMatch) {
      const headingText = headingMatch[1];
      html += `<strong aria-label="${headingText}">${headingText}</strong>`;

      // Anything after the heading line is body text
      const rest = trimmed.slice(headingMatch[0].length).trim();
      if (rest) {
        // The rest might be a list or paragraph
        const restLines = rest.split("\n").map((l) => l.trim()).filter(Boolean);
        const isRestList = restLines.every((l) => /^[-*•]\s/.test(l));

        if (isRestList) {
          html += "<ul>";
          for (const line of restLines) {
            const content = line.replace(/^[-*•]\s+/, "");
            html += `<li>${inlineFormat(content)}</li>`;
          }
          html += "</ul>";
        } else {
          html += `<p>${inlineFormat(rest.replace(/\n/g, " "))}</p>`;
        }
      }
      continue;
    }

    // Mixed block: may contain heading + list, or just a paragraph with embedded lists
    // Handle lines that are a mix of text and bullet items
    const mixedLines = trimmed.split("\n");
    let currentParagraph = "";
    let currentSloka = "";
    let inList = false;

    const flushText = () => {
      if (currentParagraph) {
        html += `<p>${inlineFormat(currentParagraph.trim())}</p>`;
        currentParagraph = "";
      }
    };
    const flushList = () => {
      if (inList) {
        html += "</ul>";
        inList = false;
      }
    };
    const flushSloka = () => {
      if (currentSloka) {
        const cleaned = currentSloka.replace(/<br\s*\/?>/gi, " ").trim();
        html += `<div class="sloka-block" lang="sa"><span class="sloka-devanagari" style="color: var(--gold-bright); font-size: 1.35rem; font-family: var(--font-sanskrit), serif; font-weight: 500;">${cleaned}</span></div>`;
        currentSloka = "";
      }
    };
    const flushAll = () => { flushText(); flushList(); flushSloka(); };

    for (const line of mixedLines) {
      const tLine = line.trim();
      if (!tLine) continue;

      if (/[\u0900-\u097F]/.test(tLine)) {
        // Separate Markdown/English prefixes from Devanagari
        const prefixMatch = tLine.match(/^([A-Za-z0-9#*:\s.,'"\[\]()-]+?)\s*([\u0900-\u097F].*)$/);
        flushText();
        flushList();
        
        if (prefixMatch) {
           const prefix = prefixMatch[1].trim();
           const sanskrit = prefixMatch[2].trim();
           
           if (prefix) {
             if (/^([#*]{1,6})\s+(.+)$/.test(prefix)) {
                 const headingText = prefix.replace(/^([#*]{1,6})\s+/, "").replace(/^[*:]+|[*:]+$/g, "").trim();
                 html += `<strong>${headingText}</strong>`;
             } else if (/^\*\*\s*(.+?)\s*\*\*$/.test(prefix)) {
                 const headingText = prefix.replace(/^\*\*\s*(.+?)\s*\*\*$/, "$1").replace(/^[*:]+|[*:]+$/g, "").trim();
                 html += `<strong>${headingText}</strong>`;
             } else {
                 html += `<p>${inlineFormat(prefix)}</p>`;
             }
           }
           currentSloka += (currentSloka ? "<br/>" : "") + sanskrit;
        } else {
           currentSloka += (currentSloka ? "<br/>" : "") + tLine;
        }
      } else if (/^[-*•]\s/.test(tLine)) {
        flushText();
        flushSloka();
        if (!inList) {
          html += "<ul>";
          inList = true;
        }
        const content = tLine.replace(/^[-*•]\s+/, "");
        html += `<li>${inlineFormat(content)}</li>`;
      } else if (/^([#*]{1,6})\s+(.+)$/.test(tLine)) {
        flushAll();
        const headingText = tLine.replace(/^([#*]{1,6})\s+/, "").replace(/^[*:]+|[*:]+$/g, "").trim();
        html += `<strong>${headingText}</strong>`;
      } else if (/^\*\*\s*(.+?)\s*\*\*$/.test(tLine)) {
        flushAll();
        const headingText = tLine.replace(/^\*\*\s*(.+?)\s*\*\*$/, "$1").replace(/^[*:]+|[*:]+$/g, "").trim();
        html += `<strong>${headingText}</strong>`;
      } else {
        flushList();
        flushSloka();
        currentParagraph += (currentParagraph ? " " : "") + tLine;
      }
    }
    flushAll();
  }

  // 5. Parse the related topics into clickable question links

  // 5. Parse the related topics into clickable question links
  const isNotAvailable = /requested information is not available in the provided knowledge base/i.test(mainContent);
  
  if (relatedContent && !isNotAvailable) {
    const questions = relatedContent
      .split("\n")
      .map((line) => line.replace(/^[-•*]\s*/, "").trim().replace(/^\[/, "").replace(/\]$/, "").trim())
      .filter((line) => line.length > 0);

    if (questions.length > 0) {
      html += '<div class="related-topics-separator"></div>';
      html += '<div class="related-topics">';
      html += '<strong aria-label="Relevant Topics">Relevant Topics</strong>';
      html += '<div class="related-questions">';
      questions.forEach((q) => {
        html += `<div class="next-suggestion" role="button" tabindex="0" data-topic="${q.replace(/"/g, "&quot;")}">${q}</div>`;
      });
      html += "</div></div>";
    }
  }

  return html;
}

/**
 * Apply inline formatting: bold → <strong>, italic *term* → <em>,
 * and "You might also explore" suggestions.
 */
function inlineFormat(text: string): string {
  // Strip out "IAST:" or "**IAST:**" anywhere it appears as a label
  let formatted = text.replace(/(?:\*+)?IAST:(?:\*+)?\s*/gi, "");
  // Bold: **text**
  formatted = formatted.replace(/\*\*\s*(.+?)\s*\*\*/g, "<strong>$1</strong>");
  // Italic: *text* (single asterisks)
  formatted = formatted.replace(/\*([^*]+)\*/g, '<em class="sanskrit-term">$1</em>');
  
  // Parse and format nested/regular custom tags [S|...] and [E|...]
  formatted = parseAndFormatTags(formatted);

  // "You might also explore" suggestions
  formatted = formatted.replace(
    /\*+You might also explore: "(.+?)"\*+/gi,
    '<div class="next-suggestion" role="button" tabindex="0" data-topic="$1">You might also explore: <em>"$1"</em></div>'
  );

  return formatted;
}

/**
 * Recursively flattens any nested [S|...] or [E|...] tags into their plain terms.
 * Used to clean the meanings of nested tags to prevent broken/nested HTML.
 */
function flattenTags(str: string): string {
  let prev = "";
  let current = str;
  while (current !== prev) {
    prev = current;
    current = current.replace(/\[\s*S\s*\|\s*([^|]+?)\s*\|[^\]]+?\]/g, "$1");
    current = current.replace(/\[\s*E\s*\|\s*([^|]+?)\s*\|[^\]]+?\]/g, "$1");
  }
  return current;
}

/**
 * Splits a string by '|' only at the top level (ignoring '|' inside nested brackets).
 */
function splitTopLevel(str: string): string[] {
  const parts: string[] = [];
  let current = "";
  let bracketCount = 0;
  
  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    if (char === "[") {
      bracketCount++;
      current += char;
    } else if (char === "]") {
      bracketCount--;
      current += char;
    } else if (char === "|" && bracketCount === 0) {
      parts.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts;
}

/**
 * Processes a single top-level custom tag (e.g. S|term|tag|meaning or E|term|meaning)
 * and turns it into a structured HTML tooltip, flattening any nested tags within its meaning.
 */
function processSingleTag(tagContent: string): string {
  const parts = splitTopLevel(tagContent);
  const type = parts[0]?.trim();
  
  if (type === "S" && parts.length >= 4) {
    const term = parts[1]?.trim() || "";
    const tag = parts[2]?.trim() || "";
    const rawMeaning = parts.slice(3).join("|");
    const meaning = flattenTags(rawMeaning).trim();
    const escapedMeaning = meaning.replace(/"/g, "&quot;");
    
    return `<span class="term-tooltip sanskrit" tabindex="0" aria-label="${escapedMeaning}" role="button">${term}<span class="tooltip-content"><strong class="tag">${tag}</strong><br/>${meaning}</span></span>`;
  } else if (type === "E" && parts.length >= 3) {
    const term = parts[1]?.trim() || "";
    const rawMeaning = parts.slice(2).join("|");
    const meaning = flattenTags(rawMeaning).trim();
    const escapedMeaning = meaning.replace(/"/g, "&quot;");
    
    return `<span class="term-tooltip english" tabindex="0" aria-label="${escapedMeaning}" role="button">${term}<span class="tooltip-content">${meaning}</span></span>`;
  }
  
  return `[${tagContent}]`;
}

/**
 * Scans the text to parse top-level [S|...] and [E|...] tags, correctly
 * handling any nested tags within them.
 */
function parseAndFormatTags(text: string): string {
  let result = "";
  let i = 0;
  
  while (i < text.length) {
    if (text[i] === "[" && (text[i+1] === "S" || text[i+1] === "E") && text[i+2] === "|") {
      let bracketCount = 1;
      let j = i + 3;
      while (j < text.length && bracketCount > 0) {
        if (text[j] === "[") {
          bracketCount++;
        } else if (text[j] === "]") {
          bracketCount--;
        }
        j++;
      }
      
      if (bracketCount === 0) {
        const tagContent = text.substring(i + 1, j - 1);
        result += processSingleTag(tagContent);
        i = j;
        continue;
      }
    }
    
    result += text[i];
    i++;
  }
  
  return result;
}

/**
 * Splits a markdown table row by pipes '|', but ignores any pipes
 * that are nested inside square brackets '[]' (such as custom tooltip tags).
 */
function splitTableCells(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let bracketCount = 0;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === "[") {
      bracketCount++;
      current += char;
    } else if (char === "]") {
      bracketCount--;
      current += char;
    } else if (char === "|" && bracketCount === 0) {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}
