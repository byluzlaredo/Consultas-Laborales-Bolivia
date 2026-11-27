export interface ExpectedRagSource {
  normativaContains: string;
  articuloContains?: string;
}

export interface RagCitationForEvaluation {
  normativa: string;
  articulo: string;
}

export interface RagCaseEvaluation {
  matchedExpectedSources: ExpectedRagSource[];
  matchedCitations: RagCitationForEvaluation[];
  precision: number;
  recall: number;
}

const normalize = (value: string): string => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('es-BO')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const matchesExpectedSource = (
  citation: RagCitationForEvaluation,
  expected: ExpectedRagSource
): boolean => normalize(citation.normativa).includes(normalize(expected.normativaContains))
  && (!expected.articuloContains
    || normalize(citation.articulo).includes(normalize(expected.articuloContains)));

export const evaluateRagCitations = (
  expectedSources: ExpectedRagSource[],
  citations: RagCitationForEvaluation[]
): RagCaseEvaluation => {
  const unmatchedCitations = new Set(citations.map((_citation, index) => index));
  const matchedExpectedSources: ExpectedRagSource[] = [];
  const matchedCitations: RagCitationForEvaluation[] = [];

  for (const expected of expectedSources) {
    const citationIndex = [...unmatchedCitations].find((index) =>
      matchesExpectedSource(citations[index], expected)
    );
    if (citationIndex === undefined) continue;

    unmatchedCitations.delete(citationIndex);
    matchedExpectedSources.push(expected);
    matchedCitations.push(citations[citationIndex]);
  }

  return {
    matchedExpectedSources,
    matchedCitations,
    precision: citations.length === 0 ? 0 : matchedCitations.length / citations.length,
    recall: expectedSources.length === 0 ? 1 : matchedExpectedSources.length / expectedSources.length,
  };
};
