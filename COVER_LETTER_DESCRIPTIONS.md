# Cover Letter Template Descriptions

## Updated Descriptions

### 1. Professional Cover Letter (Formal)
**Description:** Classic and formal design perfect for corporate, finance, and traditional industries. Features a clean layout with professional typography that emphasizes your qualifications and experience.

**Best for:**
- Corporate positions
- Finance and banking roles
- Legal professions
- Government positions
- Traditional industries

**Sample Profile:** John Anderson - Senior Software Engineer

---

### 2. Modern Cover Letter (Modern)
**Description:** Contemporary design with gradient header and modern typography, ideal for tech startups, creative agencies, and innovative companies. Balances professionalism with a fresh, forward-thinking aesthetic.

**Best for:**
- Tech startups
- Software development roles
- Product management
- Creative agencies
- Innovation-focused companies

**Sample Profile:** Sarah Mitchell - Product Manager

---

### 3. Creative Cover Letter (Creative)
**Description:** Stylish and eye-catching design with accent colors and unique formatting, perfect for design, marketing, and creative roles. Makes a memorable impression while maintaining professional credibility.

**Best for:**
- Design positions (UX/UI, Graphic Design)
- Marketing and advertising roles
- Creative agencies
- Media and entertainment
- Brand management

**Sample Profile:** Michael Chen - UX Designer

---

## How to Update the Database

To update the descriptions in your database, run:

```bash
cd backend
npm run update:cover-letter-descriptions
```

This will update all three cover letter template descriptions in the `md.templates` table.

## Files Modified

1. `backend/src/db/seed-cover-letter-templates.ts` - Updated seed file with new descriptions
2. `backend/src/db/update-cover-letter-descriptions.ts` - New script to update existing templates
3. `backend/package.json` - Added `update:cover-letter-descriptions` script
4. `frontend/src/pages/job-seeker/cover-letters/TemplateSelection.tsx` - Updated sample data with new names
5. `frontend/src/pages/job-seeker/cover-letters/components/TemplateCard.tsx` - Updated sample data with new names
