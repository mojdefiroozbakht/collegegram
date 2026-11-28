export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFC')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .trim()
    .replace(/^#+/, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, '\\$&');
}
