export const normalizeTextField = (value: string): string =>
  value
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+\n/g, '\n')
    .replace(/^\s+/, '');

export const normalizeTextForSave = (value: string): string =>
  normalizeTextField(value).replace(/\s+/g, ' ').trim();

export const normalizeMultilineTextForSave = (value: string): string =>
  value
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\s+|\s+$/g, '');
