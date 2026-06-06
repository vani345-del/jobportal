import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import {
    selectJobContext,
    selectSelectedResumeId,
    selectOptimizedResumeId,
    selectReusedExistingOptimization,
    selectSourceResumeSnapshot,
    selectTemplateSections,
} from '../../../../store/slices/resume-builder/jobOptimizerSlice';
import type { RootState } from '../../../../store';
import { resumeBuilderApi, type Resume } from '../api/resumeBuilderApi';
import { jobMatchApi } from '../../../../services/jobMatchApi';

/* ────────────────────── Stepper (matches existing flow) ────────────────────── */
const StepIcon: React.FC<{ active: boolean; done?: boolean; label: string; icon: string }> = ({
    active,
    done,
    label,
    icon,
}) => (
    <div className="flex flex-col items-center gap-1">
        <div
            className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-lg sm:text-xl border-2 transition-all
                ${done ? 'bg-blue-100 border-blue-500' : active ? 'bg-blue-50 border-blue-500' : 'bg-gray-100 border-gray-300'}`}
        >
            {done ? (
                <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                    <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                    />
                </svg>
            ) : (
                icon
            )}
        </div>
        <span
            className={`text-[10px] sm:text-xs font-semibold ${active || done ? 'text-blue-600' : 'text-gray-400'}`}
        >
            {label}
        </span>
    </div>
);

const Stepper: React.FC = () => (
    <div className="flex items-center justify-center gap-0 mb-6 sm:mb-8">
        <StepIcon active={false} done label="Input Details" icon="🐼" />
        <div className="w-16 sm:w-32 h-0.5 bg-blue-400 mx-1 mt-[-18px]" />
        <StepIcon active={false} done label="Choose Template" icon="🐾" />
        <div className="w-16 sm:w-32 h-0.5 bg-blue-400 mx-1 mt-[-18px]" />
        <StepIcon active done={false} label="AI Analyze" icon="🐼" />
    </div>
);

/* ────────────────────── Keyword Extraction ────────────────────── */
const STOP_WORDS = new Set([
    'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been',
    'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
    'could', 'should', 'may', 'might', 'shall', 'can', 'need', 'must',
    'not', 'no', 'nor', 'so', 'too', 'very', 'just', 'about', 'above',
    'after', 'again', 'all', 'also', 'am', 'any', 'because', 'before',
    'between', 'both', 'each', 'few', 'get', 'got', 'here', 'how', 'if',
    'into', 'it', 'its', 'let', 'like', 'make', 'many', 'me', 'more',
    'most', 'much', 'my', 'new', 'now', 'off', 'old', 'only', 'other',
    'our', 'out', 'over', 'own', 'per', 'put', 'same', 'see', 'set',
    'she', 'some', 'still', 'such', 'take', 'than', 'that', 'their',
    'them', 'then', 'there', 'these', 'they', 'this', 'those', 'through',
    'under', 'up', 'upon', 'us', 'use', 'used', 'using', 'well', 'what',
    'when', 'where', 'which', 'while', 'who', 'whom', 'why', 'you',
    'your', 'we', 'he', 'him', 'his', 'her', 'role', 'work', 'working',
    'job', 'team', 'teams', 'company', 'experience', 'years', 'year',
    'looking', 'ability', 'able', 'help', 'including', 'strong', 'ideal',
    'great', 'best', 'good', 'will', 'join', 'part', 'within', 'across',
    'ensure', 'responsible', 'look', 'want', 're', 'll', 've', 'day',
    'find', 'closely', 'real', 'world', 'enjoy', 'enjoys', 'fast',
    'someone', 'move', 'moving', 'ground', 'ideas', 'turn', 'solutions',
    'build', 'ship', 'maintain', 'core', 'features', 'end', 'ownership',
    'impact', 'perfect', 'write', 'share', 'debug', 'experiment',
    'tools', 'technologies', 'improve', 'performance', 'review', 'code',
]);

/** Extract meaningful keywords/phrases from job description */
function extractKeywords(jobDescription: string): string[] {
    // Extract multi-word technical terms first
    const techPatterns = [
        /\b(?:machine learning|deep learning|data science|natural language processing)\b/gi,
        /\b(?:full[- ]stack|front[- ]end|back[- ]end|cross[- ]functional)\b/gi,
        /\b(?:CI\/CD|REST API|GraphQL|Node\.js|Next\.js|Vue\.js|Ruby on Rails)\b/gi,
        /\b(?:Amazon Web Services|Google Cloud|Microsoft Azure)\b/gi,
        /\b(?:unit test|integration test|system design|product management)\b/gi,
    ];

    const multiWordKeywords: string[] = [];
    for (const pattern of techPatterns) {
        const matches = jobDescription.match(pattern) || [];
        multiWordKeywords.push(...matches.map((m) => m.trim()));
    }

    // Single-word keywords
    const words = jobDescription
        .replace(/[^a-zA-Z0-9+#./\s-]/g, ' ')
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length > 2)
        .filter((w) => !STOP_WORDS.has(w.toLowerCase()));

    // Deduplicate case-insensitively
    const seen = new Set<string>();
    const keywords: string[] = [];

    for (const kw of [...multiWordKeywords, ...words]) {
        const lower = kw.toLowerCase();
        if (!seen.has(lower)) {
            seen.add(lower);
            keywords.push(kw);
        }
    }

    return keywords;
}

/** Check which keywords appear in resume text */
function matchKeywords(
    keywords: string[],
    resumeText: string
): { found: string[]; missing: string[] } {
    const lowerText = resumeText.toLowerCase();
    const found: string[] = [];
    const missing: string[] = [];

    for (const kw of keywords) {
        if (lowerText.includes(kw.toLowerCase())) {
            found.push(kw);
        } else {
            missing.push(kw);
        }
    }

    return { found, missing };
}

/** Flatten a resume into a single searchable string */
function resumeToText(resume: Resume): string {
    const parts: string[] = [
        resume.headline || '',
        resume.about || '',
        resume.parsed_text || '',
    ];

    for (const exp of resume.experiences || []) {
        parts.push(exp.job_role?.name || exp.role || '', exp.company_name || exp.company || '', exp.description || '');
    }
    for (const edu of resume.educations || []) {
        parts.push(edu.degree || '', edu.institution || edu.school_name || '', edu.field_of_study?.name || edu.field_of_study || '', edu.description || '');
    }
    for (const proj of resume.projects || []) {
        parts.push(proj.title || proj.name || '', proj.description || '');
    }
    for (const cert of resume.certifications || []) {
        parts.push(cert.name || '', cert.issuer || '');
    }
    for (const skill of resume.profile_skills || []) {
        parts.push(skill.skill?.name || skill.name || '');
    }

    return parts.join(' ');
}

function getSectionText(resume: Resume, section: 'summary' | 'experience' | 'skills' | 'education' | 'projects'): string {
    if (section === 'summary') {
        const structured = [resume.headline || '', resume.about || ''].join(' ');
        if (structured.trim()) return structured;
        return resume.parsed_text || '';
    }

    if (section === 'experience') {
        const structured = (resume.experiences || [])
            .map((exp: any) => [exp.job_role?.name || exp.role || '', exp.company_name || exp.company || '', exp.description || ''].join(' '))
            .join(' ');
        if (structured.trim()) return structured;
        return resume.parsed_text || '';
    }

    if (section === 'skills') {
        const structured = [
            ...(resume.profile_skills || []).map((s: any) => s.skill?.name || s.name || ''),
            // Also read the raw skills[] array that the optimizer stores before
            // updateResume maps them to profile_skills relations.
            ...((resume as any).skills || []).map((s: any) => typeof s === 'string' ? s : (s.name || '')),
        ].filter(Boolean).join(' ');
        if (structured.trim()) return structured;
        return resume.parsed_text || '';
    }

    if (section === 'education') {
        const structured = (resume.educations || [])
            .map((edu: any) => [edu.degree || '', edu.field_of_study?.name || edu.field_of_study || '', edu.institution || edu.school_name || '', edu.description || ''].join(' '))
            .join(' ');
        if (structured.trim()) return structured;
        return resume.parsed_text || '';
    }

    const structured = (resume.projects || [])
        .map((p: any) => [p.title || p.name || '', p.description || ''].join(' '))
        .join(' ');
    if (structured.trim()) return structured;
    return resume.parsed_text || '';
}

function computeSectionScore(resume: Resume, keywords: string[], section: 'summary' | 'experience' | 'skills' | 'education' | 'projects'): number {
    if (!keywords.length) return 0;
    const sectionText = getSectionText(resume, section);
    if (!sectionText.trim()) return 0;
    const { found } = matchKeywords(keywords, sectionText);
    return Math.round((found.length / keywords.length) * 100);
}

/* ────────────────────── Diff helpers ────────────────────── */
interface SectionImprovement {
    title: string;
    icon: string;
    count: number;
    items: { type: 'added' | 'removed' | 'unchanged'; text: string }[];
}

const normalizeDiffText = (value: string): string =>
    (value || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const splitParsedSentences = (value: string): string[] =>
    (value || '')
        .replace(/\r/g, '\n')
        .split(/\n|•|(?<=[.!?])\s+/)
        .map((line) => line.trim())
        .filter((line) => line.length >= 35)
        .slice(0, 14);

const hasSimilarLine = (candidate: string, lines: string[]): boolean => {
    const candidateNorm = normalizeDiffText(candidate);
    if (!candidateNorm || lines.length === 0) return false;

    const candidateTokens = candidateNorm.split(' ').filter((t) => t.length >= 4);
    if (candidateTokens.length < 4) return false;

    return lines.some((line) => {
        const lineTokens = new Set(normalizeDiffText(line).split(' ').filter((t) => t.length >= 4));
        if (lineTokens.size === 0) return false;
        const overlap = candidateTokens.filter((token) => lineTokens.has(token)).length;
        return overlap / candidateTokens.length >= 0.75;
    });
};

const tokenExistsInParsed = (token: string, parsedNormalized: string): boolean => {
    const normalized = normalizeDiffText(token);
    if (!normalized || normalized.length < 2 || !parsedNormalized) return false;
    const regex = new RegExp(`(^|\\s)${normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`);
    return regex.test(parsedNormalized);
};

const textLikelyExistsInParsed = (candidate: string, parsedNormalized: string): boolean => {
    const normalizedCandidate = normalizeDiffText(candidate);
    if (!normalizedCandidate || !parsedNormalized) return false;

    if (normalizedCandidate.length >= 30 && parsedNormalized.includes(normalizedCandidate)) return true;

    const tokens = normalizedCandidate.split(' ').filter((token) => token.length >= 4);
    if (tokens.length < 5) return false;

    const matched = tokens.filter((token) => parsedNormalized.includes(token)).length;
    return matched / tokens.length >= 0.82;
};

function buildImprovements(source: Resume, optimized: Resume, isJobMatchFlow = false, templateSections: string[] = []): SectionImprovement[] {
    const improvements: SectionImprovement[] = [];
    const parsedNormalized = normalizeDiffText(source.parsed_text || '');
    const hasParsedText = Boolean(parsedNormalized);

    // Helper: extract lines from parsed_text that are relevant to a specific entry (by company/role/title)
    const extractParsedLinesForEntry = (identifiers: string[]): string[] => {
        if (!source.parsed_text) return [];
        const lines = source.parsed_text
            .replace(/\r/g, '\n')
            .split(/\n|•/)
            .map((l) => l.trim())
            .filter((l) => l.length >= 25);
        const idNorms = identifiers.map((id) => (id || '').toLowerCase().trim()).filter(Boolean);
        if (!idNorms.length) return [];
        return lines.filter((line) => {
            const lowerLine = line.toLowerCase();
            return idNorms.some((id) => id.length > 3 && lowerLine.includes(id));
        }).slice(0, 8);
    };

    // Professional Summary — only show if template supports it
    const templateSupportsSummary = templateSections.length === 0 || templateSections.includes('summary');
    if (templateSupportsSummary) {
    const summaryItems: SectionImprovement['items'] = [];
    const srcAbout = (source.about || '').trim();
    const optAbout = (optimized.about || '').trim();
    if (srcAbout !== optAbout) {
        if (srcAbout) summaryItems.push({ type: 'removed', text: srcAbout });
        if (optAbout) {
            if (!srcAbout && hasParsedText && textLikelyExistsInParsed(optAbout, parsedNormalized)) {
                summaryItems.push({ type: 'unchanged', text: optAbout });
            } else {
                summaryItems.push({ type: 'added', text: optAbout });
            }
        }
    } else if (optAbout) {
        summaryItems.push({ type: 'unchanged', text: optAbout });
    }
    if (summaryItems.length > 0) {
        const changeCount = summaryItems.filter((i) => i.type !== 'unchanged').length;
        // Only show summary section if there are actual changes
        if (changeCount > 0) {
        improvements.push({
            title: 'Professional Summary',
            icon: '📋',
            count: changeCount,
            items: summaryItems,
        });
        }
    }
    } // end templateSupportsSummary

    // Headline
    const srcHeadline = (source.headline || '').trim();
    const optHeadline = (optimized.headline || '').trim();
    if (srcHeadline !== optHeadline && (srcHeadline || optHeadline)) {
        const headlineItems: SectionImprovement['items'] = [];
        if (srcHeadline) headlineItems.push({ type: 'removed', text: srcHeadline });
        if (optHeadline) {
            if (!srcHeadline && hasParsedText && textLikelyExistsInParsed(optHeadline, parsedNormalized)) {
                headlineItems.push({ type: 'unchanged', text: optHeadline });
            } else {
                headlineItems.push({ type: 'added', text: optHeadline });
            }
        }
        improvements.push({
            title: 'Headline',
            icon: '📝',
            count: headlineItems.length,
            items: headlineItems,
        });
    }

    // Working Experience
    const expItems: SectionImprovement['items'] = [];
    const srcExps = source.experiences || [];
    const optExps = optimized.experiences || [];
    const maxExp = Math.max(srcExps.length, optExps.length);
    let expChangeCount = 0;
    for (let i = 0; i < maxExp; i++) {
        const srcExp = srcExps[i];
        const optExp = optExps[i];

        if (optExp) {
            const label = `${optExp.job_role?.name || optExp.role || 'Role'} – ${optExp.company_name || optExp.company || 'Company'}`;

            const dateStr = optExp.start_date
                ? `${new Date(optExp.start_date).getFullYear()} - ${optExp.is_current ? 'Present' : optExp.end_date ? new Date(optExp.end_date).getFullYear() : ''}`
                : '';
            expItems.push({ type: 'unchanged', text: `**${label}**${dateStr ? `  ·  ${dateStr}` : ''}` });

            const srcDesc = (srcExp?.description || '').trim();
            const optDesc = (optExp.description || '').trim();
            const srcBullets = srcDesc.split(/(?:•|\n)/).map((b: string) => b.trim()).filter(Boolean);
            const optBullets = optDesc.split(/(?:•|\n)/).map((b: string) => b.trim()).filter(Boolean);
            // When structured bullets are empty but parsed_text exists, extract
            // lines relevant to this specific company/role to show "before" state.
            const parsedBullets = srcBullets.length === 0 && hasParsedText
                ? extractParsedLinesForEntry([
                    srcExp?.company_name || srcExp?.company || '',
                    srcExp?.job_role?.name || srcExp?.role || '',
                  ])
                : [];
            const effectiveSrcBullets = srcBullets.length > 0 ? srcBullets : parsedBullets;
            // Only compare against structured source bullets — never fall back to full parsedText
            // (parsedText contains ALL sections, so using it as bullet source for a single
            // experience entry causes education/skills/etc. to appear as "REMOVED" bullets)
            const srcSet = new Set(effectiveSrcBullets.map((b: string) => b.toLowerCase()));
            const optSet = new Set(optBullets.map((b: string) => b.toLowerCase()));

            // Show bullets that existed in source but were removed/rewritten
            for (const bullet of effectiveSrcBullets) {
                const representedInOptimized = optSet.has(bullet.toLowerCase()) || hasSimilarLine(bullet, optBullets);
                if (!representedInOptimized) {
                    expItems.push({ type: 'removed', text: `• ${bullet}` });
                    expChangeCount++;
                }
            }
            for (const bullet of optBullets) {
                if (srcSet.has(bullet.toLowerCase()) || hasSimilarLine(bullet, effectiveSrcBullets)) {
                    expItems.push({ type: 'unchanged', text: `• ${bullet}` });
                } else if (effectiveSrcBullets.length === 0 && hasParsedText && textLikelyExistsInParsed(bullet, parsedNormalized)) {
                    // Uploaded resume with no structured data: bullet exists in parsed_text, not AI-added
                    expItems.push({ type: 'unchanged', text: `• ${bullet}` });
                } else {
                    // New bullet from AI — always show as added
                    expItems.push({ type: 'added', text: `• ${bullet}` });
                    expChangeCount++;
                }
            }
        } else if (srcExp) {
            // Source had an experience entry that was removed in optimized
            const label = `${srcExp.job_role?.name || srcExp.role || 'Role'} – ${srcExp.company_name || srcExp.company || 'Company'}`;
            expItems.push({ type: 'removed', text: `**${label}**` });
            expChangeCount++;
        }
    }
    if (expItems.length > 0) {
        improvements.push({
            title: 'Working Experience',
            icon: '💼',
            count: expChangeCount,
            items: expItems,
        });
    }

    // Skills
    const srcSkills = (source.profile_skills || []).map((s: any) => s.skill?.name || s.name || '').filter(Boolean);
    const optSkills = (optimized.profile_skills || []).map((s: any) => s.skill?.name || s.name || '').filter(Boolean);
    const skillItems: SectionImprovement['items'] = [];
    const srcSkillSet = new Set(srcSkills.map((s: string) => s.toLowerCase()));
    const optSkillSet = new Set(optSkills.map((s: string) => s.toLowerCase()));
    let skillChangeCount = 0;

    // Show removed skills first
    for (const s of srcSkills) {
        if (!optSkillSet.has(s.toLowerCase())) {
            skillItems.push({ type: 'removed', text: s });
            skillChangeCount++;
        }
    }
    // Then show added and unchanged
    for (const s of optSkills) {
        if (!srcSkillSet.has(s.toLowerCase())) {
            if (srcSkills.length === 0 && hasParsedText && (textLikelyExistsInParsed(s, parsedNormalized) || tokenExistsInParsed(s, parsedNormalized))) {
                // Skills that were in parsed_text are considered "already had" (not AI-added)
                skillItems.push({ type: 'unchanged', text: s });
            } else {
                skillItems.push({ type: 'added', text: s });
                skillChangeCount++;
            }
        } else {
            skillItems.push({ type: 'unchanged', text: s });
        }
    }
    if (skillItems.length > 0) {
        improvements.push({
            title: 'Skills',
            icon: '🛠️',
            count: skillChangeCount,
            items: skillItems,
        });
    }

    // Education
    const eduItems: SectionImprovement['items'] = [];
    let eduChangeCount = 0;
    const maxEdu = Math.max(source.educations?.length || 0, optimized.educations?.length || 0);
    for (let i = 0; i < maxEdu; i++) {
        const srcEdu = source.educations?.[i];
        const optEdu = optimized.educations?.[i];
        if (optEdu) {
            const field = optEdu.field_of_study?.name || optEdu.field_of_study;
            const label = `${optEdu.degree || ''} ${field ? 'in ' + field : ''} – ${optEdu.institution || optEdu.school_name || ''}`.trim();
            eduItems.push({ type: 'unchanged', text: `**${label}**` });

            const srcDesc = (srcEdu?.description || '').trim();
            const optDesc = (optEdu.description || '').trim();
            if (srcDesc !== optDesc && (srcDesc || optDesc)) {
                if (srcDesc) { eduItems.push({ type: 'removed', text: srcDesc }); eduChangeCount++; }
                if (optDesc) {
                    if (!srcDesc && hasParsedText && textLikelyExistsInParsed(optDesc, parsedNormalized)) {
                        eduItems.push({ type: 'unchanged', text: optDesc });
                    } else {
                        eduItems.push({ type: 'added', text: optDesc }); eduChangeCount++;
                    }
                }
            } else if (optDesc) {
                eduItems.push({ type: 'unchanged', text: optDesc });
            }
        }
    }
    if (eduItems.length > 0) {
        improvements.push({ title: 'Education & Training', icon: '🎓', count: eduChangeCount, items: eduItems });
    }

    // Projects
    const projItems: SectionImprovement['items'] = [];
    let projChangeCount = 0;
    const maxProj = Math.max(source.projects?.length || 0, optimized.projects?.length || 0);
    for (let i = 0; i < maxProj; i++) {
        const srcProj = source.projects?.[i];
        const optProj = optimized.projects?.[i];
        if (optProj) {
            const label = optProj.title || optProj.name || 'Project';
            const dateStr = optProj.start_date
                ? `${new Date(optProj.start_date).getFullYear()} - ${optProj.end_date ? new Date(optProj.end_date).getFullYear() : 'Present'}`
                : '';
            projItems.push({ type: 'unchanged', text: `**${label}**${dateStr ? `  ·  ${dateStr}` : ''}` });

            const srcDesc = (srcProj?.description || '').trim();
            const optDesc = (optProj.description || '').trim();
            const srcBullets = srcDesc.split(/(?:•|\n)/).map((b: string) => b.trim()).filter(Boolean);
            const optBullets = optDesc.split(/(?:•|\n)/).map((b: string) => b.trim()).filter(Boolean);
            // When structured bullets are empty but parsed_text exists, extract
            // lines relevant to this specific project to show "before" state.
            const parsedProjBullets = srcBullets.length === 0 && hasParsedText
                ? extractParsedLinesForEntry([srcProj?.title || srcProj?.name || ''])
                : [];
            const effectiveSrcProjBullets = srcBullets.length > 0 ? srcBullets : parsedProjBullets;

            const srcSet = new Set(effectiveSrcProjBullets.map((b: string) => b.toLowerCase()));
            const optSet = new Set(optBullets.map((b: string) => b.toLowerCase()));

            for (const bullet of effectiveSrcProjBullets) {
                const representedInOptimized = optSet.has(bullet.toLowerCase()) || hasSimilarLine(bullet, optBullets);
                if (!representedInOptimized) {
                    projItems.push({ type: 'removed', text: `• ${bullet}` });
                    projChangeCount++;
                }
            }
            for (const bullet of optBullets) {
                if (srcSet.has(bullet.toLowerCase()) || hasSimilarLine(bullet, effectiveSrcProjBullets)) {
                    projItems.push({ type: 'unchanged', text: `• ${bullet}` });
                } else if (effectiveSrcProjBullets.length === 0 && hasParsedText && textLikelyExistsInParsed(bullet, parsedNormalized)) {
                    // Uploaded resume: bullet exists in parsed_text, not AI-added
                    projItems.push({ type: 'unchanged', text: `• ${bullet}` });
                } else {
                    projItems.push({ type: 'added', text: `• ${bullet}` });
                    projChangeCount++;
                }
            }
        } else if (srcProj) {
            const label = srcProj.title || srcProj.name || 'Project';
            projItems.push({ type: 'removed', text: `**${label}**` });
            projChangeCount++;
        }
    }
    if (projItems.length > 0) {
        improvements.push({ title: 'Projects', icon: '🚀', count: projChangeCount, items: projItems });
    }

    // Certifications
    const certItems: SectionImprovement['items'] = [];
    let certChangeCount = 0;
    const srcCerts = source.certifications || [];
    const optCerts = optimized.certifications || [];
    const srcCertSet = new Set(srcCerts.map((c: any) => (c.name || '').toLowerCase()));
    const optCertSet = new Set(optCerts.map((c: any) => (c.name || '').toLowerCase()));
    for (const c of srcCerts) {
        if (!optCertSet.has((c.name || '').toLowerCase())) {
            certItems.push({ type: 'removed', text: `${c.name || 'Certification'}${c.issuer ? ' · ' + c.issuer : ''}` });
            certChangeCount++;
        }
    }
    for (const c of optCerts) {
        const nameLower = (c.name || '').toLowerCase();
        if (!srcCertSet.has(nameLower)) {
            const existsInParsed = hasParsedText && (textLikelyExistsInParsed(c.name || '', parsedNormalized) || tokenExistsInParsed(c.name || '', parsedNormalized));
            certItems.push({ type: existsInParsed ? 'unchanged' : 'added', text: `${c.name || 'Certification'}${c.issuer ? ' · ' + c.issuer : ''}` });
            if (!existsInParsed) certChangeCount++;
        } else {
            certItems.push({ type: 'unchanged', text: `${c.name || 'Certification'}${c.issuer ? ' · ' + c.issuer : ''}` });
        }
    }
    if (certItems.length > 0) {
        improvements.push({ title: 'Certifications', icon: '🏆', count: certChangeCount, items: certItems });
    }

    // Publications
    const pubItems: SectionImprovement['items'] = [];
    let pubChangeCount = 0;
    const srcPubs = source.publications || [];
    const optPubs = optimized.publications || [];
    const srcPubSet = new Set(srcPubs.map((p: any) => (p.title || '').toLowerCase()));
    const optPubSet = new Set(optPubs.map((p: any) => (p.title || '').toLowerCase()));
    for (const p of srcPubs) {
        if (!optPubSet.has((p.title || '').toLowerCase())) {
            pubItems.push({ type: 'removed', text: `${p.title || 'Publication'}${p.publisher || p.journal ? ' · ' + (p.publisher || p.journal) : ''}` });
            pubChangeCount++;
        }
    }
    for (const p of optPubs) {
        const titleLower = (p.title || '').toLowerCase();
        if (!srcPubSet.has(titleLower)) {
            const existsInParsed = hasParsedText && (textLikelyExistsInParsed(p.title || '', parsedNormalized) || tokenExistsInParsed(p.title || '', parsedNormalized));
            pubItems.push({ type: existsInParsed ? 'unchanged' : 'added', text: `${p.title || 'Publication'}${p.publisher || p.journal ? ' · ' + (p.publisher || p.journal) : ''}` });
            if (!existsInParsed) pubChangeCount++;
        } else {
            pubItems.push({ type: 'unchanged', text: `${p.title || 'Publication'}${p.publisher || p.journal ? ' · ' + (p.publisher || p.journal) : ''}` });
        }
    }
    if (pubItems.length > 0 && pubChangeCount > 0) {
        improvements.push({ title: 'Publications', icon: '📄', count: pubChangeCount, items: pubItems });
    }

    // Re-order improvements to match template section order (effectiveSectionOrder from backend)
    if (templateSections.length > 0) {
        const TITLE_TO_KEY: Record<string, string> = {
            'Professional Summary': 'summary',
            'Working Experience': 'experiences',
            'Skills': 'skills',
            'Education & Training': 'educations',
            'Projects': 'projects',
            'Certifications': 'certifications',
            'Publications': 'publications',
        };
        // Pull Headline out first — it always stays at the top
        const headlineIdx = improvements.findIndex((i) => i.title === 'Headline');
        const headlineItem = headlineIdx >= 0 ? improvements.splice(headlineIdx, 1)[0] : null;
        // Sort remaining sections by their position in templateSections
        const FALLBACK_ORDER = ['summary', 'experiences', 'skills', 'educations', 'projects', 'certifications', 'publications'];
        improvements.sort((a, b) => {
            const keyA = TITLE_TO_KEY[a.title] || '';
            const keyB = TITLE_TO_KEY[b.title] || '';
            const idxA = templateSections.indexOf(keyA);
            const idxB = templateSections.indexOf(keyB);
            const posA = idxA >= 0 ? idxA : templateSections.length + FALLBACK_ORDER.indexOf(keyA);
            const posB = idxB >= 0 ? idxB : templateSections.length + FALLBACK_ORDER.indexOf(keyB);
            return posA - posB;
        });
        if (headlineItem) improvements.unshift(headlineItem);
    }

    return improvements;
}

/* ────────────────────── Score Ring ────────────────────── */
const ScoreRing: React.FC<{ score: number; size?: number }> = ({ score, size = 110 }) => {
    const radius = (size - 20) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (score / 100) * circumference;
    const color = score >= 80 ? '#10B981' : score >= 60 ? '#F59E0B' : '#EF4444';

    return (
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="#e5e7eb"
                    strokeWidth="7"
                />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={color}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-1000 ease-out"
                />
            </svg>
            <div className="absolute flex flex-col items-center">
                <span className="text-xl sm:text-2xl font-bold" style={{ color }}>
                    {score}%
                </span>
                <span className="text-[10px] text-gray-500 uppercase tracking-wide font-semibold">Score</span>
            </div>
        </div>
    );
};

/* ────────────────────── Keyword Pills ────────────────────── */
const KeywordPill: React.FC<{ text: string; variant: 'found' | 'missing' }> = ({ text, variant }) => (
    <span
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${variant === 'found'
            ? 'bg-green-50 text-green-700 border-green-200'
            : 'bg-red-50 text-red-700 border-red-200'
            }`}
    >
        {variant === 'found' ? (
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                />
            </svg>
        ) : (
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                />
            </svg>
        )}
        {text}
    </span>
);

