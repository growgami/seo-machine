import type { BrandConfig } from "./types";

// Bundled at build time. Bun supports text imports natively; Node 22 needs
// the file to be loaded via fs/readFileSync. We embed the markdown directly
// here to keep the package zero-IO and runtime-safe in both environments.
export const DEFAULT_EDITORIAL_GUIDELINES = `# Editorial Guidelines

_Brand-neutral defaults — replace with your own house style via \`/admin/brand\`._

## 1. Top-Line Guidance

A good article:

- Has editorial polish that feels human and considered
- Balances technical clarity with narrative cohesion
- Uses research to establish credibility
- Prioritises insight over enthusiasm
- Makes the brand feel inevitable, not advertised

## 2. Paragraph Style

### 2.1 Overall Rhythm

- Maintain consistent pacing
- Build complexity gradually
- Ensure logical flow from one section to the next

### 2.2 Section Intros

Each section intro must:

- Create context (what is happening in the market)
- Set stakes (why does this matter)
- Lead into detail (what does this mean / how does it work)
- Avoid repetitive, formulaic openings

### 2.3 Construction

- Avoid extremely short paragraphs unless making a deliberate point
- Avoid stacking multiple new concepts in a single paragraph

## 3. Tone & Language

### 3.1 Do Not

- Start paragraphs with cliché generalities ("In today's world…")
- Use em dashes
- Use horizontal section dividers
- Use filler phrases ("as technology advances", "let's dive in")
- Use hype language ("revolutionary", "game-changing", "disruptive")
- Use buzzword stacking or vague platitudes
- Introduce new concepts in the conclusion

### 3.2 Preferred Voice

- Measured and analytical
- Calm, precise, and confident
- Friendly without being conversational
- Educational without condescending
- Narrative without being flowery
- Focused on operational and economic realities

### 3.3 Consistency

- Use American English
- Never anthropomorphise abstractions
- Use specific numbers and named entities over generic claims

## 4. Structural Requirements

### Introduction (First Three Paragraphs)

- **Paragraph 1 — Data Anchor.** Max 200 characters. No bold. Open with the most concrete fact, statistic, or named claim from the research. Never open with contextual preamble.
- **Paragraph 2 — The Answer.** Max 300 characters. Bold the entire paragraph. Directly answer the title in standard sentence case.
- **Paragraph 3 — The Roadmap.** Max 250 characters. No bold. Tell the reader what they will learn and encourage them to keep reading.
- **Immediately after Paragraph 3 — Key Takeaways.** A bolded title (no heading tag) followed by exactly three bullets. Each bullet must be a punchy single-line summary of 100 characters or fewer.

### Body

- **Sentence length.** No sentence may exceed 22 words. This is an upper limit, not a target — shorter sentences are better. Split any sentence over the limit.
- **Paragraph length.** No body paragraph may exceed 300 characters. Split any paragraph that does.
- **Bold threading.** One key sentence per paragraph should be bolded so a skim-reader can follow the thread.
- **Data density.** Every H2 section must include at least one specific data point, named entity, or verifiable fact from the research.
- **Skim test.** Reading only the bolded text should give an accurate understanding of the entire article.

### Formatting

- Use H1 (\`#\`) for the title
- Use H2 (\`##\`) for main sections
- Use H3 (\`###\`) for subsections
- Never include placeholder text such as \`[insert image]\`
- Never include numbered citations such as \`[1]\`, footnotes, or a references section — this is a blog article, not an academic paper
- Convert relative dates ("last week") to absolute dates ("in October 2025")
`;

export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  id: "default",
  brandName: "Acme",
  brandUrl: "https://example.com",
  brandDescription:
    "Acme builds practical products for modern teams. Configure this in /admin/brand to describe what your brand does, who it serves, and what it stands for.",
  brandVoice:
    "Calm, authoritative, and useful. Educational without being condescending. Specific without being jargon-heavy. We prefer concrete numbers and named examples over generic claims.",
  targetAudience:
    "Operators, founders, and practitioners who care about the topic and want substance over hype.",
  editorialGuidelines: DEFAULT_EDITORIAL_GUIDELINES,
  mentalModel: {
    identity: "Acme is the trusted source on this topic.",
    voice: "No hype. No exclamation marks. No jargon for jargon's sake.",
    audience:
      "Operators and practitioners who already know the basics and want depth.",
  },
  bannedWords: [
    "Revolutionary",
    "Game-changer",
    "Disruptive",
    "Synergy",
    "Cutting-edge",
  ],
  requiredTerminology: [],
  schemaOrgOrg: {
    name: "Acme",
    url: "https://example.com",
    logo: "https://example.com/logo.png",
    sameAs: [],
  },
  publisherPathTemplate: "/blog/{slug}",
  defaultAuthor: "Acme Editorial",
  defaultTopics: [],
  introFormula: {
    p1MaxChars: 200,
    p2MaxChars: 300,
    p3MaxChars: 250,
    takeawayCount: 3,
    takeawayMaxChars: 100,
    sentenceMaxWords: 22,
    paragraphMaxChars: 300,
  },
  rubricWeights: {
    brief_fidelity: 3,
    editorial_compliance: 3,
    audience_comprehension: 2,
    brand_voice: 2,
    seo_technical: 1,
  },
  updatedAt: new Date(0),
  updatedBy: "system",
};
