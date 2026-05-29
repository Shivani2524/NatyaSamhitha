"""
Generate a professional PDF from deployment_requirements.md
Uses markdown → HTML → WeasyPrint PDF pipeline.
"""

import markdown
from weasyprint import HTML
from pathlib import Path

SCRIPT_DIR = Path(__file__).parent
MD_FILE = SCRIPT_DIR / "deployment_requirements.md"
PDF_FILE = SCRIPT_DIR / "Natya_Samhita_Deployment_Requirements.pdf"

CSS = """
@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500;600;700;800;900&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400&family=JetBrains+Mono:wght@400;500&display=swap');

@page {
    size: A4;
    margin: 25mm 20mm 25mm 20mm;

    @top-center {
        content: "NATYA SAMHITA  •  नाट्यसंहिता  •  DEPLOYMENT SYSTEM REQUIREMENTS";
        font-family: 'Cinzel', serif;
        font-size: 7.5pt;
        font-weight: 600;
        color: #854d0e;
        border-bottom: 0.5pt solid #e7e5e4;
        padding-bottom: 4mm;
        letter-spacing: 1.5px;
    }
    @bottom-center {
        content: "Page " counter(page) " of " counter(pages);
        font-family: 'Cinzel', serif;
        font-size: 8pt;
        font-weight: 500;
        color: #78716c;
        letter-spacing: 1px;
    }
    @bottom-right {
        content: "CONFIDENTIAL";
        font-family: 'Cinzel', serif;
        font-size: 7pt;
        font-weight: 600;
        color: #a8a29e;
        letter-spacing: 1px;
    }
}

@page :first {
    @top-center { content: none; }
}

* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: 'Lora', Georgia, serif;
    font-size: 10.5pt;
    line-height: 1.6;
    color: #1c1917;
    max-width: 100%;
}

/* Headings */
h1 {
    font-family: 'Cinzel', serif;
    font-size: 21pt;
    font-weight: 700;
    color: #120202;
    margin-bottom: 6mm;
    padding-bottom: 3mm;
    border-bottom: 2.5pt solid #b8860b;
    page-break-after: avoid;
    letter-spacing: 0.5px;
}

h2 {
    font-family: 'Cormorant Garamond', serif;
    font-size: 16.5pt;
    font-weight: 700;
    color: #854d0e;
    margin-top: 10mm;
    margin-bottom: 4mm;
    padding-bottom: 2mm;
    border-bottom: 1pt solid #fef08a;
    page-break-after: avoid;
}

h3 {
    font-family: 'Cormorant Garamond', serif;
    font-size: 13.5pt;
    font-weight: 600;
    color: #120202;
    margin-top: 7mm;
    margin-bottom: 3mm;
    page-break-after: avoid;
}

h4 {
    font-family: 'Cormorant Garamond', serif;
    font-size: 11.5pt;
    font-weight: 600;
    color: #44403c;
    margin-top: 5mm;
    margin-bottom: 2mm;
    page-break-after: avoid;
}

/* Paragraphs and text */
p {
    margin-bottom: 3.5mm;
    text-align: justify;
    orphans: 3;
    widows: 3;
}

strong {
    font-weight: 600;
    color: #120202;
}

/* Lists */
ul, ol {
    margin-left: 6mm;
    margin-bottom: 3.5mm;
}

li {
    margin-bottom: 1.5mm;
}

/* Tables */
table {
    width: 100%;
    border-collapse: collapse;
    margin: 4mm 0 5mm 0;
    font-size: 9pt;
    page-break-inside: auto;
}

thead {
    display: table-header-group;
}

tr {
    page-break-inside: avoid;
}

th {
    background-color: #120202;
    color: #ffd700;
    font-family: 'Cinzel', serif;
    font-weight: 600;
    text-align: left;
    padding: 2.5mm 3mm;
    border: 0.5pt solid #b8860b;
    font-size: 8.5pt;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

td {
    padding: 2mm 3mm;
    border: 0.5pt solid #e7e5e4;
    vertical-align: top;
    font-family: 'Lora', Georgia, serif;
}

tr:nth-child(even) td {
    background-color: #fafaf9;
}

tr:hover td {
    background-color: #fffbeb;
}

/* Code */
code {
    font-family: 'JetBrains Mono', monospace;
    font-size: 8.5pt;
    background-color: #fafaf9;
    padding: 0.5mm 1.5mm;
    border-radius: 1mm;
    color: #991b1b;
    border: 0.3pt solid #e7e5e4;
}

pre {
    background-color: #1c1917;
    color: #f5f5f4;
    padding: 4mm;
    border-radius: 2mm;
    margin: 3mm 0 5mm 0;
    overflow-x: auto;
    font-size: 8.5pt;
    line-height: 1.5;
    page-break-inside: avoid;
    border-left: 3pt solid #b8860b;
}

pre code {
    background: none;
    padding: 0;
    border: none;
    color: #f5f5f4;
    font-size: 8.5pt;
}

/* Blockquotes — used for GitHub-style alerts */
blockquote {
    margin: 4mm 0;
    padding: 3.5mm 4.5mm;
    border-radius: 2mm;
    page-break-inside: avoid;
    font-size: 9.5pt;
    font-family: 'Lora', Georgia, serif;
    background-color: #fafaf9;
    border-left: 3pt solid #b8860b;
    color: #44403c;
}

/* Horizontal rules */
hr {
    border: none;
    border-top: 1pt solid #e7e5e4;
    margin: 6mm 0;
}

/* Mermaid diagrams won't render in PDF — hide them */
.mermaid, pre.mermaid {
    display: none;
}

/* Links */
a {
    color: #b8860b;
    text-decoration: none;
}

/* Page break helpers */
.page-break {
    page-break-before: always;
}
"""


