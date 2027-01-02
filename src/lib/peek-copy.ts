export interface PeekCopy {
  readonly line: string;
  readonly state: string;
  readonly openLabel?: string;
}

const COPY: Record<string, PeekCopy> = {
  "tic-tac-toe": {
    line: "Your fourth move erases your first.",
    state: "Open to everyone. No account, on any phone or computer.",
    openLabel: "Play it",
  },
  "gambit-deck": {
    line: "Chess, but the cards decide how you move.",
    state:
      "Open to everyone. The rules are settled; the deck is still being tuned.",
    openLabel: "Play it",
  },
  burned: {
    line: "Your year with AI, read on your own computer.",
    state: "It works on our machines. Putting it online is what is left.",
  },
  benxer: {
    line: "The best AI depends on what you need.",
    state:
      "It runs today with real published results. It is not online yet.",
  },
  triail: {
    line: "Test AI on the questions you care about.",
    state:
      "You can write a test and compare answers on our machines. Hosting comes next.",
  },
  qart: {
    line: "A painting you can scan.",
    state:
      "The studio is open. Accounts and change-after-print links are not hosted yet.",
  },
  bloxs: {
    line: "Interface parts for AI agents. Copy them, own them.",
    state:
      "The library runs. It stays private until we can say where every line came from.",
  },
  linkup: {
    line: "Meet a stranger. Leave whenever you like.",
    state: "It works. It opens once we know how to keep people safe in it.",
  },
  putarenfe: {
    line: "How late do Spanish trains really run?",
    state: "Open on bundled official data. The live train feeds are off.",
  },
};

export const PEEK_COPY: Readonly<Record<string, PeekCopy>> = COPY;

export function getPeekCopy(projectId: string): PeekCopy | undefined {
  return COPY[projectId];
}