/* ══════════════════════════════════════════════════════════════ */
/* ══  AI RESUME REVIEW PAGE  ══════════════════════════════════ */
/* ══════════════════════════════════════════════════════════════ */
const SESSION_KEY = 'cp_job_optimizer_session';

export const AIResumeReview: React.FC = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();

    // Redux state
    const reduxJobContext = useSelector((state: RootState) => selectJobContext(state));
    const reduxSelectedResumeId = useSelector((state: RootState) => selectSelectedResumeId(state));
    const reduxOptimizedResumeId = useSelector((state: RootState) => selectOptimizedResumeId(state));
    const reusedExistingOptimization = useSelector((state: RootState) => selectReusedExistingOptimization(state));
    const sourceResumeSnapshot = useSelector((state: RootState) => selectSourceResumeSnapshot(state));
    const templateSections = useSelector((state: RootState) => selectTemplateSections(state as any));

    // Session restore — falls back to sessionStorage when Redux was cleared (e.g. hard refresh)
    const [session] = useState<{ jobContext: NonNullable<typeof reduxJobContext>; selectedResumeId: number; optimizedResumeId: number } | null>(() => {
        if (reduxJobContext && reduxSelectedResumeId && reduxOptimizedResumeId) {
            return { jobContext: reduxJobContext, selectedResumeId: reduxSelectedResumeId, optimizedResumeId: reduxOptimizedResumeId };
        }
        try {
            const saved = sessionStorage.getItem(SESSION_KEY);
            if (saved) {
                const p = JSON.parse(saved);
                if (p?.jobContext && p?.selectedResumeId && p?.optimizedResumeId) return p;
            }
        } catch { /* ignore */ }
        return null;
    });

    const jobContext = session?.jobContext ?? null;
    const selectedResumeId = session?.selectedResumeId ?? null;
    const optimizedResumeId = session?.optimizedResumeId ?? null;

    // Local state
    const [sourceResume, setSourceResume] = useState<Resume | null>(null);
    const [optimizedResume, setOptimizedResume] = useState<Resume | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showDifferentView, setShowDifferentView] = useState(true);
    // Real job_score + aiAnalysis from cp.job_match_results
    const [jobMatchBeforeScore, setJobMatchBeforeScore] = useState<number | null>(null);
    const [jobMatchAiAnalysis, setJobMatchAiAnalysis] = useState<any>(null);

    // Navigation guard — redirect only if session not restorable
    useEffect(() => {
        if (!session) {
            navigate('/resume-builder/job-optimizer/input');
        }
    }, [session, navigate]);

    // Fetch both resumes on mount
    useEffect(() => {
        const fetchResumes = async () => {
            if (!selectedResumeId || !optimizedResumeId) return;
            try {
                setLoading(true);
                setError(null);
                const token = await getToken();
                if (!token) {
                    setError('Authentication required');
                    return;
                }

                // Fetch optimized resume (required)
                const optimizedRes = await resumeBuilderApi.fetchResume(optimizedResumeId, token);
                setOptimizedResume(optimizedRes.data.data);

                // Fetch source resume (optional - may have been deleted after optimization)
                if (selectedResumeId !== optimizedResumeId) {
                    // Try Redux snapshot first (avoids 404 if source was deleted)
                    if (sourceResumeSnapshot) {
                        setSourceResume(sourceResumeSnapshot);
                    } else {
                        try {
                            const sourceRes = await resumeBuilderApi.fetchResume(selectedResumeId, token);
                            setSourceResume(sourceRes.data.data);
                        } catch {
                            // Source resume was deleted — use optimized as fallback
                            setSourceResume(optimizedRes.data.data);
                        }
                    }
                } else {
                    setSourceResume(sourceResumeSnapshot || optimizedRes.data.data);
                }
            } catch (err: any) {
                console.error('Failed to fetch resumes for review:', err);
                setError(err.message || 'Failed to load resume data');
            } finally {
                setLoading(false);
            }
        };
        fetchResumes();
    }, [selectedResumeId, optimizedResumeId, getToken]);

    // Fetch real job_score + aiAnalysis from job match results when coming from job-match flow
    useEffect(() => {
        const fetchJobMatchData = async () => {
            if (!jobContext?.jobMatchResultId) return;
            try {
                const token = await getToken();
                if (!token) return;
                const res = await jobMatchApi.getResult(jobContext.jobMatchResultId, token);
                const data = res.data?.data;
                const score = data?.matchScore;
                // Accept any numeric score from DB, including 0 (a real before-score)
                if (typeof score === 'number') {
                    setJobMatchBeforeScore(score);
                }
                if (data?.aiAnalysis) {
                    setJobMatchAiAnalysis(data.aiAnalysis);
                }
            } catch {
                // Non-blocking: fall back to keyword-based score
            }
        };
        fetchJobMatchData();
    }, [jobContext?.jobMatchResultId, getToken]);

    // Keyword analysis
    const keywords = useMemo(() => {
        if (!jobContext?.jobDescription) return [];
        return extractKeywords(jobContext.jobDescription);
    }, [jobContext?.jobDescription]);

    // Build full text for the optimized resume, including skill names even when
    // profile_skills is not yet returned as a relation (avoids 0% keyword score).
    const optimizedResumeText = useMemo(() => {
        if (!optimizedResume) return '';
        const base = resumeToText(optimizedResume);
        // Append skills that may be stored as resume.skills[] (optimizer response shape)
        const extraSkills = ((optimizedResume as any).skills || []) as Array<string | { name?: string }>;
        const skillsText = extraSkills.map(s => typeof s === 'string' ? s : (s.name || '')).join(' ');
        return `${base} ${skillsText}`.trim();
    }, [optimizedResume]);

    const { found, missing } = useMemo(() => {
        if (!optimizedResume || keywords.length === 0) return { found: [] as string[], missing: [] as string[] };
        return matchKeywords(keywords, optimizedResumeText);
    }, [optimizedResume, optimizedResumeText, keywords]);

    const beforeScore = useMemo(() => {
        // Job-match flow: use the real job_score from cp.job_match_results as the before-score
        if (jobMatchBeforeScore !== null) return jobMatchBeforeScore;
        // Manual/tailored flow: compute from keyword matching against source resume
        if (!sourceResume) return 0;
        if (keywords.length === 0) return 0;
        const { found: srcFound } = matchKeywords(keywords, resumeToText(sourceResume));
        return Math.round((srcFound.length / keywords.length) * 100);
    }, [jobMatchBeforeScore, sourceResume, keywords]);

    const afterScore = useMemo(() => {
        // Keyword-based match score against the optimized resume
        const keywordScore = keywords.length > 0 ? Math.round((found.length / keywords.length) * 100) : 0;

        if (!optimizedResume) return keywordScore;

        // Measure how many sections the optimizer successfully populated
        const hasExp   = (optimizedResume.experiences?.length || 0) > 0;
        const hasSkills = (optimizedResume.profile_skills?.length || 0) > 0 ||
                          ((optimizedResume as any).skills?.length || 0) > 0;
        const hasEdu   = (optimizedResume.educations?.length || 0) > 0;
        const hasProjs = (optimizedResume.projects?.length || 0) > 0;
        const hasCerts = (optimizedResume.certifications?.length || 0) > 0;
        const hasPubs  = (optimizedResume.publications?.length || 0) > 0;
        const populated = [hasExp, hasSkills, hasEdu, hasProjs, hasCerts, hasPubs].filter(Boolean).length;
        // Each populated section contributes ~10% to the completeness bonus (max 60)
        const completenessBonus = Math.min(60, populated * 10);

        // When coming from job-match flow, use skill-improvement formula with a hard floor.
        if (jobMatchBeforeScore !== null) {
            const missingSkills: string[] = jobMatchAiAnalysis
                ? Array.isArray(jobMatchAiAnalysis.missingSkills)
                    ? jobMatchAiAnalysis.missingSkills
                    : Array.isArray(jobMatchAiAnalysis.skillInventoryAnalysis?.missing)
                        ? jobMatchAiAnalysis.skillInventoryAnalysis.missing
                        : []
                : [];
            const totalMissing = missingSkills.length;
            if (totalMissing > 0) {
                const optimizedText = optimizedResumeText.toLowerCase();
                const addedCount = missingSkills.filter((s: string) => optimizedText.includes(s.toLowerCase())).length;
                const skillImprovement = (addedCount / totalMissing) * Math.max(0, 100 - jobMatchBeforeScore) * 0.55;
                const estimated = Math.round(jobMatchBeforeScore + skillImprovement + completenessBonus * 0.3);
                // Floor: optimization always produces a meaningful improvement
                return Math.min(98, Math.max(estimated, jobMatchBeforeScore + 10, 70));
            }
            // No skill analysis data — use completeness + keyword score as proxy
            const estimated = Math.max(keywordScore, jobMatchBeforeScore + completenessBonus * 0.5, beforeScore + 10);
            return Math.min(98, Math.max(estimated, 70));
        }

        // Non-job-match flow: keyword score + completeness bonus
        if (keywords.length === 0) {
            // No JD keywords at all — score purely from completeness
            return Math.min(95, 40 + completenessBonus);
        }
        return Math.min(95, Math.max(keywordScore + Math.round(completenessBonus * 0.3), beforeScore + 5));
    }, [found, keywords, jobMatchBeforeScore, jobMatchAiAnalysis, optimizedResume, optimizedResumeText, beforeScore]);

    const sectionScores = useMemo(() => {
        if (!sourceResume || !optimizedResume || keywords.length === 0) return [] as Array<{ label: string; before: number; after: number; delta: number }>;

        // Check if source resume is purely an unstructured PDF
        const hasStructuredContent =
            (sourceResume.profile_skills && sourceResume.profile_skills.length > 0) ||
            (sourceResume.experiences && sourceResume.experiences.length > 0) ||
            (sourceResume.educations && sourceResume.educations.length > 0);

        // If unstructured, section-by-section comparison is mathematically invalid
        if (!hasStructuredContent) return [] as Array<{ label: string; before: number; after: number; delta: number }>;

        // Show section scores only for sections the user actually owns (appear in effective order)
        const allSections: Array<{ key: 'summary' | 'experience' | 'skills' | 'education' | 'projects'; label: string; sectionId: string }> = [
            { key: 'summary',   label: 'Summary',    sectionId: 'summary' },
            { key: 'experience', label: 'Experience', sectionId: 'experiences' },
            { key: 'skills',    label: 'Skills',     sectionId: 'skills' },
            { key: 'education', label: 'Education',  sectionId: 'educations' },
            { key: 'projects',  label: 'Projects',   sectionId: 'projects' },
        ];

        // If we have a templateSections order, keep only sections in it (or always show all if no order)
        const effectiveOrder = (templateSections || []);
        const visibleSections = effectiveOrder.length > 0
            ? allSections.filter(s => effectiveOrder.includes(s.sectionId))
            : allSections;

        return visibleSections.map((section) => {
            const before = computeSectionScore(sourceResume, keywords, section.key);
            const after  = computeSectionScore(optimizedResume, keywords, section.key);
            return { label: section.label, before, after, delta: after - before };
        });
    }, [sourceResume, optimizedResume, keywords, templateSections]);

    // Section improvements
    const improvements = useMemo(() => {
        if (!sourceResume || !optimizedResume) return [];
        return buildImprovements(sourceResume, optimizedResume, Boolean(jobContext?.jobMatchResultId), templateSections || []);
    }, [sourceResume, optimizedResume, jobContext?.jobMatchResultId, templateSections]);

    // AI Recommendation
    const recommendation = useMemo(() => {
        if (missing.length === 0) return '';
        const topMissing = missing.slice(0, 3).join(', ');
        return `Your resume is missing keywords like ${topMissing}. Adding specific numbers (e.g., "reduced latency by 20%") greatly improves ATS ranking.`;
    }, [missing]);

    const handleFinalize = useCallback(() => {
        navigate(`/resume-builder/job-optimizer/success/${optimizedResumeId}`);
    }, [navigate, optimizedResumeId]);

    const handleBack = useCallback(() => {
        navigate('/resume-builder/job-optimizer/select-template');
    }, [navigate]);

    /* ── Loading / Error ── */
    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#F3F1E4]">
                <div className="text-center">
                    <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
                    <p className="text-gray-600">Analyzing your optimized resume…</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#F3F1E4] px-4">
                <div className="w-full max-w-md text-center">
                    <div className="mb-4 mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
                        <svg className="h-8 w-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </div>
                    <h2 className="mb-2 text-xl font-bold text-gray-900">Something went wrong</h2>
                    <p className="mb-6 text-gray-600">{error}</p>
                    <button
                        onClick={() => navigate('/resume-builder/job-optimizer/input')}
                        className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                    >
                        Start Over
                    </button>
                </div>
            </div>
        );
    }

    const totalScore = afterScore;

    const scoreLabel = totalScore >= 85 ? 'Excellent Score' : totalScore >= 70 ? 'Good Match' : 'Needs Work';
    const scoreSublabel =
        totalScore >= 85
            ? "Looks Like a Great Fit!\nWe've fine-tuned your resume to highlight your strengths for the job you want."
            : totalScore >= 70
                ? "Good progress!\nYour resume matches many job requirements but could use a few more keywords."
                : "Let's improve this!\nConsider adding more relevant skills and keywords from the job description.";

    /* ══════════════════════════════════════════════════════════ */
    /* ══  RENDER  ═════════════════════════════════════════════ */
    /* ══════════════════════════════════════════════════════════ */
    return (
        <div className="min-h-screen bg-[#FDFEFF]">
            {/* ── Stepper ── */}
            <div className="pt-6 sm:pt-8">
                <Stepper />
            </div>

            {/* ── Heading ── */}
            <div className="text-center mb-6 px-4">
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                    Make Your Resume Shine 🌟
                </h1>
                <p className="text-sm text-gray-500 mt-1 max-w-xl mx-auto">
                    Review the AI Suggested improvements below{' '}
                    <span className="text-emerald-600 font-medium">green indication of addition</span>,{' '}
                    <span className="text-red-500 font-medium">red indication of removal</span>
                </p>

                {/* View Toggle */}
                <div className="mt-4 flex items-center justify-center gap-2">
                    <button
                        onClick={() => setShowDifferentView(true)}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${showDifferentView
                            ? 'bg-emerald-600 text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                    >
                        Different View
                    </button>
                    <button
                        onClick={() => setShowDifferentView(false)}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${!showDifferentView
                            ? 'bg-emerald-600 text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                    >
                        Clean View
                    </button>
                </div>

                {reusedExistingOptimization && (
                    <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        Reused existing optimized resume for this tracked job
                    </div>
                )}
            </div>

            {/* ── Main Layout: score panel + improvements ── */}
            <div className="max-w-7xl mx-auto px-4 pb-10 flex flex-col lg:flex-row gap-6">
                {/* ─ Left: Score Panel ─ */}
                <div className="w-full lg:w-[340px] flex-shrink-0 space-y-5">
                    {/* Score Card */}
                    <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                        <div className="flex justify-center mb-4">
                            <ScoreRing score={totalScore} />
                        </div>

                        <div className="text-center mb-4">
                            <p className="text-lg font-bold text-emerald-600">
                                {totalScore >= 85
                                    ? 'Looks Like a Great Fit!'
                                    : totalScore >= 70
                                        ? 'Good Match!'
                                        : "Let's Improve This!"}
                            </p>
                            <p className="text-xs text-gray-500 mt-1 whitespace-pre-line">
                                {scoreSublabel}
                            </p>
                        </div>

                        {/* Before / After cards */}
                        <div className="grid grid-cols-2 gap-3 mb-5">
                            <div className="bg-gray-50 rounded-xl p-3 text-center flex flex-col justify-center">
                                <p className="text-[10px] text-gray-400 uppercase font-semibold mb-1">Before Score</p>
                                <p className="text-2xl font-bold text-gray-400">{beforeScore}%</p>
                                <p className="text-[10px] text-gray-400">
                                    {beforeScore >= 70 ? 'Good Match' : 'Needs Work'}
                                </p>
                            </div>
                            <div className="bg-blue-50 rounded-xl p-3 text-center flex flex-col justify-center relative overflow-hidden">
                                {afterScore > beforeScore && (
                                    <div className="absolute top-0 right-0 bg-blue-200 text-blue-800 text-[9px] font-bold px-1.5 py-0.5 rounded-bl-lg">
                                        +{afterScore - beforeScore}%
                                    </div>
                                )}
                                <p className="text-[10px] text-blue-600 uppercase font-semibold mb-1 mt-1">After Score</p>
                                <p className="text-2xl font-bold text-blue-600">
                                    {afterScore}%
                                </p>
                                <p className="text-[10px] text-blue-600">{scoreLabel}</p>
                            </div>
                        </div>

                        {sectionScores.length > 0 && (
                            <div className="mb-4">
                                <p className="text-sm font-semibold text-gray-800 mb-2">Section Match Improvement</p>
                                <div className="space-y-2">
                                    {sectionScores.map((section) => (
                                        <div key={section.label} className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2">
                                            <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
                                                <span>{section.label}</span>
                                                <span className={section.delta >= 0 ? 'text-emerald-600' : 'text-red-500'}>
                                                    {section.before}%{' -> '}{section.after}% ({section.delta >= 0 ? '+' : ''}{section.delta}%)
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Found Keywords */}
                        <div className="mb-4">
                            <div className="flex items-center justify-between mb-1">
                                <p className="text-sm font-semibold text-gray-800">JD Keywords in Optimized Resume</p>
                                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-semibold">
                                    {found.length}
                                </span>
                            </div>
                            <p className="text-[10px] text-gray-400 mb-2">Keywords from the job description found in your AI-optimized resume</p>
                            <div className="flex flex-wrap gap-1.5">
                                {found.slice(0, 8).map((kw) => (
                                    <KeywordPill key={kw} text={kw} variant="found" />
                                ))}
                                {found.length > 8 && (
                                    <span className="text-xs text-gray-400 self-center">+{found.length - 8} more</span>
                                )}
                            </div>
                        </div>

                        {/* Missing Keywords — removed: noisy stop-words inflate this list */}

                        {/* Job Match Insights Panel (only for job-match flow) */}
                        {jobMatchAiAnalysis && (() => {
                            const missingSkills: string[] = Array.isArray(jobMatchAiAnalysis.missingSkills)
                                ? jobMatchAiAnalysis.missingSkills
                                : Array.isArray(jobMatchAiAnalysis.skillInventoryAnalysis?.missing)
                                    ? jobMatchAiAnalysis.skillInventoryAnalysis.missing
                                    : [];
                            const optimizedText = optimizedResume ? resumeToText(optimizedResume).toLowerCase() : '';
                            const skillsAdded = missingSkills.filter((s: string) => optimizedText.includes(s.toLowerCase()));
                            const advice: string[] = Array.isArray(jobMatchAiAnalysis.optimizationAdvice) ? jobMatchAiAnalysis.optimizationAdvice : [];
                            if (skillsAdded.length === 0 && advice.length === 0) return null;
                            return (
                                <div className="mt-3 rounded-xl border border-purple-100 bg-purple-50 p-3">
                                    <p className="text-xs font-bold text-purple-700 uppercase tracking-wide mb-2">🎯 Job Match Insights</p>
                                    {skillsAdded.length > 0 && (
                                        <div className="mb-2">
                                            <p className="text-[10px] text-purple-600 font-semibold mb-1">Skills added from your gap analysis:</p>
                                            <div className="flex flex-wrap gap-1">
                                                {skillsAdded.slice(0, 6).map((s: string) => (
                                                    <span key={s} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-medium bg-purple-100 text-purple-800">
                                                        ✓ {s}
                                                    </span>
                                                ))}
                                                {skillsAdded.length > 6 && <span className="text-[10px] text-purple-500">+{skillsAdded.length - 6} more</span>}
                                            </div>
                                        </div>
                                    )}
                                    {advice.length > 0 && (
                                        <div>
                                            <p className="text-[10px] text-purple-600 font-semibold mb-1">AI applied optimization advice:</p>
                                            <ul className="space-y-0.5">
                                                {advice.slice(0, 3).map((a: string, i: number) => (
                                                    <li key={i} className="text-[10px] text-purple-700">• {a}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}
                    </div>
                </div>

                {/* ─ Right: Improvements Panel ─ */}
                <div className="flex-1 space-y-5">
                    {improvements.map((section) => (
                        <div
                            key={section.title}
                            className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-sm"
                        >
                            {/* Section header */}
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="flex items-center gap-2 text-lg font-bold text-gray-900">
                                    <span>{section.icon}</span>
                                    {section.title}
                                </h3>
                                {section.count > 0 && (
                                    <span className="text-xs bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full font-semibold">
                                        {section.count} improvement{section.count > 1 ? 's' : ''}
                                    </span>
                                )}
                            </div>

                            {/* Items */}
                            <div className="space-y-1.5 text-sm leading-relaxed text-gray-700">
                                {section.items.map((item, idx) => {
                                    // Bold headers (markdown-style "**text**")
                                    const isBoldHeader = item.text.startsWith('**');
                                    const cleanText = item.text.replace(/\*\*/g, '');

                                    if (isBoldHeader) {
                                        return (
                                            <div key={idx} className={`font-semibold text-gray-900 ${idx > 0 ? 'mt-4 pt-3 border-t border-gray-100' : ''}`}>
                                                {cleanText}
                                            </div>
                                        );
                                    }

                                    // In Clean View, show final optimized content (no diff markers)
                                    if (!showDifferentView) {
                                        // Skip removed items — not in final resume
                                        if (item.type === 'removed') return null;
                                        return (
                                            <div key={idx} className="px-3 py-1.5 text-gray-700">
                                                {cleanText}
                                            </div>
                                        );
                                    }

                                    // Check if this removed item is followed by an added item (replacement pair)
                                    const nextItem = section.items[idx + 1];
                                    const isReplacementPair = item.type === 'removed' && nextItem?.type === 'added' && !nextItem.text.startsWith('**');

                                    if (isReplacementPair) {
                                        const nextCleanText = nextItem.text.replace(/\*\*/g, '');
                                        return (
                                            <div key={idx} className="rounded-lg border border-gray-200 overflow-hidden">
                                                <div className="px-3 py-1.5 bg-red-50 border-l-4 border-red-400">
                                                    <span className="text-[10px] font-bold text-red-600 uppercase mr-1">
                                                        Before:
                                                    </span>
                                                    <span className="text-red-800 line-through">
                                                        {cleanText}
                                                    </span>
                                                </div>
                                                <div className="px-3 py-1.5 bg-green-50 border-l-4 border-green-400">
                                                    <span className="text-[10px] font-bold text-green-600 uppercase mr-1">
                                                        After:
                                                    </span>
                                                    <span className="text-green-800">
                                                        {nextCleanText}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    }

                                    // Skip the "added" item if it was already rendered as part of a replacement pair
                                    const prevItem = idx > 0 ? section.items[idx - 1] : null;
                                    const wasPartOfReplacement = item.type === 'added' && prevItem?.type === 'removed' && !prevItem.text.startsWith('**');
                                    if (wasPartOfReplacement) {
                                        return null;
                                    }

                                    if (item.type === 'added') {
                                        return (
                                            <div
                                                key={idx}
                                                className="px-3 py-1.5 rounded-lg bg-green-50 border-l-4 border-green-400"
                                            >
                                                <span className="text-[10px] font-bold text-green-600 uppercase mr-1">
                                                    AI Added:
                                                </span>
                                                <span className="text-green-800">
                                                    {cleanText}
                                                </span>
                                            </div>
                                        );
                                    }

                                    if (item.type === 'removed') {
                                        return (
                                            <div
                                                key={idx}
                                                className="px-3 py-1.5 rounded-lg bg-red-50 border-l-4 border-red-400"
                                            >
                                                <span className="text-[10px] font-bold text-red-600 uppercase mr-1">
                                                    Removed:
                                                </span>
                                                <span className="text-red-800 line-through">
                                                    {cleanText}
                                                </span>
                                            </div>
                                        );
                                    }

                                    // unchanged items - show in gray (only in Different View)
                                    return (
                                        <div
                                            key={idx}
                                            className="px-3 py-1.5 text-gray-600"
                                        >
                                            {cleanText}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}

                    {/* AI Recommendation */}
                    {recommendation && (
                        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                            <h3 className="flex items-center gap-2 text-lg font-bold text-gray-900 mb-3">
                                <span>💡</span> AI Recommendation
                            </h3>
                            <p className="text-sm text-gray-600 leading-relaxed">{recommendation}</p>
                        </div>
                    )}
                </div>
            </div>

            {/* ── Bottom Navigation ── */}
            <div className="sticky bottom-0 bg-white border-t border-gray-200 py-4 px-4">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    {/* Credits */}
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                        <svg className="w-4 h-4 text-emerald-500" fill="currentColor" viewBox="0 0 20 20">
                            <path
                                fillRule="evenodd"
                                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                                clipRule="evenodd"
                            />
                        </svg>
                        <span>AI-powered resume analysis</span>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleBack}
                            className="px-6 py-2.5 rounded-xl border-2 border-gray-300 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
                        >
                            back
                        </button>
                        <button
                            onClick={handleFinalize}
                            className="px-6 py-2.5 rounded-xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 transition-all flex items-center gap-2 shadow-md"
                        >
                            Continue to Download
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                            </svg>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AIResumeReview;