def convert_md_to_pdf():
    """Read the markdown file, convert to HTML, and generate PDF."""
    md_text = MD_FILE.read_text(encoding="utf-8")

    # Convert Markdown to HTML
    extensions = [
        "tables",
        "fenced_code",
        "codehilite",
        "toc",
        "sane_lists",
        "smarty",
    ]
    extension_configs = {
        "codehilite": {"css_class": "highlight", "guess_lang": False},
        "toc": {"permalink": False},
    }

    html_body = markdown.markdown(
        md_text,
        extensions=extensions,
        extension_configs=extension_configs,
    )

    # Post-process: convert GitHub-style alerts to styled blockquotes
    import re
    # Handle [!NOTE], [!IMPORTANT], [!WARNING], [!CAUTION], [!TIP]
    alert_styles = {
        "NOTE": ("ℹ️ Note", "#fafaf9", "#b8860b", "#44403c"),
        "TIP": ("💡 Tip", "#fffdeb", "#eab308", "#854d0e"),
        "IMPORTANT": ("⚠️ Important", "#fffbeb", "#d97706", "#78350f"),
        "WARNING": ("⚠️ Warning", "#fff7ed", "#f97316", "#9a3412"),
        "CAUTION": ("🔴 Caution", "#fef2f2", "#ef4444", "#991b1b"),
    }

    for alert_type, (label, bg, border, text_color) in alert_styles.items():
        pattern = rf'<blockquote>\s*<p>\[!{alert_type}\]'
        replacement = (
            f'<blockquote style="background-color: {bg}; '
            f'border-left: 3pt solid {border}; color: {text_color}; font-family: \'Lora\', Georgia, serif;">'
            f'<p><strong>{label}:</strong>'
        )
        html_body = re.sub(pattern, replacement, html_body)

    # Remove mermaid code blocks (they can't render in static PDF)
    html_body = re.sub(
        r'<pre><code class="language-mermaid">.*?</code></pre>',
        '<p style="color: #6b7280; font-style: italic; text-align: center; '
        'padding: 4mm; background: #f8fafc; border: 0.5pt dashed #d1d5db; '
        'border-radius: 2mm;">'
        '[ Architecture diagram — refer to the Markdown source for the interactive Mermaid diagram ]</p>',
        html_body,
        flags=re.DOTALL,
    )

    # Build full HTML document
    full_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Natya Samhita — Deployment System Requirements</title>
    <style>{CSS}</style>
</head>
<body>
{html_body}
</body>
</html>"""

    # Generate PDF
    doc = HTML(string=full_html)
    doc.write_pdf(str(PDF_FILE))
    print(f"✅ PDF generated: {PDF_FILE}")
    print(f"   File size: {PDF_FILE.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    convert_md_to_pdf()
