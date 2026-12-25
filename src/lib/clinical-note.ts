export const sections = ["subjective","objective","assessment","plan"] as const;
export type NoteSections = Record<typeof sections[number],string>;
export const emptyNote = ():NoteSections => ({subjective:"",objective:"",assessment:"",plan:""});
export function validateNote(value: unknown): NoteSections | null {
  if (!value || typeof value !== "object") return null;
  const note = value as Record<string,unknown>;
  if(Object.keys(note).length !== 4 || !sections.every(k=>typeof note[k]==="string" && (note[k] as string).trim().length>0 && (note[k] as string).length<=12000)) return null;
  return Object.fromEntries(sections.map(k=>[k,(note[k] as string).trim()])) as NoteSections;
}
