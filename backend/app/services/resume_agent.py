# resume_agent.py

"""Resume generation agent."""

import os
import json
import math
from typing import List, Dict, Any, Optional, Tuple
from datetime import datetime
from collections import OrderedDict

import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware


from shared.models import (
    Profile, JD, GenerateRequest, Exemplar, IngestRequest
)
from shared.llm_client import ollama_embed, ollama_chat
from shared.utils import cosine, jaccard, jd_skill_hint

# Configuration
DATA_DIR = os.getenv("DATA_DIR", "data")
EXEMPLARS_PATH = os.path.join(DATA_DIR, "exemplars_store.json")
INDEX_PATH = os.path.join(DATA_DIR, "vector_index.npy")

os.makedirs(DATA_DIR, exist_ok=True)

# FastAPI app
app = FastAPI(title="Resume Agent")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Store:
    """Storage for exemplars and their embeddings."""

    def __init__(self):
        self.exemplars: List[Dict[str, Any]] = []
        self.embeddings: Optional[np.ndarray] = None

    def load(self):
        """Load exemplars and embeddings from disk."""
        if os.path.exists(EXEMPLARS_PATH):
            with open(EXEMPLARS_PATH, "r", encoding="utf-8") as f:
                self.exemplars = json.load(f)
        if os.path.exists(INDEX_PATH):
            self.embeddings = np.load(INDEX_PATH)

    def persist(self):
        """Save exemplars and embeddings to disk."""
        with open(EXEMPLARS_PATH, "w", encoding="utf-8") as f:
            json.dump(self.exemplars, f, ensure_ascii=False, indent=2)
        if self.embeddings is not None:
            np.save(INDEX_PATH, self.embeddings)


STORE = Store()
STORE.load()


async def rebuild_index():
    """Rebuild the vector index for exemplars."""
    corpus = [
        f"role:{e['role']} seniority:{e['seniority']} keywords:{' '.join(e.get('keywords', []))} industry:{e.get('industry','')} country:{e.get('country','')}"
        for e in STORE.exemplars
    ]
    if not corpus:
        STORE.embeddings = None
        STORE.persist()
        return
    STORE.embeddings = await ollama_embed(corpus)
    STORE.persist()


async def retrieve_exemplar(jd: JD, years_of_experience: int) -> Tuple[Dict[str,Any], float]:
    """Retrieve the best matching exemplar for a given JD and experience level."""
    if not STORE.exemplars:
        raise ValueError("No exemplars ingested yet.")

    # Build query
    seniority = (
        "student" if years_of_experience < 1 else
        "junior" if years_of_experience < 3 else
        "mid" if years_of_experience < 6 else
        "senior"
    )
    q = f"role:{jd.target_role or ''} seniority:{seniority} skills:{' '.join(jd_skill_hint(jd.jd_text))} industry:{jd.target_industry or ''} country:{jd.country or ''}"
    qv = (await ollama_embed([q]))[0]

    # Find best match using cosine similarity with year penalty
    best_idx, best_score = -1, -1.0
    for i, ex in enumerate(STORE.exemplars):
        if STORE.embeddings is None:
            continue
        if not (ex["years_min"] <= years_of_experience <= ex["years_max"]):
            penalty = 0.92
        else:
            penalty = 1.0
        s = cosine(qv, STORE.embeddings[i]) * penalty
        if s > best_score:
            best_idx, best_score = i, s

    return STORE.exemplars[best_idx], float(best_score)


async def rank_items(jd_text, items, text_fn, skills_fn):
    """Rank profile items (experience/projects) against JD."""
    if not items:
        return []

    jd_vec = (await ollama_embed([jd_text]))[0]
    item_texts = [text_fn(it) for it in items]
    item_vecs = await ollama_embed(item_texts)

    jd_skills = jd_skill_hint(jd_text)
    print(f"[RANK][DEBUG] jd_skills={jd_skills}")

    scores = []
    for i, it in enumerate(items):
        sem = cosine(jd_vec, item_vecs[i]) if isinstance(item_vecs, np.ndarray) and item_vecs.ndim == 2 else 0.0
        sk = jaccard(jd_skills, skills_fn(it))
        score = 0.6 * sem + 0.4 * sk
        print(f"[RANK][DEBUG] item={i} sem={sem:.3f} sk={sk:.3f} total={score:.3f} tech={skills_fn(it)}")
        scores.append((i, float(score)))

    scores.sort(key=lambda x: x[1], reverse=True)
    print("[RANK][DEBUG] order:", [(i, f"{s:.3f}") for i, s in scores])
    return scores


