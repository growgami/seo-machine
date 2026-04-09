import { getBrandConfig } from "../../../db/brand-config-reader";
import { type ContextFile, ContextRepository } from "./index";

/**
 * Build the default global context files for a workflow. The editorial
 * guidelines body comes from the brand config (Postgres), so changes in
 * /admin/brand take effect on the next workflow start.
 */
export async function buildDefaultGlobalContexts(): Promise<ContextFile[]> {
  const brand = await getBrandConfig();
  return [
    {
      id: "editorial-guidelines",
      name: "Editorial Guidelines",
      content: `<Guidelines>\n${brand.editorialGuidelines}\n</Guidelines>`,
      scope: "global",
      isDefault: true,
    },
  ];
}

/**
 * Ensure default context files exist for a specific workflow.
 * Called when workflow metadata is saved.
 * Always creates/updates the default context files.
 */
export async function ensureDefaultContexts(workflowId: string): Promise<void> {
  const defaults = await buildDefaultGlobalContexts();
  for (const context of defaults) {
    await ContextRepository.set(workflowId, context);
  }
  console.log(
    `[ContextRepository] Created/updated context files for workflow ${workflowId}`,
  );
}
