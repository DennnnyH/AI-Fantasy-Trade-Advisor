export type ExplanationRequest = {
  facts: string[];
  estimates: string[];
};

export type ExplanationResult = {
  provider: "rules";
  openaiUsed: false;
  text: string;
};

export type ExplanationProvider = {
  id: "rules";
  available: true;
  explain(input: ExplanationRequest): Promise<ExplanationResult>;
};

export function createExplanationProvider(): ExplanationProvider {
  return {
    id: "rules",
    available: true,
    async explain(input) {
      const facts = input.facts.length
        ? `Verified facts: ${input.facts.join(" ")}`
        : "Verified facts: none supplied.";
      const estimates = input.estimates.length
        ? `Estimates: ${input.estimates.join(" ")}`
        : "Estimates: none supplied.";
      return {
        provider: "rules",
        openaiUsed: false,
        text: `${facts} ${estimates} Projections are estimates, not guaranteed outcomes.`,
      };
    },
  };
}
