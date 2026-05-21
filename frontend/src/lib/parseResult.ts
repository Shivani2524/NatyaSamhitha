/**
 * parseAIResponse — Converts the raw AI explanation text into clean,
 * well-structured HTML for the results page.
 *
 * Handles: paragraphs, bold headers, bullet lists, Devanagari shloka blocks,
 * italic terms, and the ---RELATED--- section.
 */
export function parseAIResponse(raw: string): string {
  if (!raw) return "";

  // 1. Strip structural emojis
  let processed = raw.replace(
    /[\u{1F300}-\u{1F9FF}]|[\u{2700}-\u{27BF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]|[\u{2600}-\u{26FF}]|[\u{1F1E6}-\u{1F1FF}]|💫|🌠|✨|📜|🪷|✦|🤲|🌀|📚/gu,
    ""
  );

  // 2. Split off the ---RELATED--- section
  const relatedSplit = processed.split(/---RELATED---/i);
  let mainContent = relatedSplit[0].trim();
  const relatedContent = relatedSplit[1]?.trim() || "";

  // 3. Normalize line endings
  mainContent = mainContent.replace(/\r\n/g, "\n");

  // 4. Process the main content block-by-block
  //    Split on double-newline to get logical blocks (paragraphs, lists, headings)
  const blocks = mainContent.split(/\n{2,}/);
  let html = "";

  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;

    // Check if the entire block is a list (all lines start with - or *)
    const lines = trimmed.split("\n").map((l) => l.trim());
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

    // Check for Devanagari shloka lines (contains Devanagari Unicode range)
    if (/[\u0900-\u097F]/.test(trimmed)) {
      // Split into individual lines, separate Devanagari from IAST
      const allLines = trimmed.split("\n").map(l => l.trim()).filter(Boolean);
      const devanagariLines: string[] = [];
      const iastLines: string[] = [];
      
      for (const line of allLines) {
        // Sometimes the LLM puts Devanagari and IAST on the same line like:
        // "सस्कृतम् IAST: samskrtam"
        const iastMatch = line.match(/\bIAST\s*:\s*/i);
        if (iastMatch && iastMatch.index !== undefined && iastMatch.index > 0) {
          const devPart = line.substring(0, iastMatch.index).trim();
          const iastPart = line.substring(iastMatch.index + iastMatch[0].length).trim();
          if (devPart) devanagariLines.push(devPart);
          if (iastPart) iastLines.push(iastPart);
        } else {
          // Normal case: they are on separate lines, or IAST: is at the very beginning
          const stripped = line.replace(/^IAST\s*:\s*/i, "").trim();
          if (!stripped) continue;
          
          if (/[\u0900-\u097F]/.test(stripped)) {
            devanagariLines.push(stripped);
          } else {
            iastLines.push(stripped);
          }
        }
      }
      
      // Render as a consistent shloka block: Devanagari first, then IAST below
      html += '<div class="sloka-block" lang="sa">';
      html += `<div class="sloka-devanagari">${devanagariLines.join("<br/>")}</div>`;
      if (iastLines.length > 0) {
        html += `<div class="sloka-iast">${iastLines.join("<br/>")}</div>`;
      }
      html += '</div>';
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
        html += `<div class="sloka-block" lang="sa">${currentSloka.trim()}</div>`;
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
  return (
    text
      // Strip out "IAST:" or "**IAST:**" anywhere it appears as a label
      .replace(/(?:\*+)?IAST:(?:\*+)?\s*/gi, "")
      // Bold: **text**
      .replace(/\*\*\s*(.+?)\s*\*\*/g, "<strong>$1</strong>")
      // Italic: *text* (single asterisks)
      .replace(/\*([^*]+)\*/g, '<em class="sanskrit-term">$1</em>')
      // Sanskrit Term: [S|term|brief tag|meaning]
      .replace(
        /\[\s*S\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^\]]+?)\s*\]/g,
        '<span class="term-tooltip sanskrit" tabindex="0" aria-label="$3" role="button">$1<span class="tooltip-content"><strong class="tag">$2</strong><br/>$3</span></span>'
      )
      // English Term: [E|term|meaning]
      .replace(
        /\[\s*E\s*\|\s*([^|]+?)\s*\|\s*([^\]]+?)\s*\]/g,
        '<span class="term-tooltip english" tabindex="0" aria-label="$2" role="button">$1<span class="tooltip-content">$2</span></span>'
      )
      // "You might also explore" suggestions
      .replace(
        /\*+You might also explore: "(.+?)"\*+/gi,
        '<div class="next-suggestion" role="button" tabindex="0" data-topic="$1">You might also explore: <em>"$1"</em></div>'
      )
  );
}
