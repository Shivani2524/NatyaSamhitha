"use client";

import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import type { ChatMessage } from "@/types";

/**
 * Escapes HTML characters to prevent injection issues in raw HTML strings.
 */
function escapeHtml(unsafe: string) {
  if (!unsafe) return "";
  return unsafe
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
  // 1. Create a hidden container for rendering
  const container = document.createElement("div");
  // A4 size is roughly 794px width at 96 DPI
  container.style.width = "794px";
  container.style.position = "absolute";
  container.style.left = "-9999px";
  container.style.top = "0";
  container.style.backgroundColor = "#fffDF7"; // var(--background) equivalent
  container.style.color = "#4a3c31";
  container.style.fontFamily = "system-ui, -apple-system, sans-serif";
  container.style.padding = "40px";
  
  // 2. Build the Document HTML
  const exportTimestamp = new Date().toLocaleString("en-IN", {
    dateStyle: "long",
    timeStyle: "short",
  });

  let html = `
    <div style="margin-bottom: 20px; border-bottom: 2px solid #b8860b; padding-bottom: 10px; position: relative; z-index: 20;">
      <h1 style="color: #8b1a1a; font-size: 24px; margin: 0 0 10px 0; font-family: serif;">Natya Samhitha — Chat Export</h1>
      <h2 style="color: #8b6914; font-size: 16px; margin: 0 0 5px 0;">${escapeHtml(sessionTitle)}</h2>
      <p style="color: #777; font-size: 12px; margin: 0;">Exported: ${exportTimestamp} | User: ${escapeHtml(options.email)}</p>
    </div>
  `;

  // Apply aggressive OCR-disrupting watermarks
  if (options.addSecurityWatermarks) {
     html += `
       <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; overflow: hidden; pointer-events: none; z-index: 10; opacity: 0.15; display: flex; flex-wrap: wrap; justify-content: center; align-content: flex-start; gap: 40px; padding: 20px;">
     `;
     // Dense repeating textual watermark
     for(let i = 0; i < 150; i++) {
        html += `<div style="transform: rotate(-35deg); font-size: 20px; font-weight: 800; color: #b8860b; white-space: nowrap;">NATYA SAMHITHA | ${escapeHtml(options.email)}</div>`;
     }
     html += `</div>`;
     
     // Anti-OCR grid noise (Thin intersecting lines overlaying the entire document)
     html += `<svg style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 15; opacity: 0.08;" xmlns="http://www.w3.org/2000/svg">`;
     for(let i = 0; i < 400; i++) {
        html += `<line x1="0" y1="${i*15}" x2="100%" y2="${i*15}" stroke="#8b1a1a" stroke-width="1"/>`;
        html += `<line x1="${i*15}" y1="0" x2="${i*15}" y2="100%" stroke="#8b1a1a" stroke-width="1"/>`;
     }
     html += `</svg>`;
  }

  // Messages Loop
  html += `<div style="position: relative; z-index: 20;">`;
  for (const msg of messages) {
    const isUser = msg.role === "user";
    const roleLabel = isUser ? "You" : "Natya Samhitha AI";
    const roleColor = isUser ? "#5a4a42" : "#8b1a1a";
    
    html += `
      <div style="margin-bottom: 20px; page-break-inside: avoid;">
        <div style="font-size: 13px; font-weight: bold; color: ${roleColor}; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.05em;">${roleLabel}</div>
        <div style="font-size: 14px; line-height: 1.6; color: #333;">${escapeHtml(msg.content).replace(/\n/g, '<br/>')}</div>
    `;

    // Sloka/Shloka Rendering
    if (msg.slokas && msg.slokas.length > 0) {
      for (const sloka of msg.slokas) {
        html += `<div style="margin-top: 15px; padding: 15px; border-radius: 8px; background-color: #fdfaf5; border: 1px solid #e2c09f; page-break-inside: avoid;">`;
        
        if (options.includeDevanagari && sloka.sanskrit) {
          html += `<div style="font-size: 18px; font-weight: 600; color: #8b1a1a; margin-bottom: 12px; line-height: 1.8;">${escapeHtml(sloka.sanskrit).replace(/\n/g, '<br/>')}</div>`;
        }
        
        if (options.includeEnglish) {
          if (sloka.shloka_iast) {
             html += `<div style="font-size: 14px; font-style: italic; color: #5a4a42; margin-bottom: 8px; line-height: 1.6;">${escapeHtml(sloka.shloka_iast).replace(/\n/g, '<br/>')}</div>`;
          }
          if (sloka.translation) {
             html += `<div style="font-size: 14px; color: #222; line-height: 1.6;"><b>Meaning:</b> ${escapeHtml(sloka.translation)}</div>`;
          }
        }
        
        html += `</div>`;
      }
    }
    html += `</div><div style="height: 1px; background-color: #e2c09f; margin: 20px 0; opacity: 0.5;"></div>`;
  }
  
  // Footer
  html += `
    <div style="font-size: 10px; color: #999; text-align: center; margin-top: 30px;">
      This document is a protected export from Natya Samhitha. Unauthorized reproduction or extraction is prohibited.
    </div>
  </div>`;
  
  container.innerHTML = html;
  document.body.appendChild(container);

  // 3. Render DOM to Canvas
  try {
    // Wait briefly to ensure any system fonts map properly
    await new Promise(resolve => setTimeout(resolve, 100));

    const canvas = await html2canvas(container, {
      scale: 2, // 2x scale for Retina-quality crispness
      useCORS: true,
      logging: false,
      backgroundColor: "#fffDF7"
    });

    // 4. Construct PDF from Canvas Chunks
    const pdf = new jsPDF("p", "mm", "a4");
    const imgData = canvas.toDataURL("image/jpeg", 0.95); // High quality JPEG compression
    const imgProps = pdf.getImageProperties(imgData);
    
    const pdfWidth = pdf.internal.pageSize.getWidth();
    // Calculate total height of the image on the PDF based on aspect ratio
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    const pageHeight = pdf.internal.pageSize.getHeight();

    let heightLeft = pdfHeight;
    let position = 0;

    // Add first page
    pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfHeight);
    heightLeft -= pageHeight;

    // Loop through remaining height, adding pages and shifting image position up
    while (heightLeft > 0) {
      position -= pageHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pageHeight;
    }

    // 5. Download the PDF
    const safeTitle = sessionTitle.replace(/[^a-zA-Z0-9-_ ]/g, "").trim().replace(/\s+/g, "_");
    pdf.save(`NatyaSamhitha_${safeTitle}_${Date.now()}.pdf`);
  } finally {
    // Ensure we clean up the hidden DOM node
    document.body.removeChild(container);
  }
}
