"use client";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import type { ChatMessage } from "@/types";
import { parseAIResponse } from "./parseResult";

/**
 * Strips all emojis, symbols, and pictographs from text for clean printing.
 */
function cleanEmojiAndSpecial(text: string): string {
  if (!text) return "";
  return text.replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Emoji_Component}\p{Emoji}]/gu, "").trim();
}

/**
 * Escapes HTML characters to prevent injection issues in raw HTML strings.
 */
function escapeHtml(unsafe: string) {
  if (!unsafe) return "";
  const cleanStr = cleanEmojiAndSpecial(unsafe);
  return cleanStr
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export interface ExportOptions {
  includeDevanagari: boolean;
  includeEnglish: boolean;
  addSecurityWatermarks: boolean;
  email: string;
}

/**
 * Generates a highly secure, watermarked PDF using DOM-to-Canvas rendering.
 */
export async function exportChatAsPDF(
  messages: ChatMessage[],
  sessionTitle: string,
  options: ExportOptions
) {
  const A4_WIDTH = 794;
  const A4_HEIGHT = 1122;
  const PADDING = 40;
  const FOOTER_HEIGHT = 40;
  const CONTENT_HEIGHT = A4_HEIGHT - (PADDING * 2) - FOOTER_HEIGHT;

  const wrapper = document.createElement("div");
  wrapper.style.position = "absolute";
  wrapper.style.left = "-9999px";
  wrapper.style.top = "0";
  wrapper.style.width = `${A4_WIDTH}px`;
  document.body.appendChild(wrapper);

  const pages: HTMLElement[] = [];
  let currentContentArea!: HTMLElement;

  function addPage() {
    const page = document.createElement("div");
    page.style.width = `${A4_WIDTH}px`;
    page.style.height = `${A4_HEIGHT}px`;
    page.style.backgroundColor = "#fffDF7";
    page.style.color = "#4a3c31";
    page.style.fontFamily = "system-ui, -apple-system, sans-serif";
    page.style.padding = `${PADDING}px`;
    page.style.boxSizing = "border-box";
    page.style.position = "relative";
    page.style.overflow = "hidden";
    
    if (options.addSecurityWatermarks) {
      const watermark = document.createElement("div");
      watermark.innerHTML = `
        <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; overflow: hidden; pointer-events: none; z-index: 10; opacity: 0.15; display: flex; flex-wrap: wrap; justify-content: center; align-content: flex-start; gap: 40px; padding: 20px;">
          ${Array(150).fill(0).map(() => `<div style="transform: rotate(-35deg); font-size: 20px; font-weight: 800; color: #b8860b; white-space: nowrap;">NATYA SAMHITA | ${escapeHtml(options.email)}</div>`).join('')}
        </div>
        <svg style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 15; opacity: 0.08;" xmlns="http://www.w3.org/2000/svg">
          ${Array(Math.ceil(A4_HEIGHT/15)).fill(0).map((_, i) => `<line x1="0" y1="${i*15}" x2="100%" y2="${i*15}" stroke="#8b1a1a" stroke-width="1"/>`).join('')}
          ${Array(Math.ceil(A4_WIDTH/15)).fill(0).map((_, i) => `<line x1="${i*15}" y1="0" x2="${i*15}" y2="100%" stroke="#8b1a1a" stroke-width="1"/>`).join('')}
        </svg>
      `;
      page.appendChild(watermark);
    }

    const contentArea = document.createElement("div");
    contentArea.style.position = "relative";
    contentArea.style.zIndex = "20";
    page.appendChild(contentArea);

    const footer = document.createElement("div");
    footer.style.position = "absolute";
    footer.style.bottom = `${PADDING}px`;
    footer.style.left = `${PADDING}px`;
    footer.style.right = `${PADDING}px`;
    footer.style.textAlign = "center";
    footer.style.fontSize = "10px";
    footer.style.color = "#999";
    footer.style.zIndex = "20";
    footer.innerHTML = `This document is a protected export from Natya Samhita. Unauthorized reproduction or extraction is prohibited.`;
    page.appendChild(footer);

    wrapper.appendChild(page);
    pages.push(page);
    currentContentArea = contentArea;
  }

  // Init first page
  addPage();

  // 1. Header
  const exportTimestamp = new Date().toLocaleString("en-IN", {
    dateStyle: "long",
    timeStyle: "short",
  } as Intl.DateTimeFormatOptions);
  
  const header = document.createElement("div");
  header.style.marginBottom = "20px";
  header.style.borderBottom = "2px solid #b8860b";
  header.style.paddingBottom = "10px";
  header.innerHTML = `
    <h1 style="color: #8b1a1a; font-size: 24px; margin: 0 0 10px 0; font-family: Georgia, serif;">Natya Samhita — Chat Export</h1>
    <h2 style="color: #8b6914; font-size: 16px; margin: 0 0 5px 0;">${escapeHtml(sessionTitle)}</h2>
    <p style="color: #777; font-size: 12px; margin: 0;">Exported: ${exportTimestamp} | User: ${escapeHtml(options.email)}</p>
  `;
  currentContentArea.appendChild(header);

  // 2. Messages Loop
  for (const msg of messages) {
    const isUser = msg.role === "user";
    const roleLabel = isUser ? "You" : "Natya Samhita AI";
    const roleColor = isUser ? "#5a4a42" : "#8b1a1a";
    
    // Append role label
    const label = document.createElement("div");
    label.textContent = cleanEmojiAndSpecial(roleLabel);
    label.style.fontSize = "13px";
    label.style.fontWeight = "bold";
    label.style.color = roleColor;
    label.style.marginBottom = "8px";
    label.style.marginTop = "16px";
    label.style.textTransform = "uppercase";
    label.style.letterSpacing = "0.05em";
    label.style.fontFamily = "system-ui, -apple-system, sans-serif";
    
    currentContentArea.appendChild(label);
    if (currentContentArea.offsetHeight > CONTENT_HEIGHT && currentContentArea.children.length > 1) {
      currentContentArea.removeChild(label);
      addPage();
      currentContentArea.appendChild(label);
    }

    if (isUser) {
      // User message is plain text - split into paragraphs
      const paragraphs = msg.content.split('\n\n').filter(p => p.trim() !== '');
      for (const p of paragraphs) {
        const sentences = p.split(/(?<=[.!?।॥])\s+/g).map(s => s.trim()).filter(Boolean);
        let currentP = document.createElement("p");
        currentP.style.fontSize = "14px";
        currentP.style.lineHeight = "1.6";
        currentP.style.color = "#333";
        currentP.style.marginBottom = "12px";
        currentP.style.fontFamily = "system-ui, -apple-system, sans-serif";
        currentContentArea.appendChild(currentP);

        for (const s of sentences) {
          const span = document.createElement("span");
          span.innerHTML = (currentP.innerHTML ? " " : "") + cleanEmojiAndSpecial(s);
          currentP.appendChild(span);

          if (currentContentArea.offsetHeight > CONTENT_HEIGHT) {
            if (currentP.childNodes.length > 1) {
              currentP.removeChild(span);
              addPage();
              currentP = document.createElement("p");
              currentP.style.fontSize = "14px";
              currentP.style.lineHeight = "1.6";
              currentP.style.color = "#333";
              currentP.style.marginBottom = "12px";
              currentP.style.fontFamily = "system-ui, -apple-system, sans-serif";
              currentContentArea.appendChild(currentP);
              
              span.innerHTML = cleanEmojiAndSpecial(s);
              currentP.appendChild(span);
            } else if (currentContentArea.children.length > 1) {
              currentContentArea.removeChild(currentP);
              addPage();
              currentContentArea.appendChild(currentP);
            }
          }
        }
      }
    } else {
      // Assistant message: parse using parseAIResponse and process structural elements
      const parsedHtml = parseAIResponse(msg.content);
      const temp = document.createElement("div");
      temp.innerHTML = parsedHtml;

      // Simplify and clean tooltips for static PDF export (avoids browser extension accessibility insertions and layout breakages)
      const tooltips = temp.querySelectorAll(".term-tooltip");
      tooltips.forEach((tooltip) => {
        const clone = tooltip.cloneNode(true) as HTMLElement;
        const content = clone.querySelector(".tooltip-content");
        if (content) {
          clone.removeChild(content);
        }
        const termHtml = clone.innerHTML;

        const simplified = document.createElement("span");
        simplified.innerHTML = termHtml;
        simplified.style.color = "#b86914"; // Beautiful gold/amber color for terms in PDF
        simplified.style.fontStyle = "italic";
        
        (tooltip.parentNode as Node | null)?.replaceChild(simplified, tooltip);
      });

      // Strip accessibility/interactive attributes that can trigger browser extensions (like WAVE) in PDF DOM
      temp.querySelectorAll("[role], [tabindex], [aria-label]").forEach((el) => {
        el.removeAttribute("role");
        el.removeAttribute("tabindex");
        el.removeAttribute("aria-label");
      });

      const children = Array.from(temp.children) as HTMLElement[];
      for (let idx = 0; idx < children.length; idx++) {
        const el = children[idx];
        const isFirstElement = idx === 0;

        if (el.tagName === "STRONG") {
          const heading = document.createElement("strong");
          heading.innerHTML = cleanEmojiAndSpecial(el.innerHTML);
          heading.style.display = "block";
          heading.style.fontFamily = "Georgia, serif";
          heading.style.fontSize = "15px";
          heading.style.letterSpacing = "0.08em";
          heading.style.textTransform = "uppercase";
          heading.style.color = "#8b1a1a";
          heading.style.marginTop = isFirstElement ? "0" : "20px";
          heading.style.marginBottom = "8px";
          heading.style.paddingTop = isFirstElement ? "0" : "10px";
          if (!isFirstElement) {
            heading.style.borderTop = "1px solid #e2c09f";
          }

          currentContentArea.appendChild(heading);
          if (currentContentArea.offsetHeight > CONTENT_HEIGHT && currentContentArea.children.length > 1) {
            currentContentArea.removeChild(heading);
            addPage();
            currentContentArea.appendChild(heading);
          }
        } else if (el.tagName === "P") {
          const pHtml = el.innerHTML;
          const sentences = pHtml.split(/(?<=[.!?।॥])\s+/g).map(s => s.trim()).filter(Boolean);
          let currentP = document.createElement("p");
          currentP.style.fontSize = "14px";
          currentP.style.lineHeight = "1.6";
          currentP.style.color = "#333";
          currentP.style.marginBottom = "12px";
          currentP.style.fontFamily = "system-ui, -apple-system, sans-serif";
          currentContentArea.appendChild(currentP);

          for (const s of sentences) {
            const span = document.createElement("span");
            span.innerHTML = (currentP.innerHTML ? " " : "") + cleanEmojiAndSpecial(s);
            currentP.appendChild(span);

            if (currentContentArea.offsetHeight > CONTENT_HEIGHT) {
              if (currentP.childNodes.length > 1) {
                currentP.removeChild(span);
                addPage();
                currentP = document.createElement("p");
                currentP.style.fontSize = "14px";
                currentP.style.lineHeight = "1.6";
                currentP.style.color = "#333";
                currentP.style.marginBottom = "12px";
                currentP.style.fontFamily = "system-ui, -apple-system, sans-serif";
                currentContentArea.appendChild(currentP);
                
                span.innerHTML = cleanEmojiAndSpecial(s);
                currentP.appendChild(span);
              } else if (currentContentArea.children.length > 1) {
                currentContentArea.removeChild(currentP);
                addPage();
                currentContentArea.appendChild(currentP);
              }
            }
          }
        } else if (el.tagName === "UL") {
          const items = Array.from(el.querySelectorAll("li"));
          let currentUl = document.createElement("ul");
          currentUl.style.listStyle = "none";
          currentUl.style.padding = "0";
          currentUl.style.margin = "0 0 12px 0";
          currentContentArea.appendChild(currentUl);

          for (const li of items) {
            const newLi = document.createElement("li");
            newLi.innerHTML = cleanEmojiAndSpecial(li.innerHTML);
            newLi.style.position = "relative";
            newLi.style.paddingLeft = "15px";
            newLi.style.marginBottom = "6px";
            newLi.style.fontSize = "14px";
            newLi.style.lineHeight = "1.6";
            newLi.style.color = "#4a3c31";
            newLi.style.fontFamily = "system-ui, -apple-system, sans-serif";

            const bullet = document.createElement("span");
            bullet.textContent = "✦";
            bullet.style.position = "absolute";
            bullet.style.left = "0";
            bullet.style.color = "#b8860b";
            bullet.style.fontSize = "10px";
            bullet.style.top = "2px";
            newLi.appendChild(bullet);

            currentUl.appendChild(newLi);

            if (currentContentArea.offsetHeight > CONTENT_HEIGHT) {
              if (currentUl.children.length > 1) {
                currentUl.removeChild(newLi);
                addPage();
                currentUl = document.createElement("ul");
                currentUl.style.listStyle = "none";
                currentUl.style.padding = "0";
                currentUl.style.margin = "0 0 12px 0";
                currentContentArea.appendChild(currentUl);
                currentUl.appendChild(newLi);
              } else if (currentContentArea.children.length > 1) {
                currentContentArea.removeChild(currentUl);
                addPage();
                currentContentArea.appendChild(currentUl);
              }
            }
          }
        } else if (el.classList.contains("sloka-block")) {
          const block = document.createElement("div");
          block.style.display = "block";
          block.style.padding = "12px 16px";
          block.style.margin = "10px 0";
          block.style.borderLeft = "3px solid #b8860b";
          block.style.backgroundColor = "#fdfaf5";
          block.style.borderRadius = "0 8px 8px 0";

          const devanagariEl = el.querySelector(".sloka-devanagari");
          const iastEl = el.querySelector(".sloka-iast");

          if (options.includeDevanagari && devanagariEl) {
            const dev = document.createElement("div");
            dev.innerHTML = cleanEmojiAndSpecial(devanagariEl.innerHTML);
            dev.style.fontFamily = "Georgia, serif";
            dev.style.fontSize = "18px";
            dev.style.lineHeight = "1.8";
            dev.style.color = "#8b1a1a";
            dev.style.fontWeight = "600";
            block.appendChild(dev);
          }

          if (options.includeEnglish && iastEl) {
            const iast = document.createElement("div");
            iast.innerHTML = cleanEmojiAndSpecial(iastEl.innerHTML);
            iast.style.fontFamily = "Georgia, serif";
            iast.style.fontSize = "13px";
            iast.style.lineHeight = "1.6";
            iast.style.color = "#5a4a42";
            iast.style.fontStyle = "italic";
            iast.style.marginTop = "4px";
            block.appendChild(iast);
          }

          // Append block only if it has children rendered
          if (block.children.length > 0) {
            currentContentArea.appendChild(block);
            if (currentContentArea.offsetHeight > CONTENT_HEIGHT && currentContentArea.children.length > 1) {
              currentContentArea.removeChild(block);
              addPage();
              currentContentArea.appendChild(block);
            }
          }
        } else if (el.classList.contains("related-topics")) {
          const topics = document.createElement("div");
          topics.style.marginTop = "16px";
          topics.style.paddingTop = "12px";
          topics.style.borderTop = "1px solid #e2c09f";

          const subTitle = el.querySelector("strong");
          if (subTitle) {
            const t = document.createElement("strong");
            t.textContent = cleanEmojiAndSpecial(subTitle.textContent || "");
            t.style.display = "block";
            t.style.fontFamily = "Georgia, serif";
            t.style.fontSize = "13px";
            t.style.color = "#8b1a1a";
            t.style.textTransform = "uppercase";
            t.style.letterSpacing = "0.08em";
            t.style.marginBottom = "6px";
            topics.appendChild(t);
          }

          const questions = Array.from(el.querySelectorAll(".next-suggestion"));
          for (const q of questions) {
            const item = document.createElement("div");
            item.textContent = cleanEmojiAndSpecial(q.textContent || "");
            item.style.fontSize = "13px";
            item.style.fontStyle = "italic";
            item.style.color = "#8b6914";
            item.style.marginTop = "4px";
            item.style.lineHeight = "1.4";
            topics.appendChild(item);
          }

          currentContentArea.appendChild(topics);
          if (currentContentArea.offsetHeight > CONTENT_HEIGHT && currentContentArea.children.length > 1) {
            currentContentArea.removeChild(topics);
            addPage();
            currentContentArea.appendChild(topics);
          }
        } else if (el.classList.contains("next-suggestion")) {
          const suggestion = document.createElement("div");
          suggestion.innerHTML = cleanEmojiAndSpecial(el.innerHTML);
          suggestion.style.fontSize = "13px";
          suggestion.style.fontStyle = "italic";
          suggestion.style.color = "#8b6914";
          suggestion.style.marginTop = "8px";
          suggestion.style.lineHeight = "1.5";

          currentContentArea.appendChild(suggestion);
          if (currentContentArea.offsetHeight > CONTENT_HEIGHT && currentContentArea.children.length > 1) {
            currentContentArea.removeChild(suggestion);
            addPage();
            currentContentArea.appendChild(suggestion);
          }
        } else {
          // Fallback element
          const fallback = el.cloneNode(true) as HTMLElement;
          currentContentArea.appendChild(fallback);
          if (currentContentArea.offsetHeight > CONTENT_HEIGHT && currentContentArea.children.length > 1) {
            currentContentArea.removeChild(fallback);
            addPage();
            currentContentArea.appendChild(fallback);
          }
        }
      }
    }

    // Add separator between messages
    const sep = document.createElement("div");
    sep.style.height = "1px";
    sep.style.backgroundColor = "#e2c09f";
    sep.style.margin = "20px 0";
    sep.style.opacity = "0.5";
    currentContentArea.appendChild(sep);
    if (currentContentArea.offsetHeight > CONTENT_HEIGHT && currentContentArea.children.length > 1) {
      currentContentArea.removeChild(sep);
      addPage();
      currentContentArea.appendChild(sep);
    }
  }

  // 3. Render each page to Canvas and add to PDF
  try {
    // Wait briefly to ensure any system fonts map properly
    await new Promise<void>(resolve => setTimeout(resolve, 300));
    
    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    for (let i = 0; i < pages.length; i++) {
      if (i > 0) pdf.addPage();
      
      const canvas = await html2canvas(pages[i], {
        scale: 2, // 2x scale for Retina-quality crispness
        useCORS: true,
        logging: false,
        backgroundColor: "#fffDF7"
      });
      
      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
    }

    const safeTitle = cleanEmojiAndSpecial(sessionTitle).replace(/[^a-zA-Z0-9-_ ]/g, "").trim().replace(/\s+/g, "_");
    pdf.save(`NatyaSamhita_${safeTitle}_${Date.now()}.pdf`);
  } finally {
    document.body.removeChild(wrapper);
  }
}

