{
  "overall_score": 75,
  "ats_readiness": {
    "level": "Strong",
    "description": "The resume is well-structured and ATS-parseable with a clear headline, grouped skills, and reverse-chronological experience. Quantified achievements and a handful of text artifacts are the main gaps holding it back."
  },
  "ats_parseability": {
    "score": 12,
    "confidence": 89,
    "sections_detected": [
      "Contact Information",
      "Profile Summary",
      "Core Competencies",
      "Technical Skills",
      "Work Experience",
      "Education"
    ],
    "risks": [
      "GitHub and LinkedIn appear as link text only — no visible URL for ATS to extract",
      "Word-break artifacts in the text layer ('developmen t', 'con- ducted') indicate the PDF export splits words mid-line, which can corrupt keyword extraction",
      "Trailing pipe character after 'Event-Driven Architecture |' in Core Competencies",
      "No city/state in the contact block — location-based ATS filters will miss this resume"
    ],
    "summary": "An ATS can reliably detect all core sections and headings. Extraction risk comes from bare hyperlink labels, hyphenation/word-break artifacts in the PDF text layer, and a missing location."
  },
  "potential_score": {
    "current": 75,
    "possible": 84,
    "improvement_points": 9
  },
  "top_improvements": [
    {
      "title": "Quantify Achievements",
      "current_issue": "Only 2 measurable data points found ('15+ developers', 'zero downtime'). Key bullets like 'increasing user engagement' and the ADA website carry no numbers, %, or outcomes.",
      "expected_gain": 4,
      "priority": "high"
    },
    {
      "title": "Fix Text Artifacts & Grammar",
      "current_issue": "Broken words ('developmen t', 'con- ducted'), inconsistent spelling ('My SQL' vs 'Mysql' vs 'MySQL'), and one malformed sentence ('Designed RESTful APIs Mysql, and Redis caching.').",
      "expected_gain": 3,
      "priority": "high"
    },
    {
      "title": "Complete the Contact Block",
      "current_issue": "City/state missing, LinkedIn and GitHub show no public profile URLs, and the email name ('monika.arjunsharma1981') doesn't match the candidate name 'Arjun Sharma'.",
      "expected_gain": 2,
      "priority": "medium"
    }
  ],
  "score_breakdown": {
    "resume_structure": {
      "score": 17,
      "max": 20,
      "status": "clear",
      "summary": "All mandatory sections present: contact, headline, summary, competencies, skills, experience, education. Points lost for missing location and the redundant objective-statement + Profile Summary duplication."
    },
    "ats_compatibility": {
      "score": 12,
      "max": 15,
      "status": "clear",
      "summary": "Clean headings and bullet structure parse well. Deductions for bare hyperlink labels (no URLs), word-break artifacts in the text layer, and the trailing pipe in Core Competencies."
    },
    "content_quality": {
      "score": 11,
      "max": 15,
      "status": "warning",
      "summary": "Strong role-specific headline and a real Profile Summary. Weakened by the mismatched email address, missing location, and an objective line that repeats the summary's content."
    },
    "grammar_spelling": {
      "score": 7,
      "max": 10,
      "status": "warning",
      "summary": "Several artifacts: 'developmen t', 'con- ducted', inconsistent 'My SQL/Mysql/MySQL', and the fragment 'Designed RESTful APIs Mysql, and Redis caching.'"
    },
    "work_experience": {
      "score": 12,
      "max": 15,
      "status": "clear",
      "summary": "Reverse-chronological, technology-specific, with named projects (ADA, PSB Alliance Banking Platform). Loses points for mostly unquantified impact."
    },
    "achievements_metrics": {
      "score": 4,
      "max": 10,
      "status": "issue",
      "summary": "Only 2 quantified data points across all bullets. 'Increasing user engagement' and 'database optimization' claims carry no numbers — the single biggest scoring opportunity."
    },
    "skills_section": {
      "score": 5,
      "max": 5,
      "status": "clear",
      "summary": "Skills grouped by Languages, Frontend, Backend, Databases, DevOps — exactly the structure ATS and recruiters scan fastest."
    },
    "readability": {
      "score": 4,
      "max": 5,
      "status": "clear",
      "summary": "Most bullets are concise and scannable. The ADA bullet runs ~45 words across three clauses and should be split."
    },
    "action_verbs": {
      "score": 2,
      "max": 3,
      "status": "clear",
      "summary": "Strong openers dominate (Architected, Engineered, Containerized, Optimized). A few softer constructions ('Developed and maintained', repeated 'Collaborated with') leave one point on the table."
    },
    "buzzwords": {
      "score": 1,
      "max": 2,
      "status": "warning",
      "summary": "'Results-driven', 'leverage', and 'Proven experience' are filler phrases that delay the concrete content."
    }
  },
  "resume_strengths": [
    { "title": "Grouped technical skills", "description": "Skills are categorized by Languages, Frontend, Backend, Databases, and DevOps — ideal for ATS keyword extraction and recruiter scanning." },
    { "title": "Reverse-chronological experience", "description": "Most recent role (SISL Infotech, Aug 2024–Present) is listed first, so the latest work is seen immediately." },
    { "title": "Role-specific headline", "description": "'Full-Stack Developer | MERN & Laravel' communicates role and stack in the first line." },
    { "title": "Named, high-credibility projects", "description": "Aeronautical Development Agency website and PSB Alliance Banking Platform anchor the experience in real, recognizable delivery." },
    { "title": "Clean section hierarchy", "description": "Distinct headings with consistent bullet formatting keep the document machine-readable and skimmable." }
  ],
  "must_have_sections": {
    "score": 18,
    "max": 20,
    "items": [
      { "title": "Contact Details", "status": "clear", "description": "Email and phone number are present and extractable.", "points_lost": 0 },
      { "title": "Professional Summary", "status": "clear", "description": "Profile Summary section with five bullets is present.", "points_lost": 0 },
      { "title": "Core Skills", "status": "clear", "description": "Technical Skills section is present and categorized.", "points_lost": 0 },
      { "title": "Work Experience", "status": "clear", "description": "Two roles with dates, titles, and detailed bullets.", "points_lost": 0 },
      { "title": "Academic Background", "status": "clear", "description": "B.Tech and secondary education listed with years.", "points_lost": 0 },
      { "title": "Location", "status": "issue", "description": "No city or state in the contact block — add it for location-relevant searches.", "points_lost": 2 }
    ]
  },
  "recruiter_check": {
    "score": 6,
    "max": 10,
    "items": [
      { "title": "Phone Number", "status": "clear", "description": "Phone number is present and recruiter-ready.", "points_lost": 0 },
      { "title": "Email Address", "status": "issue", "description": "Email works, but 'monika.arjunsharma1981@gmail.com' doesn't match the candidate name — recruiters may pause. Use a firstname.lastname address.", "points_lost": 1 },
      { "title": "LinkedIn URL", "status": "issue", "description": "Only the word 'LinkedIn' appears; add the full public URL (linkedin.com/in/your-name).", "points_lost": 1 },
      { "title": "Address", "status": "issue", "description": "City and state are missing from the contact block.", "points_lost": 2 },
      { "title": "Headline", "status": "clear", "description": "Headline is present and supports first-impression clarity.", "points_lost": 0 }
    ]
  },
  "achievements_analysis": {
    "metrics_detected": 2,
    "recommended_minimum": 5,
    "examples": [
      {
        "current": "Built responsive UI components, increasing user engagement.",
        "improved": "Built 12 responsive React UI components, increasing session engagement by 25% measured via analytics."
      },
      {
        "current": "Engineered complete website for Aeronautical Development Agency (ADA) using PHP, Laravel framework, and MySQL with dynamic Backend CMS...",
        "improved": "Engineered the ADA public website (Laravel + MySQL) with a role-based CMS serving 30+ content administrators, cutting content publish time from days to hours."
      },
      {
        "current": "Designed RESTful APIs Mysql, and Redis caching.",
        "improved": "Designed RESTful APIs with MySQL and Redis caching, reducing average response time by 40% on high-traffic endpoints."
      }
    ]
  },
  "action_verbs_analysis": {
    "weak_phrases": [
      { "weak_phrase": "Developed and maintained", "replacements": ["Engineered", "Owned", "Scaled"] },
      { "weak_phrase": "Collaborated with (used twice)", "replacements": ["Partnered with", "Led reviews with", "Coordinated"] },
      { "weak_phrase": "Built responsive UI components", "replacements": ["Designed and shipped", "Delivered", "Launched"] }
    ],
    "recommended_replacements": ["Engineered", "Owned", "Scaled", "Partnered with", "Led", "Delivered", "Launched"]
  },
  "buzzwords_analysis": {
    "detected": ["results-driven", "leverage", "proven experience"],
    "recommended_replacements": [
      { "buzzword": "results-driven", "replacement": "Lead with an actual result: 'Full-Stack Developer who shipped banking and defense platforms with zero-downtime releases.'" },
      { "buzzword": "leverage", "replacement": "Use a direct verb: 'apply', 'use', or 'build with'." },
      { "buzzword": "proven experience", "replacement": "Name the proof: '2 production platforms across banking and defense using Laravel and Node.js.'" }
    ]
  },
  "issues": [
    {
      "title": "Unquantified achievements",
      "category": "achievements_metrics",
      "severity": "high",
      "impact_score": 4,
      "description": "Only 2 measurable data points across the resume; engagement, optimization, and CMS claims carry no numbers.",
      "recommendation": "Add a metric (%, count, time saved) to at least 5 bullets, prioritizing the SISL banking and ADA projects."
    },
    {
      "title": "Text-layer artifacts and grammar errors",
      "category": "grammar_spelling",
      "severity": "high",
      "impact_score": 3,
      "description": "'developmen t', 'con- ducted', inconsistent 'My SQL/Mysql', and the fragment 'Designed RESTful APIs Mysql, and Redis caching.'",
      "recommendation": "Re-export the PDF after fixing the source document; standardize on 'MySQL'; rewrite the fragment as a complete sentence."
    },
    {
      "title": "Missing location",
      "category": "recruiter_check",
      "severity": "medium",
      "impact_score": 2,
      "description": "No city/state means location-filtered ATS searches will exclude this resume.",
      "recommendation": "Add 'City, State' (e.g., 'New Delhi, India') beside the phone number."
    },
    {
      "title": "Email name mismatch",
      "category": "recruiter_check",
      "severity": "medium",
      "impact_score": 1,
      "description": "The address 'monika.arjunsharma1981@gmail.com' doesn't match 'Arjun Sharma', which can read as a shared or borrowed account.",
      "recommendation": "Create and use arjun.sharma@gmail.com (or similar) for job applications."
    },
    {
      "title": "Bare profile links",
      "category": "ats_compatibility",
      "severity": "medium",
      "impact_score": 1,
      "description": "GitHub and LinkedIn appear as labels without URLs; many ATS exports drop embedded hyperlinks.",
      "recommendation": "Print the full URLs: github.com/username and linkedin.com/in/username."
    },
    {
      "title": "Redundant objective + summary",
      "category": "content_quality",
      "severity": "low",
      "impact_score": 1,
      "description": "The italic 'Seeking to leverage...' line repeats what the Profile Summary already says.",
      "recommendation": "Delete the objective line and let the Profile Summary carry the opening; modern ATS resumes don't need objectives."
    },
    {
      "title": "Trailing pipe in Core Competencies",
      "category": "ats_compatibility",
      "severity": "low",
      "impact_score": 1,
      "description": "The line ends with a dangling '|' suggesting an incomplete list.",
      "recommendation": "Remove the trailing pipe or add the missing final competency."
    },
    {
      "title": "Overlong ADA bullet",
      "category": "readability",
      "severity": "low",
      "impact_score": 1,
      "description": "The ADA bullet packs the stack, CMS, RBAC, forms, and security into one ~45-word sentence.",
      "recommendation": "Split into two bullets: one for the build/stack, one for the CMS + security outcome."
    }
  ],
  "executive_summary": {
    "headline": "Strong ATS foundation — quantified impact is the missing piece",
    "summary": "This resume parses cleanly, with all mandatory sections, grouped skills, and credible named projects in banking and defense. The score is capped at 75/100 primarily by unquantified achievements (4/10) and fixable text artifacts. Adding metrics to five bullets, repairing the broken words and grammar fragment, and completing the contact block (location, full profile URLs, matching email) realistically lifts this to 84/100."
  }
}