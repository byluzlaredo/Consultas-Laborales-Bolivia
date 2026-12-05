export const normalizeTextForSave = (value: string): string =>
  String(value ?? '').replace(/[ \t]{2,}/g, ' ').replace(/^\s+|\s+$/g, '');

export const normalizeMultilineTextForSave = (value: string): string =>
  String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\s+|\s+$/g, '');