# LLM prompts for rewriting
SUMMARY_SYS = """
You are a precise resume editor. Craft concise, impact-focused text that matches the job description while staying truthful.
- Keep it crisp, measurable, and specific.
- Avoid fluff and repetition.
- Follow any length constraints strictly.
ONLY WRITE THE SUMMARY, NO COMMENTARY.
""".strip()

SUMMARY_USER_TMPL = """
JD (verbatim):\n{jd}\n\nCandidate profile skills: {skills}\nYears of experience: {yoe}\nTarget role: {role}\n
Write a 2 sentence short professional summary tailored to the JD. Max {max_chars} characters. Include 1-2 core skills from the JD and 1 metric.
ONLY WRITE THE SUMMARY AND NOTHING MORE
""".strip()

BULLET_SYS = """
You rewrite resume bullets to be specific, quantifiable, and aligned with a given JD. Keep within the character limit and be concise. No exaggeration, keep truthfulness.
ONLY WRITE BULLETS NOTHING MORE
""".strip()

BULLET_USER_TMPL = """
JD: {jd}
Original bullet: {bullet}
Context (role/team/tech): {context}
Max characters: {max_chars}

Rewrite as a single bullet. Start with a strong verb; include 1 metric if possible. BE very concise.
Write just the bullet, nothing more. Write a 15-20 word bullet.
""".strip()


async def rewrite_summary(profile: Profile, jd: JD, max_chars: int) -> str:
    """Generate a tailored summary for the resume."""
    user = SUMMARY_USER_TMPL.format(
        jd=jd.jd_text,
        skills=", ".join(profile.user.skills[:10]),
        yoe=profile.user.years_of_experience,
        role=jd.target_role or "Software Engineer",
        max_chars=max_chars,
    )
    text = await ollama_chat(SUMMARY_SYS, user, temperature=0)
    return text.strip()[:max_chars]


async def rewrite_bullet(jd_text: str, bullet: str, context: str, max_chars: int) -> str:
    """Rewrite a bullet point to be more aligned with the JD."""
    user = BULLET_USER_TMPL.format(jd=jd_text, bullet=bullet, context=context, max_chars=max_chars)
    out = await ollama_chat(BULLET_SYS, user, temperature=0.2)
    return out.strip().replace("\n", " ")[:max_chars]


def slice_top(items, scores, k, sort=True):
    """Select top k items based on scores."""
    scored = [(idx, score, items[idx]) for idx, score in scores]
    if sort:
        scored.sort(key=lambda x: x[1], reverse=True)
    else:
        scored.sort(key=lambda x: x[0])
    return [x[2] for x in scored[:k]]


# API endpoints
@app.get("/health")
async def health():
    return {"ok": True, "agent": "resume"}


@app.post("/exemplars/ingest")
async def ingest(req: IngestRequest):
    """Ingest exemplars for resume generation."""
    STORE.exemplars = [json.loads(e.model_dump_json()) for e in req.exemplars]
    await rebuild_index()
    return {"count": len(STORE.exemplars)}


