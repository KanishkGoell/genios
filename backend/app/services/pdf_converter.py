"""PDF conversion agent for resume JSON to PDF."""

import json
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, HRFlowable, KeepInFrame
)
from reportlab.lib import colors
from reportlab.lib.units import inch

# Configuration
MAX_SUMMARY_CHARS = 420
MAX_EXP_BULLETS = 3
MAX_PRJ_BULLETS = 3
SECTION_GAP = 8      # vertical gap between sections
ITEM_GAP = 4         # gap between items (jobs/projects)


def ellipsize(text: str, max_chars: int) -> str:
    """Truncate text to max_chars with ellipsis if needed."""
    if not text: 
        return ""
    return text if len(text) <= max_chars else (text[: max(0, max_chars - 1 - 3)] + "...")


def json_to_pdf(input_file: str, output_file: str):
    """Convert resume JSON to PDF format."""
    with open(input_file, "r", encoding="utf-8") as f:
        data = json.load(f)

    content = data["content"]
    layout = data.get("layout", {})
    section_order = layout.get("section_order", ["header","summary","skills","experience","projects","education"])

    # Page setup
    doc = SimpleDocTemplate(
        output_file,
        pagesize=A4,
        topMargin=0.35 * inch,
        bottomMargin=0.5 * inch,
        leftMargin=0.55 * inch,
        rightMargin=0.55 * inch,
    )
    styles = getSampleStyleSheet()

    # Define styles
    header_style = ParagraphStyle("Header", fontSize=18, leading=21, spaceAfter=4, alignment=1, textColor=colors.black)
    subheader_style = ParagraphStyle("SubHeader", fontSize=9.5, leading=12, alignment=1, textColor=colors.grey)
    section_style = ParagraphStyle("Section", parent=styles["Heading2"], fontSize=11.5,
                                   textColor=colors.HexColor("#0b5394"), spaceBefore=SECTION_GAP, spaceAfter=4)
    normal_style = ParagraphStyle("Normal", fontSize=10, leading=12.5)
    bullet_style = ParagraphStyle("Bullet", fontSize=10, leading=12.5, leftIndent=12, bulletIndent=0)

    flows = []

    # Render functions
    def render_header():
        header = content["header"]
        flows.append(Paragraph(f"<b>{header['name']}</b>", header_style))
        flows.append(Paragraph(f"{header['location']} | {header['email']} | {header['phone']}", subheader_style))
        links = " | ".join([f"<a href='{link['url']}'>{link['label']}</a>" for link in header.get("links", [])])
        if links:
            flows.append(Paragraph(links, subheader_style))
        flows.append(HRFlowable(width="100%", thickness=1, color=colors.black, spaceBefore=6, spaceAfter=8))

    def render_summary():
        if content.get("summary"):
            flows.append(Paragraph("SUMMARY", section_style))
            flows.append(Paragraph(ellipsize(content["summary"], MAX_SUMMARY_CHARS), normal_style))

    def render_skills():
        skills_block = ", ".join(content.get("skills", {}).get("primary", []))
        if skills_block:
            flows.append(Paragraph("SKILLS", section_style))
            flows.append(Paragraph(skills_block, normal_style))

    def render_experience():
        exps = content.get("experience", [])
        if exps:
            flows.append(Paragraph("EXPERIENCE", section_style))
            for exp in exps:
                # Handle different date formats
                start_date = exp.get('start') or f"{exp.get('start_month', '')} {exp.get('start_year', '')}".strip()
                end_date = exp.get('end') or (
                    "Present" if exp.get('currently_working') 
                    else f"{exp.get('end_month', '')} {exp.get('end_year', '')}".strip()
                )
                title_line = f"<b>{exp['company']}</b> — {exp['role']} ({start_date} – {end_date}, {exp['location']})"
                flows.append(Paragraph(title_line, normal_style))
                for b in exp.get("bullets", [])[:MAX_EXP_BULLETS]:
                    flows.append(Paragraph(f"• {b}", bullet_style))
                flows.append(Spacer(1, ITEM_GAP))

    def render_projects():
        prjs = content.get("projects", [])
        if prjs:
            flows.append(Paragraph("PROJECTS", section_style))
            for prj in prjs:
                link = f" (<a href='{prj['link']}'>link</a>)" if prj.get("link") else ""
                flows.append(Paragraph(f"<b>{prj['name']}</b>{link}", normal_style))
                for b in prj.get("bullets", [])[:MAX_PRJ_BULLETS]:
                    flows.append(Paragraph(f"• {b}", bullet_style))
                flows.append(Spacer(1, ITEM_GAP))

    def render_education():
        edu_list = content.get("education", [])
        if edu_list:
            flows.append(Paragraph("EDUCATION", section_style))
            for edu in edu_list:
                # Handle different education date formats
                start_date = edu.get('start') or edu.get('start_year', '')
                end_date = edu.get('end') or edu.get('end_year', '')
                school_name = edu.get('school') or edu.get('school_name', '')
                flows.append(Paragraph(f"<b>{school_name}</b>, {edu['degree']} ({start_date} – {end_date})", normal_style))
                if edu.get("gpa"):
                    flows.append(Paragraph(f"GPA: {edu['gpa']}", normal_style))

    renderers = {
        "header": render_header,
        "summary": render_summary,
        "skills": render_skills,
        "experience": render_experience,
        "projects": render_projects,
        "education": render_education,
    }

    # Render sections in order
    for sec in section_order:
        if sec in renderers:
            renderers[sec]()

    # Force into one page
    kif = KeepInFrame(maxWidth=doc.width, maxHeight=doc.height, content=flows,
                      mergeSpace=True, hAlign='LEFT', vAlign='TOP', mode='truncate')

    doc.build([kif])
    print(f"[OK] PDF saved at {output_file}")


def generate_pdf_from_resume(resume_json: dict, user_name: str) -> str:
    """Generate PDF from resume JSON and return the filename."""
    try:
        # Create output directory if it doesn't exist
        output_dir = os.path.join(os.getcwd(), "output")
        os.makedirs(output_dir, exist_ok=True)
        
        # Create safe filename
        safe_name = "".join(c for c in user_name if c.isalnum() or c in (' ', '-', '_')).rstrip()
        safe_name = safe_name.replace(' ', '_')
        
        from datetime import datetime
        timestamp = datetime.utcnow().strftime('%Y%m%d_%H%M%S')
        
        # Create temporary JSON file
        json_filename = f"temp_resume_{safe_name}_{timestamp}.json"
        json_filepath = os.path.join(output_dir, json_filename)
        
        # Create PDF filename
        pdf_filename = f"resume_{safe_name}_{timestamp}.pdf"
        pdf_filepath = os.path.join(output_dir, pdf_filename)
        
        # Write JSON to temporary file
        with open(json_filepath, 'w', encoding='utf-8') as f:
            json.dump(resume_json, f, ensure_ascii=False, indent=2)
        
        # Convert to PDF
        json_to_pdf(json_filepath, pdf_filepath)
        
        # Clean up temporary JSON file
        if os.path.exists(json_filepath):
            os.remove(json_filepath)
        
        print(f"[PDF] Generated PDF: {pdf_filepath}")
        return pdf_filename
        
    except Exception as e:
        print(f"[PDF] Error generating PDF: {e}")
        return None


if __name__ == "__main__":
    input_file = "output/kanishk.json"
    output_file = "output/kanishk_resume.pdf"
    os.makedirs("output", exist_ok=True)
    json_to_pdf(input_file, output_file)