# Plan: Structured Chapter/Topic Interview Editor

**What & why:** Replace the free-form `contenteditable` editor in `InterviewBuilder.tsx` with a structured **Chapter → Topic → Content Blocks** editor. On save, auto-generate `contentHtml` using H2/H3 tags so the existing public `InterviewDetailPage` accordion works with **zero changes** to the public page.

---

## New data model saved in `contentJson`

```ts
interface ContentBlock {
  id: string;
  type: 'text' | 'code' | 'image';
  html?: string;       // mini rich-text innerHTML
  language?: string;   // e.g. 'javascript'
  code?: string;
  url?: string;        // Cloudinary URL for images
  alt?: string;
}
interface Topic { id: string; title: string; blocks: ContentBlock[]; expanded: boolean; }
interface Chapter { id: string; title: string; topics: Topic[]; expanded: boolean; }
// contentJson = { chapters: Chapter[], mcqs: MCQItem[] }
// contentHtml = auto-generated via chaptersToHtml() on each save
```

---

## Steps

### Phase 1 — Types & helpers (top of `InterviewBuilder.tsx`)
1. Add `ContentBlock`, `Topic`, `Chapter` interfaces
2. Add `newChapter()`, `newTopic()`, `newBlock(type)` factories
3. Add `chaptersToHtml(chapters)` → each chapter becomes `<h2>title</h2>`, each topic becomes `<h3>title</h3>` + blocks as raw HTML / `<pre><code>` / `<img>`
4. Extract Cloudinary upload into standalone `uploadToCloudinary(file)` function (currently inline in `handleFileChange`)

### Phase 2 — State changes in `InterviewBuilder`
5. Replace `editorRef = useRef<HTMLDivElement>()` with `[chapters, setChapters] = useState<Chapter[]>([])`
6. Update `useEffect` load → if `contentJson.chapters` array exists, use it; else `setChapters([])` (discard old free-form HTML per user decision)
7. Update `handlePublish` → `contentHtml = chaptersToHtml(chapters)`; `contentJson = { chapters: stripped_of_expanded, mcqs: stripped_of_expanded }`

### Phase 3 — New sub-components (all inside `InterviewBuilder.tsx`)
8. `MiniToolbar` — bold, italic, underline, bullet list, ordered list, link (uses existing `ToolBtn` + `document.execCommand`)
9. `TextBlockEditor` — `contenteditable` div + `MiniToolbar`, syncs innerHTML to `block.html`
10. `CodeBlockEditor` — language `<select>` + `<textarea>`
11. `ImageBlockEditor` — file input → Cloudinary upload → shows preview
12. `TopicCard` — title input + block list + "Add Text / Add Code / Add Image" buttons
13. `ChapterCard` — title input + list of `TopicCard`s + "Add Topic" + up/down + delete

### Phase 4 — Content tab UI replacement
14. Replace the `contenteditable` div area with `chapters.map(ch => <ChapterCard .../>)` + "**+ Add Chapter**" button

### Phase 5 — Verification (no public page changes needed)
15. Confirm `parseSections()` still maps H2→chapter, H3→numbered sidebar topics
16. Confirm code blocks and images render correctly in public page prose

---

## Relevant files
- `frontend/src/pages/resources/author/interview/InterviewBuilder.tsx` — **major rewrite of content tab** (Phases 1–4)
- `frontend/src/pages/resources/public/InterviewDetailPage.tsx` — **no changes needed**
- `frontend/src/pages/resources/services/authorService.ts` — no changes needed

---

## Verification
1. Create a guide with 2 chapters, 3 topics each, one of each block type (text/code/image) — save
2. Visit public `/resources/interviews/[slug]` → accordion sidebar shows chapter names with `1. Topic…` numbered sub-items
3. Content area renders: styled text, syntax-highlighted code blocks with copy button, full-width images
4. MCQ tab still works independently

---

## Decisions
- Old posts: start fresh with empty chapters (old contentHtml discarded) ✅
- Topic text editing: mini rich-text toolbar (execCommand) ✅
- Images: Cloudinary, same cloud name / upload preset, folder `interviews` ✅
- Reorder: simple up/down arrow buttons (no drag-and-drop)
- **Out of scope**: live preview inside editor, drag-and-drop, legacy post migration

---

## chaptersToHtml reference implementation

```ts
function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function chaptersToHtml(chapters: Chapter[]): string {
  return chapters.map(ch => {
    const topicsHtml = ch.topics.map(t => {
      const blocksHtml = t.blocks.map(b => {
        if (b.type === 'text')  return b.html ?? '';
        if (b.type === 'code')  return `<pre><code class="language-${b.language ?? 'text'}">${escapeHtml(b.code ?? '')}</code></pre>`;
        if (b.type === 'image') return `<img src="${b.url}" alt="${b.alt ?? ''}" />`;
        return '';
      }).join('');
      return `<h3>${t.title}</h3>${blocksHtml}`;
    }).join('');
    return `<h2>${ch.title}</h2>${topicsHtml}`;
  }).join('');
}
```

---

## Editor UI wireframe

```
[+ Add Chapter]

┌──────────────────────────────────────────────────────────┐
│ 📂 [Chapter title input]              [▲] [▼] [🗑 Delete] │
│                                                           │
│   ┌────────────────────────────────────────────────────┐  │
│   │ 📝 [Topic title input]          [▲] [▼] [🗑 Delete] │  │
│   │                                                    │  │
│   │   [B] [I] [U] [•] [1.] [🔗]  ← MiniToolbar        │  │
│   │   ┌────────────────────────────────────────────┐   │  │
│   │   │ contenteditable text block                 │   │  │
│   │   └────────────────────────────────────────────┘   │  │
│   │   ┌────────────────────────────────────────────┐   │  │
│   │   │ [lang ▼]  textarea for code                │   │  │
│   │   └────────────────────────────────────────────┘   │  │
│   │   ┌────────────────────────────────────────────┐   │  │
│   │   │ [Upload Image]  or  [preview img]          │   │  │
│   │   └────────────────────────────────────────────┘   │  │
│   │   [+ Add Text]  [+ Add Code]  [+ Add Image]        │  │
│   └────────────────────────────────────────────────────┘  │
│                                                           │
│   [+ Add Topic]                                           │
└──────────────────────────────────────────────────────────┘
```