@app.post("/generate")
async def generate(req: GenerateRequest):
    """Generate a tailored resume based on profile and JD."""
    profile, jd = req.profile, req.jd
    # --- NEW: Initialize a log to track actions ---
    generation_log = []

    # 1) Pick exemplar
    exemplar, ex_score = await retrieve_exemplar(jd, profile.user.years_of_experience)
    bp = exemplar["layout_blueprint"]
    sections = bp.get("sections", {})
    # --- NEW: Log the action ---
    generation_log.append(f"Selected a resume template ('{exemplar['exemplar_id']}') suitable for a {exemplar.get('seniority', 'mid-level')} role.")

    # 2) Rank experience & projects
    exp_rank = await rank_items(
        jd.jd_text,
        [x.model_dump() for x in profile.experience],
        text_fn=lambda it: f"{it.get('role','')} at {it.get('company','')}: {' '.join(it.get('bullets',[]))}",
        skills_fn=lambda it: it.get('tech', [])
    )
    prj_rank = await rank_items(
        jd.jd_text,
        [p.model_dump() for p in profile.projects],
        text_fn=lambda it: f"{it.get('name','')}: {' '.join(it.get('bullets',[]))}",
        skills_fn=lambda it: it.get('tech', [])
    )

    max_exp = sections.get("experience", {}).get("max_items", min(3, len(profile.experience)))
    max_prj = sections.get("projects", {}).get("max_items", min(2, len(profile.projects)))
    exp_sel = slice_top([x.model_dump() for x in profile.experience], exp_rank, max_exp, sort=False)
    prj_sel = slice_top([p.model_dump() for p in profile.projects], prj_rank, max_prj, sort=True)
    # --- NEW: Log the action ---
    generation_log.append(f"Selected the top {len(exp_sel)} most relevant experiences and {len(prj_sel)} projects for this job.")

    # 3) Rewrite bullets under constraints
    exp_cfg = sections.get("experience", {})
    prj_cfg = sections.get("projects", {})
    bmax_exp = exp_cfg.get("bullet_max_chars", 150)
    bmax_prj = prj_cfg.get("bullet_max_chars", 140)
    bpi_exp = exp_cfg.get("bullets_per_item", 3)
    bpi_prj = prj_cfg.get("bullets_per_item", 3)
    # --- NEW: Add a counter for rewritten bullets ---
    bullets_rewritten_count = 0

    # Generate summary
    summary_max = sections.get("summary", {}).get("max_chars", 350)
    summary_text = await rewrite_summary(profile, jd, summary_max)
    # --- NEW: Log the action ---
    generation_log.append("Wrote a new professional summary tailored to the job description.")

    # Rewrite experience bullets
    for it in exp_sel:
        ctx = f"role={it.get('role','')}, company={it.get('company','')}, tech={', '.join(it.get('tech', []))}"
        new_bullets = []
        for b in it.get("bullets", [])[:bpi_exp]:
            nb = await rewrite_bullet(jd.jd_text, b, ctx, bmax_exp)
            new_bullets.append(nb)
            bullets_rewritten_count += 1
        it["bullets"] = new_bullets[:bpi_exp]

    # Rewrite project bullets
    for it in prj_sel:
        ctx = f"project={it.get('name','')}, tech={', '.join(it.get('tech', []))}"
        new_bullets = []
        for b in it.get("bullets", [])[:bpi_prj]:
            nb = await rewrite_bullet(jd.jd_text, b, ctx, bmax_prj)
            new_bullets.append(nb)
            bullets_rewritten_count += 1
        it["bullets"] = new_bullets[:bpi_prj]

    # --- NEW: Log the bullet rewriting action ---
    if bullets_rewritten_count > 0:
        generation_log.append(f"Rewrote {bullets_rewritten_count} bullet points to be more impactful and results-focused.")

    # 4) Compose resume JSON
    section_order = bp.get("section_order", ["header","summary","experience","projects","education","skills"])
    jd_sk = jd_skill_hint(jd.jd_text)
    skills_sorted = sorted(set(profile.user.skills), key=lambda s: (s.lower() not in jd_sk, s.lower()))
    # --- NEW: Log the skill sorting action ---
    if len(skills_sorted) > 2:
        generation_log.append(f"Reordered your skills to highlight key technologies like '{skills_sorted[0]}' and '{skills_sorted[1]}'.")


    # Build content
    content_map = {
        "header": {
            "name": profile.user.name,
            "location": profile.user.location,
            "email": profile.user.email,
            "phone": profile.user.phone,
            "links": [l.model_dump() for l in profile.user.links],
        },
        "summary": summary_text,
        "experience": exp_sel,
        "projects": prj_sel,
        "education": [e.model_dump() for e in profile.education[: sections.get("education", {}).get("max_items", 1)]],
        "skills": {
            "primary": skills_sorted[:12],
            "others": skills_sorted[12:]
        }
    }

    # Order according to exemplar
    ordered_content = OrderedDict((sec, content_map[sec]) for sec in section_order if sec in content_map)

    resume = {
        "doc_type": "resume",
        "role": jd.target_role or "Software Engineer",
        "status": "draft",
        "description": f"Auto-generated resume aligned to JD using exemplar {exemplar['exemplar_id']} (score={ex_score:.2f}).",
        "layout": exemplar["layout_blueprint"],
        "content": ordered_content,
        "sources": {
            "profile_item_ids": [
                *[e.get("id") for e in exp_sel if e.get("id")],
                *[p.get("id") for p in prj_sel if p.get("id")]
            ],
            "exemplar_id": exemplar["exemplar_id"]
        },
        "generated_at": datetime.utcnow().isoformat() + "Z"
    }

    # 5) Save output
    os.makedirs("output", exist_ok=True)
    out_path = os.path.join(
        "output",
        f"resume_{profile.user.name.replace(' ', '_')}_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.json"
    )
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(resume, f, ensure_ascii=False, indent=2)
    print(f"[SAVE] Resume written to {out_path}")

    # --- MODIFIED: Return the resume and the generation log ---
    return {"resume_json": resume, "generation_log": generation_log}