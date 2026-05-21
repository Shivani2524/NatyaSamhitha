"use client";

import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import type { ChatMessage } from "@/types";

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
  addSecurityWatermarks: boolean;
  email: string;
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
  const FOOTER_HEIGHT = 40;
  const CONTENT_HEIGHT = A4_HEIGHT - (PADDING * 2) - FOOTER_HEIGHT;

  const wrapper = document.createElement("div");
  wrapper.style.position = "absolute";
  wrapper.style.left = "-9999px";
  wrapper.style.top = "0";
  wrapper.style.width = `${A4_WIDTH}px`;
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
    
    if (options.addSecurityWatermarks) {
      const watermark = document.createElement("div");
      watermark.innerHTML = `
        <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; overflow: hidden; pointer-events: none; z-index: 10; opacity: 0.15; display: flex; flex-wrap: wrap; justify-content: center; align-content: flex-start; gap: 40px; padding: 20px;">
          ${Array(150).fill(0).map(() => `<div style="transform: rotate(-35deg); font-size: 20px; font-weight: 800; color: #b8860b; white-space: nowrap;">NATYA SAMHITHA | ${escapeHtml(options.email)}</div>`).join('')}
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
    footer.innerHTML = `This document is a protected export from Natya Samhitha. Unauthorized reproduction or extraction is prohibited.`;
    page.appendChild(footer);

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

  // 1. Header
  const exportTimestamp = new Date().toLocaleString("en-IN", {
    dateStyle: "long",
    timeStyle: "short",
  });
  
  appendElement(`
    <div style="margin-bottom: 20px; border-bottom: 2px solid #b8860b; padding-bottom: 10px;">
      <h1 style="color: #8b1a1a; font-size: 24px; margin: 0 0 10px 0; font-family: serif;">Natya Samhitha — Chat Export</h1>
      <h2 style="color: #8b6914; font-size: 16px; margin: 0 0 5px 0;">${escapeHtml(sessionTitle)}</h2>
      <p style="color: #777; font-size: 12px; margin: 0;">Exported: ${exportTimestamp} | User: ${escapeHtml(options.email)}</p>
    </div>
  `);

  // 2. Messages Loop
  for (const msg of messages) {
    const isUser = msg.role === "user";
    const roleLabel = isUser ? "You" : "Natya Samhitha AI";
    const roleColor = isUser ? "#5a4a42" : "#8b1a1a";
    
    appendElement(`<div style="font-size: 13px; font-weight: bold; color: ${roleColor}; margin-bottom: 6px; margin-top: 10px; text-transform: uppercase; letter-spacing: 0.05em;">${roleLabel}</div>`);
    
    const paragraphs = msg.content.split('\n\n').filter(p => p.trim() !== '');
    for (const p of paragraphs) {
      appendElement(`<div style="font-size: 14px; line-height: 1.6; color: #333; margin-bottom: 12px;">${escapeHtml(p).replace(/\n/g, '<br/>')}</div>`);
    }

    if (msg.slokas && msg.slokas.length > 0) {
      for (const sloka of msg.slokas) {
        let slokaHtml = `<div style="margin-top: 10px; margin-bottom: 15px; padding: 15px; border-radius: 8px; background-color: #fdfaf5; border: 1px solid #e2c09f;">`;
        
        if (options.includeDevanagari && sloka.sanskrit) {
          slokaHtml += `<div style="font-size: 18px; font-weight: 600; color: #8b1a1a; margin-bottom: 12px; line-height: 1.8;">${escapeHtml(sloka.sanskrit).replace(/\n/g, '<br/>')}</div>`;
        }
        
        if (options.includeEnglish) {
          if (sloka.shloka_iast) {
             slokaHtml += `<div style="font-size: 14px; font-style: italic; color: #5a4a42; margin-bottom: 8px; line-height: 1.6;">${escapeHtml(sloka.shloka_iast).replace(/\n/g, '<br/>')}</div>`;
          }
          if (sloka.translation) {
             slokaHtml += `<div style="font-size: 14px; color: #222; line-height: 1.6;"><b>Meaning:</b> ${escapeHtml(sloka.translation)}</div>`;
          }
        }
        
        slokaHtml += `</div>`;
        appendElement(slokaHtml);
      }
    }
    
    appendElement(`<div style="height: 1px; background-color: #e2c09f; margin: 20px 0; opacity: 0.5;"></div>`);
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
    pdf.save(`NatyaSamhitha_${safeTitle}_${Date.now()}.pdf`);
  } finally {
    document.body.removeChild(wrapper);
  }
}

