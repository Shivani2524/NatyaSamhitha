"use client";

import { jsPDF } from "jspdf";
import type { ChatMessage } from "@/types";

/**
 * Generates a secure, watermarked PDF from chat messages.
 *
 * Security measures:
 * - Visible diagonal "NATYA SAMHITHA" watermarks across every page
 * - User-specific identifier watermark (email/id) at varied positions
 * - Timestamp watermark to trace export origin
 * - Thin intersecting lines to defeat AI watermark-removal
 */
export function exportChatAsPDF(
  messages: ChatMessage[],
  sessionTitle: string,
  userEmail?: string
) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const usableWidth = pageWidth - 2 * margin;
  const lineHeight = 6;
  let yPos = margin;

  const exportTimestamp = new Date().toLocaleString("en-IN", {
    dateStyle: "long",
    timeStyle: "short",
  });

  // ─── Helper: Add watermarks to the current page ───
  function addWatermarks() {
    doc.saveGraphicsState();

    // Large diagonal "NATYA SAMHITHA" watermark
    doc.setFontSize(52);
    doc.setTextColor(180, 130, 50);
    doc.setGState(new (doc as any).GState({ opacity: 0.06 }));

    // Rotate and place centered watermark
    const cx = pageWidth / 2;
    const cy = pageHeight / 2;
    doc.text("NATYA SAMHITHA", cx, cy, {
      angle: 35,
      align: "center",
    });

    // Smaller user-specific watermark (repeated at different positions)
    doc.setFontSize(8);
    doc.setGState(new (doc as any).GState({ opacity: 0.08 }));
    const userTag = userEmail || "natya-samhitha-export";

    // Place user tags at 5 varied positions per page
    const positions = [
      { x: margin + 10, y: 30, angle: 0 },
      { x: pageWidth - margin - 30, y: pageHeight - 25, angle: 0 },
      { x: pageWidth / 2, y: 20, angle: 0 },
      { x: margin + 5, y: pageHeight - 15, angle: 0 },
      { x: pageWidth - margin - 10, y: pageHeight / 2, angle: 90 },
    ];
    positions.forEach(({ x, y, angle }) => {
      doc.text(`${userTag} | ${exportTimestamp}`, x, y, { angle });
    });

    // Anti-removal intersecting thin lines
    doc.setDrawColor(139, 105, 20);
    doc.setLineWidth(0.15);
    doc.setGState(new (doc as any).GState({ opacity: 0.04 }));
    for (let i = 0; i < pageHeight + pageWidth; i += 40) {
      doc.line(0, i, i, 0);
    }

    doc.restoreGraphicsState();
  }

  // ─── Header ───
  addWatermarks();

  // Title block
  doc.setFontSize(18);
  doc.setTextColor(139, 26, 26);
  doc.text("Natya Samhitha — Chat Export", margin, yPos);
  yPos += 8;

  doc.setFontSize(11);
  doc.setTextColor(139, 105, 20);
  doc.text(sessionTitle, margin, yPos);
  yPos += 5;

  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text(`Exported: ${exportTimestamp}`, margin, yPos);
  if (userEmail) {
    doc.text(`User: ${userEmail}`, margin + usableWidth / 2, yPos);
  }
  yPos += 8;

  // Divider
  doc.setDrawColor(184, 134, 11);
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 8;

  // ─── Messages ───
  messages.forEach((msg) => {
    const isUser = msg.role === "user";

    // Role label
    doc.setFontSize(9);
    if (isUser) {
      doc.setTextColor(59, 5, 5);
    } else {
      doc.setTextColor(139, 26, 26);
    }
    const roleLabel = isUser ? "You" : "Natya Samhitha AI";
    doc.text(roleLabel, margin, yPos);
    yPos += 5;

    // Message content — word wrap
    doc.setFontSize(10);
    doc.setTextColor(30, 30, 30);
    const text = typeof msg.content === "string" ? msg.content : "[complex content]";
    const lines = doc.splitTextToSize(text, usableWidth);

    for (const line of lines) {
      if (yPos > pageHeight - margin - 10) {
        doc.addPage();
        addWatermarks();
        yPos = margin;
      }
      doc.text(line, margin, yPos);
      yPos += lineHeight;
    }

    yPos += 4; // Gap between messages

    // Thin separator
    doc.setDrawColor(220, 210, 190);
    doc.setLineWidth(0.2);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 6;
  });

  // ─── Footer on last page ───
  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.text(
    "This document is a protected export from Natya Samhitha. Unauthorized reproduction is prohibited.",
    margin,
    pageHeight - 8
  );

  // ─── Download ───
  const safeTitle = sessionTitle.replace(/[^a-zA-Z0-9-_ ]/g, "").trim().replace(/\s+/g, "_");
  doc.save(`NatyaSamhitha_${safeTitle}_${Date.now()}.pdf`);
}
