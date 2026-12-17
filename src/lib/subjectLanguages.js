export const LANGUAGE_LABEL = { en: 'English', hi: 'Hindi', both: 'English and Hindi' };

// The subject's language rule decides which languages the API will accept for its content.
export const languagesFor = (requirement) => {
  if (requirement === 'both') return ['both'];
  if (requirement === 'en_only') return ['en'];
  if (requirement === 'hi_only') return ['hi'];
  return ['en', 'hi', 'both'];
};
