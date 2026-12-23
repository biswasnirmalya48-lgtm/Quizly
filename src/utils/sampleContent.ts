import type { StudySet } from '../types';

export interface SampleNoteOption {
  id: string;
  label: string;
  subject: string;
  content: string;
}

export const SAMPLE_NOTE_OPTIONS: SampleNoteOption[] = [
  {
    id: 'bio-respiration',
    label: 'Cellular respiration',
    subject: 'Biology',
    content: `Cellular Respiration — Lecture Notes

1. Overview
Cellular respiration is the set of metabolic reactions that convert chemical energy from glucose into adenosine triphosphate (ATP), releasing waste products including carbon dioxide and water. The overall equation for aerobic respiration is: C6H12O6 + 6O2 -> 6CO2 + 6H2O + ATP.

2. Glycolysis
Glycolysis takes place in the cytoplasm and does not require oxygen (anaerobic). One six-carbon glucose molecule is split into two three-carbon pyruvate molecules. It yields a net gain of 2 ATP molecules and 2 NADH electron carriers.

3. The Citric Acid Cycle (Krebs Cycle)
In the presence of oxygen, pyruvate enters the mitochondrial matrix and is converted into acetyl-CoA before entering the citric acid cycle. Each glucose molecule drives two turns of the cycle, releasing CO2 and generating NADH, FADH2, and 2 ATP (as GTP).

4. Oxidative Phosphorylation
Taking place across the inner mitochondrial membrane, the electron transport chain uses electrons from NADH and FADH2 to pump protons (H+) into the intermembrane space. As protons flow back through ATP synthase (chemiosmosis), roughly 28 to 32 ATP are generated. Oxygen serves as the final electron acceptor, combining with electrons and protons to form water.

5. Fermentation
When oxygen is unavailable, cells rely on fermentation to regenerate NAD+ so glycolysis can continue. Lactic acid fermentation occurs in human muscle cells during intense exercise, whereas alcoholic fermentation occurs in yeast, producing ethanol and CO2.`,
  },
  {
    id: 'cs-http',
    label: 'HTTP fundamentals',
    subject: 'Computer Science',
    content: `HTTP and REST Fundamentals

1. Request-Response Model
HTTP (Hypertext Transfer Protocol) is a stateless application-layer protocol in which a client sends a structured request and a server returns a response. Statelessness means each request must carry all information needed to process it; cookies or tokens bridge session state.

2. Common HTTP Methods
- GET retrieves a representation of a resource and must be safe and idempotent (repeating it does not change server state).
- POST submits data to create a new resource or trigger a non-idempotent operation.
- PUT replaces a target resource entirely and is idempotent.
- PATCH applies partial modifications to a resource.
- DELETE removes a resource and is idempotent.

3. Status Code Families
- 2xx signals success (e.g., 200 OK, 201 Created, 204 No Content).
- 3xx signals redirection (e.g., 301 Moved Permanently, 304 Not Modified for caching).
- 4xx signals a client error (e.g., 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found).
- 5xx signals a server error (e.g., 500 Internal Server Error, 503 Service Unavailable).

4. Caching Headers
The Cache-Control header defines whether and how long responses can be cached. ETags provide unique version validators so clients can send If-None-Match requests and receive 304 Not Modified responses without re-downloading unchanged bodies.`,
  },
  {
    id: 'econ-elasticity',
    label: 'Price elasticity',
    subject: 'Economics',
    content: `Price Elasticity of Demand

Definition
Price elasticity of demand (PED) measures how strongly the quantity demanded of a good responds to a change in its price. It is calculated as the percentage change in quantity demanded divided by the percentage change in price.

Elastic vs. Inelastic Demand
- When |PED| > 1, demand is elastic: consumers are highly sensitive to price changes. Raising the price lowers total revenue.
- When |PED| < 1, demand is inelastic: quantity demanded shifts relatively little when price changes. Raising the price increases total revenue.
- When |PED| = 1, demand is unit elastic: percentage changes in price and quantity offset each other, leaving total revenue unchanged.

Key Determinants
1. Availability of close substitutes: more substitutes produce higher elasticity.
2. Necessity versus luxury: necessities such as insulin tend to be inelastic, while luxuries tend to be elastic.
3. Share of income: goods representing a larger share of a household budget tend to be more elastic.
4. Time horizon: demand becomes more elastic over longer periods because buyers have more time to adjust habits or find alternatives.`,
  },
];

