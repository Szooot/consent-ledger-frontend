// Order matches the `Category` enum in consent-ledger/src/types/DatasetTypes.sol.
export const CATEGORIES = [
  "Other",
  "Medical",
  "Genetic",
  "Biometric",
  "Financial",
  "Location",
  "Behavioral",
  "Communication",
  "Demographic",
  "Employment",
  "Education",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_META: Record<Category, { emoji: string; sensitive: boolean; hint: string }> = {
  Other: { emoji: "📦", sensitive: false, hint: "Anything else" },
  Medical: { emoji: "🩺", sensitive: true, hint: "Health records, diagnoses" },
  Genetic: { emoji: "🧬", sensitive: true, hint: "DNA, genome data" },
  Biometric: { emoji: "🫆", sensitive: true, hint: "Fingerprints, face scans" },
  Financial: { emoji: "💳", sensitive: false, hint: "Transactions, balances" },
  Location: { emoji: "📍", sensitive: false, hint: "GPS traces, check-ins" },
  Behavioral: { emoji: "🧭", sensitive: false, hint: "Clicks, app usage" },
  Communication: { emoji: "💬", sensitive: false, hint: "Messages, calls, emails" },
  Demographic: { emoji: "👥", sensitive: false, hint: "Age, gender, household" },
  Employment: { emoji: "💼", sensitive: false, hint: "CV, work history" },
  Education: { emoji: "🎓", sensitive: false, hint: "Grades, courses" },
};

export function categoryIndex(category: Category) {
  return CATEGORIES.indexOf(category);
}

export function categoryFromIndex(index: number): Category {
  return CATEGORIES[index] ?? "Other";
}
