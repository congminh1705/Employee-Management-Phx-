
export const GENDER_MALE = 1;
export const GENDER_FEMALE = 0;

export const GENDER_MALE_LABEL = "Nam";
export const GENDER_FEMALE_LABEL = "Nữ";


export function genderCodeToLabel(
  code: number | null | undefined
): string {
  if (code === GENDER_MALE) return GENDER_MALE_LABEL;
  if (code === GENDER_FEMALE) return GENDER_FEMALE_LABEL;
  return "";
}


export function genderLabelToCode(
  label: string
): number | undefined {
  if (label === GENDER_MALE_LABEL) return GENDER_MALE;
  if (label === GENDER_FEMALE_LABEL) return GENDER_FEMALE;
  return undefined;
}
