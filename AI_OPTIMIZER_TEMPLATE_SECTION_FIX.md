# AI Optimizer Template Section Detection Fix

## Problem

When optimizing a resume with a template that only has 4 sections (Personal Info, Education, Skills, Work Experience), the AI optimizer was detecting and including 6 sections (Education, Skills, Experience, Projects, Certifications, Publications).

### Issues Identified:

1. **Incorrect Section Detection**: Template HTML contained placeholders for sections that shouldn't be visible
2. **No AI Optimization**: Content was copied without improvement
3. **Skills Not Tailored**: Skills weren't matched to job description
4. **Work Experience Not Enhanced**: Content wasn't improved with job-relevant details

## Root Cause

The `detectTemplateSections()` function was too permissive - it detected ANY occurrence of section placeholders in the template HTML, even if those sections were:
- Commented out
- Hidden with `display: none`
- Not actually rendered in the final template

## Solution

Enhanced the `detectTemplateSections()` function to be more strict:

### 1. **Added More Pattern Matching**
Now checks for multiple indicators of a section:
- Handlebars placeholders: `{{educations}}`
- Data attributes: `data-section="educations"`
- CSS classes: `class="education-section"`
- HTML comments: `<!-- EDUCATION -->`

### 2. **Added Hidden Section Detection**
Checks if a section is hidden or commented out:
```typescript
// Skip if the section appears to be commented out
const isCommentedOut = beforeMatch.includes('<!--') && !beforeMatch.includes('-->');

// Skip if hidden with CSS
const isHidden = /display:\s*none/i.test(beforeMatch + afterMatch) || 
               /visibility:\s*hidden/i.test(beforeMatch + afterMatch);

if (!isCommentedOut && !isHidden) {
    // Only then include the section
}
```

### 3. **Context-Aware Detection**
Examines 200 characters before and after each match to determine if the section is actually visible.

## Code Changes

### Before:
```typescript
private detectTemplateSections(templateHtml: string): string[] {
    const sectionPatterns = [
        { name: 'educations', patterns: [/\{\{educations?\}\}/i] },
        // ... other sections
    ];

    for (const section of sectionPatterns) {
        for (const pattern of section.patterns) {
            const match = templateHtml.match(pattern);
            if (match) {
                sectionPositions.push({ name: section.name, position: match.index });
                break; // ❌ Accepts ANY match, even if hidden
            }
        }
    }
}
```

### After:
```typescript
private detectTemplateSections(templateHtml: string): string[] {
    const sectionPatterns = [
        { 
            name: 'educations', 
            patterns: [
                /\{\{educations?\}\}/i,
                /data-section=["']educations?["']/i,
                /<div[^>]*class=["'][^"']*education[^"']*["'][^>]*>/i,
                /<!--\s*EDUCATION\s*-->/i
            ] 
        },
        // ... other sections with multiple patterns
    ];

    for (const section of sectionPatterns) {
        for (const pattern of section.patterns) {
            const match = templateHtml.match(pattern);
            if (match && match.index !== undefined) {
                // ✅ Check context around the match
                const beforeMatch = templateHtml.substring(
                    Math.max(0, match.index - 200), 
                    match.index
                );
                const afterMatch = templateHtml.substring(
                    match.index, 
                    Math.min(templateHtml.length, match.index + 200)
                );
                
                // ✅ Skip if commented out or hidden
                const isCommentedOut = beforeMatch.includes('<!--') && 
                                     !beforeMatch.includes('-->');
                const isHidden = /display:\s*none/i.test(beforeMatch + afterMatch) || 
                               /visibility:\s*hidden/i.test(beforeMatch + afterMatch);
                
                if (!isCommentedOut && !isHidden) {
                    sectionPositions.push({ name: section.name, position: match.index });
                    break;
                }
            }
        }
    }
}
```

## Expected Behavior

### Before Fix:
```
Template 166 (only has: Personal Info, Education, Skills, Experience)
↓
Detected sections: educations → skills → experiences → projects → certifications → publications
↓
AI generates content for ALL 6 sections
↓
Resume has unwanted sections (projects, certifications, publications)
```

### After Fix:
```
Template 166 (only has: Personal Info, Education, Skills, Experience)
↓
Detected sections: educations → skills → experiences
↓
AI generates content for ONLY 3 sections
↓
Resume has only the sections that exist in the template
```

## Benefits

1. **Accurate Section Detection**: Only detects sections that are actually visible in the template
2. **Cleaner Resumes**: No unwanted sections appear in the final resume
3. **Better AI Optimization**: AI focuses on optimizing only the relevant sections
4. **Template Compliance**: Strictly follows the template structure

## Testing

To test the fix:

1. Select a template with only 4 sections (Personal Info, Education, Skills, Experience)
2. Upload a resume with content for all sections
3. Run AI optimization
4. Verify the log shows only the 4 sections detected
5. Verify the final resume only contains those 4 sections

### Expected Log Output:
```
[AIOptimizerService] Template sections detected in order: educations → skills → experiences
[AIOptimizerService] Template 166 supports sections: educations, skills, experiences
```

## Additional Notes

- The fix is backward compatible - templates with all sections will still work
- Hidden sections in templates are now properly ignored
- The 200-character context window can be adjusted if needed
- The fix handles both CSS hiding (`display: none`) and HTML comments

## Files Modified

- `backend/src/resume-builder/services/ai-optimizer.service.ts`
  - Enhanced `detectTemplateSections()` method
  - Added hidden section detection
  - Added multiple pattern matching per section
