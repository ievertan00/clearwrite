export const practiceFocusAreas = [
  { id: "verb-tense", en: "Verb tense and aspect", zh: "动词时态", handbookTarget: "Verb Tense" },
  { id: "articles", en: "Article usage", zh: "冠词用法", handbookTarget: "Article Usage" },
  { id: "conjunctions", en: "Conjunctions and connectors", zh: "连词和连接词", handbookTarget: "Conjunction/Connector" },
  { id: "agreement", en: "Subject–verb agreement", zh: "主谓一致", handbookTarget: "Subject-Verb Agreement" },
  { id: "pronouns", en: "Pronoun reference", zh: "代词指代", handbookTarget: "Pronoun Usage" },
  { id: "prepositions", en: "Prepositions", zh: "介词", handbookTarget: "Preposition Usage" },
  { id: "modifiers", en: "Modifier placement", zh: "修饰语位置", handbookTarget: "Modifier Placement" },
  { id: "sentence-structure", en: "Sentence structure", zh: "句子结构", handbookTarget: "Sentence Structure" },
  { id: "parallelism", en: "Parallel structure", zh: "平行结构", handbookTarget: "Parallel Structure" },
  { id: "word-forms", en: "Word forms", zh: "词形", handbookTarget: "Word Form" },
  { id: "comparisons", en: "Comparisons", zh: "比较结构", handbookTarget: "Comparison" },
  { id: "negation", en: "Negation", zh: "否定", handbookTarget: "Negation" },
  { id: "voice", en: "Active and passive voice", zh: "主动和被动语态", handbookTarget: "Voice (Active/Passive)" },
  { id: "word-choice", en: "Word choice", zh: "选词", handbookTarget: "Word Choice" },
  { id: "collocations", en: "Collocations", zh: "词语搭配", handbookTarget: "Collocation" },
] as const;

export type PracticeFocusArea = (typeof practiceFocusAreas)[number]["id"];
export const practiceFocusShortcuts = practiceFocusAreas.slice(0, 3);
export const PRACTICE_FOCUS_DESCRIPTION_LIMIT = 500;

export function practiceFocusLabels(areas: readonly PracticeFocusArea[], language: "en" | "zh") {
  return practiceFocusAreas.filter(({ id }) => areas.includes(id)).map((area) => area[language]);
}
