"use client";

import { useState, useTransition } from "react";

import type {
  BrandConfig,
  BrandConfigInput,
  RequiredTerm,
} from "@seo-machine/brand-config";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { updateBrandConfigAction } from "../_actions";

interface Props {
  initial: BrandConfig;
}

function parseTermLines(text: string): RequiredTerm[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const colon = line.indexOf(":");
      if (colon === -1) return { term: line };
      return {
        term: line.slice(0, colon).trim(),
        note: line.slice(colon + 1).trim() || undefined,
      };
    });
}

function formatTermLines(terms: RequiredTerm[]): string {
  return terms
    .map((t) => (t.note ? `${t.term}: ${t.note}` : t.term))
    .join("\n");
}

function parseLines(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function BrandConfigForm({ initial }: Props) {
  const [pending, startTransition] = useTransition();

  // Flatten state for the form
  const [brandName, setBrandName] = useState(initial.brandName);
  const [brandUrl, setBrandUrl] = useState(initial.brandUrl);
  const [brandDescription, setBrandDescription] = useState(
    initial.brandDescription,
  );
  const [brandVoice, setBrandVoice] = useState(initial.brandVoice);
  const [targetAudience, setTargetAudience] = useState(initial.targetAudience);
  const [editorialGuidelines, setEditorialGuidelines] = useState(
    initial.editorialGuidelines,
  );

  const [identity, setIdentity] = useState(initial.mentalModel.identity);
  const [voice, setVoice] = useState(initial.mentalModel.voice);
  const [audience, setAudience] = useState(initial.mentalModel.audience);

  const [bannedWordsText, setBannedWordsText] = useState(
    initial.bannedWords.join(", "),
  );
  const [requiredTerminologyText, setRequiredTerminologyText] = useState(
    formatTermLines(initial.requiredTerminology),
  );

  const [orgName, setOrgName] = useState(initial.schemaOrgOrg.name);
  const [orgUrl, setOrgUrl] = useState(initial.schemaOrgOrg.url);
  const [orgLogo, setOrgLogo] = useState(initial.schemaOrgOrg.logo);
  const [orgSameAsText, setOrgSameAsText] = useState(
    (initial.schemaOrgOrg.sameAs ?? []).join("\n"),
  );

  const [publisherPathTemplate, setPublisherPathTemplate] = useState(
    initial.publisherPathTemplate,
  );
  const [defaultAuthor, setDefaultAuthor] = useState(initial.defaultAuthor);
  const [defaultTopicsText, setDefaultTopicsText] = useState(
    initial.defaultTopics.join(", "),
  );

  const [p1, setP1] = useState(initial.introFormula.p1MaxChars);
  const [p2, setP2] = useState(initial.introFormula.p2MaxChars);
  const [p3, setP3] = useState(initial.introFormula.p3MaxChars);
  const [takeawayCount, setTakeawayCount] = useState(
    initial.introFormula.takeawayCount,
  );
  const [takeawayMaxChars, setTakeawayMaxChars] = useState(
    initial.introFormula.takeawayMaxChars,
  );
  const [sentenceMaxWords, setSentenceMaxWords] = useState(
    initial.introFormula.sentenceMaxWords,
  );
  const [paragraphMaxChars, setParagraphMaxChars] = useState(
    initial.introFormula.paragraphMaxChars,
  );

  const [rwBrief, setRwBrief] = useState(initial.rubricWeights.brief_fidelity);
  const [rwEdit, setRwEdit] = useState(
    initial.rubricWeights.editorial_compliance,
  );
  const [rwAud, setRwAud] = useState(
    initial.rubricWeights.audience_comprehension,
  );
  const [rwBrand, setRwBrand] = useState(initial.rubricWeights.brand_voice);
  const [rwSeo, setRwSeo] = useState(initial.rubricWeights.seo_technical);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: BrandConfigInput = {
      brandName,
      brandUrl,
      brandDescription,
      brandVoice,
      targetAudience,
      editorialGuidelines,
      mentalModel: { identity, voice, audience },
      bannedWords: parseLines(bannedWordsText),
      requiredTerminology: parseTermLines(requiredTerminologyText),
      schemaOrgOrg: {
        name: orgName,
        url: orgUrl,
        logo: orgLogo,
        sameAs: parseLines(orgSameAsText),
      },
      publisherPathTemplate,
      defaultAuthor,
      defaultTopics: parseLines(defaultTopicsText),
      introFormula: {
        p1MaxChars: Number(p1),
        p2MaxChars: Number(p2),
        p3MaxChars: Number(p3),
        takeawayCount: Number(takeawayCount),
        takeawayMaxChars: Number(takeawayMaxChars),
        sentenceMaxWords: Number(sentenceMaxWords),
        paragraphMaxChars: Number(paragraphMaxChars),
      },
      rubricWeights: {
        brief_fidelity: Number(rwBrief),
        editorial_compliance: Number(rwEdit),
        audience_comprehension: Number(rwAud),
        brand_voice: Number(rwBrand),
        seo_technical: Number(rwSeo),
      },
    };

    startTransition(async () => {
      try {
        await updateBrandConfigAction(payload);
        toast.success("Brand config saved. Backend cache invalidated.");
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to save brand config",
        );
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <Section title="Identity">
        <Field label="Brand name">
          <Input
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            required
          />
        </Field>
        <Field label="Brand URL">
          <Input
            value={brandUrl}
            onChange={(e) => setBrandUrl(e.target.value)}
            required
          />
        </Field>
        <Field label="One-paragraph description (used by writer + planner)">
          <Textarea
            rows={3}
            value={brandDescription}
            onChange={(e) => setBrandDescription(e.target.value)}
          />
        </Field>
        <Field label="Brand voice">
          <Textarea
            rows={4}
            value={brandVoice}
            onChange={(e) => setBrandVoice(e.target.value)}
          />
        </Field>
        <Field label="Target audience">
          <Textarea
            rows={2}
            value={targetAudience}
            onChange={(e) => setTargetAudience(e.target.value)}
          />
        </Field>
      </Section>

      <Section title="Editor Mental Model (used by Step 4 editor pass)">
        <Field label="Identity statement">
          <Input
            value={identity}
            onChange={(e) => setIdentity(e.target.value)}
          />
        </Field>
        <Field label="Voice principle">
          <Input value={voice} onChange={(e) => setVoice(e.target.value)} />
        </Field>
        <Field label="Audience">
          <Input
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
          />
        </Field>
      </Section>

      <Section title="Editorial Guidelines (markdown — injected as global context)">
        <Textarea
          rows={16}
          value={editorialGuidelines}
          onChange={(e) => setEditorialGuidelines(e.target.value)}
          className="font-mono text-xs"
        />
      </Section>

      <Section title="Banned Words">
        <Textarea
          rows={3}
          value={bannedWordsText}
          onChange={(e) => setBannedWordsText(e.target.value)}
          placeholder="Comma-separated, e.g. Revolutionary, Game-changer"
        />
      </Section>

      <Section title="Required Terminology">
        <Textarea
          rows={4}
          value={requiredTerminologyText}
          onChange={(e) => setRequiredTerminologyText(e.target.value)}
          placeholder={
            "One per line. Format: term: optional note\nexample:\nonchain: one word, lowercase\nUSD₮: stylized T symbol"
          }
          className="font-mono text-xs"
        />
      </Section>

      <Section title="schema.org Organization">
        <Field label="Organization name">
          <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} />
        </Field>
        <Field label="URL">
          <Input value={orgUrl} onChange={(e) => setOrgUrl(e.target.value)} />
        </Field>
        <Field label="Logo URL">
          <Input value={orgLogo} onChange={(e) => setOrgLogo(e.target.value)} />
        </Field>
        <Field label="sameAs (one URL per line)">
          <Textarea
            rows={3}
            value={orgSameAsText}
            onChange={(e) => setOrgSameAsText(e.target.value)}
          />
        </Field>
      </Section>

      <Section title="Publisher Defaults">
        <Field label="Publisher path template (e.g. /blog/{slug})">
          <Input
            value={publisherPathTemplate}
            onChange={(e) => setPublisherPathTemplate(e.target.value)}
          />
        </Field>
        <Field label="Default author">
          <Input
            value={defaultAuthor}
            onChange={(e) => setDefaultAuthor(e.target.value)}
          />
        </Field>
        <Field label="Default topics (comma-separated)">
          <Input
            value={defaultTopicsText}
            onChange={(e) => setDefaultTopicsText(e.target.value)}
          />
        </Field>
      </Section>

      <Section title="Intro Formula">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <NumField label="P1 max chars" value={p1} setValue={setP1} />
          <NumField label="P2 max chars" value={p2} setValue={setP2} />
          <NumField label="P3 max chars" value={p3} setValue={setP3} />
          <NumField
            label="Takeaway count"
            value={takeawayCount}
            setValue={setTakeawayCount}
          />
          <NumField
            label="Takeaway max chars"
            value={takeawayMaxChars}
            setValue={setTakeawayMaxChars}
          />
          <NumField
            label="Sentence max words"
            value={sentenceMaxWords}
            setValue={setSentenceMaxWords}
          />
          <NumField
            label="Paragraph max chars"
            value={paragraphMaxChars}
            setValue={setParagraphMaxChars}
          />
        </div>
      </Section>

      <Section title="Rubric Weights">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          <NumField
            label="Brief fidelity"
            value={rwBrief}
            setValue={setRwBrief}
          />
          <NumField
            label="Editorial compliance"
            value={rwEdit}
            setValue={setRwEdit}
          />
          <NumField
            label="Audience comprehension"
            value={rwAud}
            setValue={setRwAud}
          />
          <NumField label="Brand voice" value={rwBrand} setValue={setRwBrand} />
          <NumField label="SEO technical" value={rwSeo} setValue={setRwSeo} />
        </div>
      </Section>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save brand config"}
        </Button>
      </div>
    </form>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-lg border p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium">{label}</Label>
      {children}
    </div>
  );
}

function NumField({
  label,
  value,
  setValue,
}: {
  label: string;
  value: number;
  setValue: (n: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium">{label}</Label>
      <Input
        type="number"
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
      />
    </div>
  );
}
