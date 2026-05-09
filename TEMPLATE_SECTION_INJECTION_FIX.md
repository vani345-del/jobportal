# Template Section Injection Fix

## Problem
When building a resume with job optimization and selecting a template (e.g., Template 2) that only includes specific sections (Education, Skills, Work Experience), the preview showed correctly, but the downloaded PDF included extra sections (Projects, Certifications) that shouldn't be there.

## Root Cause
The issue was in the `renderForDownload` function in `backend/src/resume-builder/services/shared-renderer.ts`.

The section injection logic was checking if sections were:
1. Not in the template HTML
2. In the `effectiveSectionOrder`
3. Had content

However, it was **NOT** checking if the section was actually supported by the selected template. This meant that if a user had Projects or Certifications data in their resume, these sections would be injected into the PDF even if the selected template didn't support them.

## The Fix
Added two additional checks to the section injection filter:

```typescript
const sectionsToInject = customSectionDefs
    .filter(def => {
        const notInTemplate = def.placeholders.every(p => !templateHtml.includes(p));
        const inOrder = effectiveSectionOrder.includes(def.key);
        const inTemplateSections = templateSections.includes(def.key);  // NEW CHECK
        const notHidden = !hiddenSections.includes(def.key);            // NEW CHECK
        return notInTemplate && inOrder && inTemplateSections && notHidden;
    })
    .map(def => ({ key: def.key, html: def.buildHtml() }))
    .filter(s => s.html.length > 0);
```

### What Changed:
1. **`inTemplateSections` check**: Only inject sections that are explicitly supported by the template (extracted from the template's HTML structure)
2. **`notHidden` check**: Don't inject sections that are explicitly hidden by the user

## Impact
- Templates will now only render the sections they are designed to support
- If Template 2 only has Education, Skills, and Work Experience sections, the PDF will only include those sections, even if the user has Projects or Certifications data
- The preview and downloaded PDF will now match exactly
- No other functionality is affected

## Files Modified
- `backend/src/resume-builder/services/shared-renderer.ts` (lines 1043-1053)

## Testing Recommendations
1. Create a resume with all sections filled (Education, Skills, Experience, Projects, Certifications)
2. Use job optimization to create a tailored resume
3. Select Template 2 (or any template with limited sections)
4. Verify the preview shows only the template's sections
5. Download the PDF and verify it matches the preview exactly
6. Repeat with different templates to ensure the fix works universally
