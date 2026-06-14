import { readFileSync } from "fs";
import path from "path";

/**
 * Load relevant Venice skills (SKILL.md files) so the agent can use them
 * as augmented context when interacting with the Venice API.
 *
 * Skills should be cloned from https://github.com/veniceai/skills
 * into the `docs/venice-skills/` directory.
 */
export function loadVeniceSkills(): string {
  const skillsDir = path.join(process.cwd(), "docs", "venice-skills");
  const relevantSkills = [
    "venice-chat/SKILL.md",
    "venice-x402/SKILL.md",
    "venice-augment/SKILL.md",
  ];

  return relevantSkills
    .map((skillFile) => {
      try {
        return readFileSync(path.join(skillsDir, skillFile), "utf-8");
      } catch {
        return `/* ${skillFile} not found – clone veniceai/skills into docs/venice-skills */`;
      }
    })
    .join("\n\n");
}