export const INITIAL_SAMPLE_STUDY_SET: StudySet = {
  id: 'sample-cellular-respiration',
  title: 'Cellular Respiration Basics',
  subject: 'Biology',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  sourceType: 'text',
  sourceName: 'Sample lecture notes',
  sourceExcerpt:
    'Covers glycolysis in the cytoplasm, the citric acid cycle in the mitochondrial matrix, oxidative phosphorylation, and anaerobic fermentation.',
  difficulty: 'mixed',
  format: 'mixed',
  isSample: true,
  bookmarkedQuestionIds: [],
  revisionFlashcardIds: [],
  questions: [
    {
      id: 'sample-q1',
      type: 'multiple_choice',
      prompt: 'Where does glycolysis take place inside the cell?',
      options: [
        'Cytoplasm',
        'Mitochondrial matrix',
        'Inner mitochondrial membrane',
        'Intermembrane space',
      ],
      correctAnswer: 'Cytoplasm',
      explanation:
        'Glycolysis splits one glucose molecule into two pyruvate molecules inside the cytoplasm, before pyruvate ever enters the mitochondria.',
      hint: 'It is the only stage that occurs outside the mitochondria.',
      sourceReference: 'Section 2 · Glycolysis',
      difficulty: 'easy',
      concept: 'Glycolysis location',
    },
    {
      id: 'sample-q2',
      type: 'true_false',
      prompt: 'Glycolysis requires oxygen to convert glucose into pyruvate.',
      options: ['True', 'False'],
      correctAnswer: 'False',
      explanation:
        'Glycolysis is an anaerobic pathway. When oxygen is absent, cells use fermentation to regenerate NAD+ so glycolysis can continue.',
      hint: 'Think about how cells keep generating ATP during fermentation.',
      sourceReference: 'Section 2 · Glycolysis',
      difficulty: 'easy',
      concept: 'Anaerobic respiration',
    },
    {
      id: 'sample-q3',
      type: 'multiple_choice',
      prompt: 'What is the net ATP gain produced directly by glycolysis per molecule of glucose?',
      options: ['2 ATP', '4 ATP', '28 ATP', '32 ATP'],
      correctAnswer: '2 ATP',
      explanation:
        'One glucose molecule splits into two pyruvate molecules during glycolysis, producing a net gain of 2 ATP and 2 NADH.',
      hint: 'Oxidative phosphorylation generates the bulk of ATP, not glycolysis.',
      sourceReference: 'Section 2 · Glycolysis',
      difficulty: 'medium',
      concept: 'ATP yield',
    },
    {
      id: 'sample-q4',
      type: 'multiple_choice',
      prompt: 'Which molecule serves as the final electron acceptor at the end of the electron transport chain?',
      options: ['Oxygen', 'Carbon dioxide', 'Pyruvate', 'Acetyl-CoA'],
      correctAnswer: 'Oxygen',
      explanation:
        'Oxygen accepts electrons and combines with protons at the end of oxidative phosphorylation to form water.',
      hint: 'This molecule combines with H+ ions to produce H2O.',
      sourceReference: 'Section 4 · Oxidative Phosphorylation',
      difficulty: 'medium',
      concept: 'Electron transport chain',
    },
    {
      id: 'sample-q5',
      type: 'fill_in_blank',
      prompt: 'The flow of protons back through ATP synthase to generate ATP is called ____.',
      options: [],
      correctAnswer: 'chemiosmosis',
      explanation:
        'As protons pumped into the intermembrane space flow back across the inner mitochondrial membrane through ATP synthase, the process is called chemiosmosis.',
      hint: 'Starts with "chemi-" and ends with "-osmosis".',
      sourceReference: 'Section 4 · Oxidative Phosphorylation',
      difficulty: 'hard',
      concept: 'Chemiosmosis',
    },
    {
      id: 'sample-q6',
      type: 'multiple_choice',
      prompt: 'What is the main purpose of fermentation when oxygen is unavailable?',
      options: [
        'Regenerate NAD+ so glycolysis can continue',
        'Pump protons into the intermembrane space',
        'Convert pyruvate directly into acetyl-CoA',
        'Produce 28 to 32 additional ATP molecules',
      ],
      correctAnswer: 'Regenerate NAD+ so glycolysis can continue',
      explanation:
        'Without oxygen, the electron transport chain stops; fermentation regenerates NAD+ from NADH so glycolysis can keep producing a small supply of ATP.',
      hint: 'Focus on the electron carrier required by glycolysis.',
      sourceReference: 'Section 5 · Fermentation',
      difficulty: 'hard',
      concept: 'Fermentation purpose',
    },
  ],
  flashcards: [
    {
      id: 'sample-fc1',
      front: 'Glycolysis: Location & oxygen requirement',
      back: 'Cytoplasm · Anaerobic (no oxygen required)',
      explanation: 'Splits one 6-carbon glucose into two 3-carbon pyruvate molecules with a net yield of 2 ATP and 2 NADH.',
      sourceReference: 'Section 2 · Glycolysis',
      needsRevision: false,
    },
    {
      id: 'sample-fc2',
      front: 'Where does the Citric Acid Cycle (Krebs Cycle) take place?',
      back: 'Mitochondrial matrix',
      explanation: 'Pyruvate converts into acetyl-CoA before entering the cycle, completing two turns per glucose molecule.',
      sourceReference: 'Section 3 · Citric Acid Cycle',
      needsRevision: false,
    },
    {
      id: 'sample-fc3',
      front: 'Final electron acceptor in oxidative phosphorylation',
      back: 'Oxygen (O₂)',
      explanation: 'Combines with electrons and protons at the end of the chain to form water.',
      sourceReference: 'Section 4 · Oxidative Phosphorylation',
      needsRevision: false,
    },
    {
      id: 'sample-fc4',
      front: 'Chemiosmosis',
      back: 'Proton flow through ATP synthase generating ATP',
      explanation: 'Protons pumped into the intermembrane space flow back across the inner membrane, yielding roughly 28–32 ATP.',
      sourceReference: 'Section 4 · Oxidative Phosphorylation',
      needsRevision: false,
    },
    {
      id: 'sample-fc5',
      front: 'Why does fermentation matter under low oxygen?',
      back: 'It regenerates NAD+ for glycolysis',
      explanation: 'Produces lactic acid in human muscles or ethanol and CO2 in yeast so glycolysis can keep running.',
      sourceReference: 'Section 5 · Fermentation',
      needsRevision: false,
    },
  ],
};
