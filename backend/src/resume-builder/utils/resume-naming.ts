export interface ResumeNameSource {
  first_name?: string | null;
  last_name?: string | null;
  headline?: string | null;
  file_name?: string | null;
  job_id?: number | null;
  resume_origin?: string | null;
  experiences?: Array<{
    company_name?: string | null;
    company?: string | null;
  }>;
  user?: { first_name?: string | null; last_name?: string | null } | null;
}

const INVALID_FILENAME_CHARS = /[\\/:*?"<>|]+/g;
const CONTROL_CHARS = /[\x00-\x1f]+/g;
const NON_ASCII_CHARS = /[^\x20-\x7E]+/g;

export function sanitizeFilenameBase(name?: string | null): string {
  const fallback = 'resume';
  const raw = (name || '').trim();
  if (!raw) return fallback;

  // Strip any existing file extensions (including multiple ones) so appending
  // .pdf / .docx never creates a double extension (e.g. "resume.pdf.pdf" -> "resume").
  const withoutExt = raw.replace(/(\.(pdf|docx|doc|txt))+$/i, '');

  const sanitized = withoutExt
    .replace(INVALID_FILENAME_CHARS, '_')
    .replace(CONTROL_CHARS, '')
    .replace(NON_ASCII_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.\s]+$/g, '');

  return sanitized || fallback;
}

function normalizeNameSegment(value?: string | null, fallback = ''): string {
  const segment = (value || '')
    .replace(INVALID_FILENAME_CHARS, '')
    .replace(CONTROL_CHARS, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return segment || fallback;
}

function normalizeForCompare(value?: string | null): string {
  return (value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export function isPlaceholderResumeName(value?: string | null): boolean {
  const normalized = (value || '').trim().toLowerCase();
  return (
    !normalized ||
    normalized === 'my resume' ||
    normalized === 'new resume' ||
    normalized === 'untitled resume' ||
    normalized === 'resume'
  );
}

function isLegacyRoleBasedName(
  fileName?: string | null,
  role?: string | null,
  company?: string | null,
): boolean {
  const fileToken = normalizeForCompare(fileName);
  const roleToken = normalizeForCompare(role);
  const companyToken = normalizeForCompare(company);
  if (!fileToken || !roleToken) return false;
  if (fileToken === roleToken) return true;
  if (
    companyToken &&
    (fileToken === `${roleToken}${companyToken}` ||
      fileToken === `${roleToken}with${companyToken}`)
  ) {
    return true;
  }
  return false;
}

export function buildDefaultResumeFileName(resume: ResumeNameSource): string {
  const fullNameRaw =
    `${resume.first_name || resume.user?.first_name || ''} ${resume.last_name || resume.user?.last_name || ''}`.trim();
  const fullName = normalizeNameSegment(fullNameRaw, 'User');

  const headlineRaw = (resume.headline || '').trim();
  // Extract just the role title — remove "with X years..." and similar suffixes
  let roleClean = headlineRaw
    .replace(/\s+with\s+\d+.*$/i, '') // Remove "with 8+ years of experience"
    .replace(/\s*[-–—]\s*.*$/, '') // Remove anything after dash
    .replace(/\s*\|.*$/, '') // Remove anything after pipe
    .trim();

  // Remove company name if it appears appended to the role title.
  // This handles cases where headline was set to "Role CompanyName" (concatenated).
  const firstCompany = (
    resume.experiences?.[0]?.company_name ||
    resume.experiences?.[0]?.company ||
    ''
  ).trim();
  if (firstCompany && roleClean.length > firstCompany.length) {
    const companyLower = firstCompany.toLowerCase();
    const roleLower = roleClean.toLowerCase();
    // Check if company name appears at the end of the role string
    if (roleLower.endsWith(companyLower)) {
      roleClean = roleClean
        .slice(0, roleClean.length - firstCompany.length)
        .trim();
    }
    // Also check with common separators that might not have been caught above
    const separatorPatterns = [
      ` ${companyLower}`,
      ` at ${companyLower}`,
      ` - ${companyLower}`,
    ];
    for (const sep of separatorPatterns) {
      const idx = roleLower.indexOf(sep);
      if (idx > 0) {
        roleClean = roleClean.slice(0, idx).trim();
        break;
      }
    }
  }

  // Cap role to first 4 words max — role titles are rarely more than 4 words.
  // This prevents any remaining company/description text from leaking into the filename.
  const roleWords = roleClean.split(/\s+/);
  if (roleWords.length > 4) {
    roleClean = roleWords.slice(0, 4).join(' ');
  }

  // Check if headline looks like a filename (not a real role title)
  const headlineLooksLikeFilename = roleClean
    ? /[_\(\)\d]{3,}|\.pdf|\.docx|%20/i.test(roleClean) ||
      isPlaceholderResumeName(roleClean)
    : true;

  const roleSource = headlineLooksLikeFilename ? '' : roleClean;
  const role = normalizeNameSegment(roleSource, 'Resume');

  // File name format: "FirstName_LastName_Role" (e.g. "Vineeth_Y_Full_Stack_Developer")
  const parts = [fullName, role];

  // Cap total length at 60 characters
  const result = parts.join('_');
  return result.length > 60 ? result.slice(0, 60).replace(/_+$/, '') : result;
}

export function resolveResumeFileName(resume: ResumeNameSource): string {
  const rawName = (resume.file_name || '').trim();
  const companyRaw =
    resume.experiences?.[0]?.company_name ||
    resume.experiences?.[0]?.company ||
    '';

  if (
    rawName &&
    !isPlaceholderResumeName(rawName) &&
    !isLegacyRoleBasedName(rawName, resume.headline, companyRaw)
  ) {
    return rawName;
  }

  return buildDefaultResumeFileName(resume);
}
