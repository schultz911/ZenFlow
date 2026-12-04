const pluralRules = new Intl.PluralRules('en-US');

/** Format a count with locale-aware singular/plural noun selection. */
export function formatCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${pluralRules.select(count) === 'one' ? singular : plural}`;
}
