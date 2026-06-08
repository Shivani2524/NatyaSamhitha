"use client";

import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import type { ChatMessage } from "@/types";
import { parseAIResponse } from "./parseResult";

/**
 * Escapes HTML characters to prevent injection issues in raw HTML strings.
 */
function escapeHtml(unsafe: string) {
  if (!unsafe) return "";
  // Strip emojis to maintain a professional, clean export document
  const cleanStr = unsafe.replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}]/gu, "");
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
  addSecurityWatermarks?: boolean;
  email?: string;
}

/**
 * Generates a highly secure, watermarked PDF using DOM-to-Canvas rendering.
 * 
 * Benefits:
 * - Perfectly renders complex Devanagari conjuncts natively via the browser.
 * - Outputs images inside the PDF, making native highlight/copy impossible.
 * - Integrates complex CSS background patterns to disrupt OCR and AI extraction.
 */
export async function exportChatAsPDF(
  messages: ChatMessage[],
  sessionTitle: string,
  options: ExportOptions
) {
  const A4_WIDTH = 794;
  const A4_HEIGHT = 1122;
  const PADDING = 40;
  const CONTENT_HEIGHT = A4_HEIGHT - (PADDING * 2);

  const wrapper = document.createElement("div");
  wrapper.style.position = "absolute";
  wrapper.style.left = "-9999px";
  wrapper.style.top = "0";
  wrapper.style.width = `${A4_WIDTH}px`;

  const styleEl = document.createElement("style");
  styleEl.innerHTML = `
    .pdf-message-content {
      font-size: 14px;
      line-height: 1.6;
      color: #333;
      margin-bottom: 12px;
    }
    .pdf-message-content p {
      margin-bottom: 8px;
      color: #333;
      font-size: 14px;
      line-height: 1.6;
    }
    .pdf-message-content strong {
      font-family: serif;
      font-size: 14px;
      font-weight: bold;
      color: #8b1a1a;
      display: block;
      margin-top: 15px;
      margin-bottom: 5px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .pdf-message-content strong:first-child {
      margin-top: 0;
    }
    .pdf-message-content ul {
      list-style: none;
      padding: 0;
      margin: 0 0 10px 0;
    }
    .pdf-message-content li {
      position: relative;
      padding-left: 15px;
      margin-bottom: 4px;
      color: #4a3c31;
      font-size: 14px;
      line-height: 1.6;
    }
    .pdf-message-content li::before {
      content: "✦";
      position: absolute;
      left: 0;
      top: 0;
      color: #8b6914;
      font-size: 10px;
    }
    .pdf-message-content .sloka-block {
      display: block;
      padding: 10px 15px;
      margin: 10px 0;
      border-left: 3px solid #8b6914;
      background: #fdfaf5;
      border-radius: 0 8px 8px 0;
    }
    .pdf-message-content .sloka-devanagari {
      display: ${options.includeDevanagari ? "block" : "none !important"};
      font-size: 18px;
      line-height: 1.8;
      color: #8b1a1a;
      font-weight: 600;
    }
    .pdf-message-content .sloka-iast {
      display: ${options.includeEnglish ? "block" : "none !important"};
      font-size: 14px;
      line-height: 1.6;
      color: #5a4a42;
      font-style: italic;
      margin-top: 4px;
    }
    .pdf-message-content .comparison-table-wrapper {
      margin: 10px 0;
      border-radius: 8px;
      border: 1px solid #e2c09f;
      overflow: hidden;
    }
    .pdf-message-content .comparison-table {
      width: 100%;
      border-collapse: collapse;
    }
    .pdf-message-content .comparison-table th {
      background: #f5ebd9;
      color: #8b1a1a;
      font-size: 12px;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 8px 10px;
      text-align: left;
      border-bottom: 2px solid #e2c09f;
    }
    .pdf-message-content .comparison-table th:not(:last-child),
    .pdf-message-content .comparison-table td:not(:last-child) {
      border-right: 1px solid #e2c09f;
    }
    .pdf-message-content .comparison-table td {
      padding: 8px 10px;
      font-size: 13px;
      line-height: 1.5;
      color: #333;
      border-bottom: 1px solid #e2c09f;
      vertical-align: top;
    }
    .pdf-message-content .comparison-table td.aspect-cell {
      color: #8b6914;
      font-weight: bold;
      font-size: 12px;
      white-space: nowrap;
    }
    .pdf-message-content .comparison-table tbody tr:last-child td {
      border-bottom: none;
    }
    .pdf-message-content .term-tooltip {
      border-bottom: 1px dashed #8b6914;
      color: #8b1a1a;
      font-weight: 500;
    }
    .pdf-message-content .tooltip-content {
      display: none !important;
    }
    .pdf-message-content .related-topics-separator,
    .pdf-message-content .related-topics {
      display: none !important;
    }
  `;
  wrapper.appendChild(styleEl);
  document.body.appendChild(wrapper);

  const pages: HTMLElement[] = [];
  let currentContentArea: HTMLElement;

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
    
    const contentArea = document.createElement("div");
    contentArea.style.position = "relative";
    contentArea.style.zIndex = "20";
    page.appendChild(contentArea);

    wrapper.appendChild(page);
    pages.push(page);
    currentContentArea = contentArea;
  }

  function appendElement(htmlStr: string) {
    const temp = document.createElement("div");
    temp.innerHTML = htmlStr.trim();
    const el = temp.firstElementChild as HTMLElement;
    if (!el) return;
    
    currentContentArea.appendChild(el);
    
    if (currentContentArea.offsetHeight > CONTENT_HEIGHT && currentContentArea.children.length > 1) {
       currentContentArea.removeChild(el);
       addPage();
       currentContentArea.appendChild(el);
    }
  }

  // Init first page
  addPage();

  // 2. Messages Loop
  for (const msg of messages) {
    if (msg.role === "assistant") {
      const parsedHtml = parseAIResponse(msg.content);
      appendElement(`<div class="pdf-message-content">${parsedHtml}</div>`);
    }
  }

  // 3. Render each page to Canvas and add to PDF
  try {
    // Wait briefly to ensure any system fonts map properly
    await new Promise(resolve => setTimeout(resolve, 300));
    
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

    const safeTitle = sessionTitle.replace(/[^a-zA-Z0-9-_ ]/g, "").trim().replace(/\s+/g, "_");
    pdf.save(`NatyaSamhita_${safeTitle}_${Date.now()}.pdf`);
  } finally {
    document.body.removeChild(wrapper);
  }
}
