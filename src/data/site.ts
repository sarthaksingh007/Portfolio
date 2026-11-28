/**
 * All page text lives here. Edit this file to change wording; layout is in src/components.
 *
 * Source of truth for every fact and number: the resume (resume_v2_nosummary.tex).
 * Keep the two in sync and do not add numbers that are not on the resume.
 *
 * Figure strings use a tiny notation:
 *   {text}   is set smaller, as a unit      e.g. '50M+ {rows/day}'
 *   A -> B   draws an arrow; A is dimmed    e.g. '12{s} -> <1{s}'
 */

export interface Link {
  label: string;
  href: string;
}

export interface NavLink extends Link {
  /** Section number shown next to the label. */
  no: string;
}

export interface Metric {
  /** Figure notation, see the note at the top of this file. */
  figure: string;
  caption: string;
  /** Count the first number up once when it scrolls into view. */
  count?: boolean;
  /** Draw the figure (or the value after the arrow) in the accent colour. */
  key?: boolean;
}

export interface Row {
  figure: string;
  /** Two or three words naming what the figure measures. */
  label: string;
  /** The resume bullet, unchanged. */
  text: string;
}

export interface Job {
  id: string;
  company: string;
  place: string;
  href: string;
  role: string;
  dates: string;
  mode: string;
  rows: Row[];
}

export interface Stage {
  name: string;
  figure: string;
  caption: string;
  count?: boolean;
  key?: boolean;
}

export interface FlowNode {
  kind: string;
  name: string;
  figure?: string;
  notes: string[];
}

export interface Repo {
  name: string;
  description: string;
  language: string;
  href: string;
}

export interface SkillGroup {
  title: string;
  items: string[];
}

// ---------------------------------------------------------------- identity

export const person = {
  name: 'Sarthak Singh',
  /** Shown in the top bar. */
  wordmark: 'Sarthak Singh',
  headline: 'Backend & AI Engineer · 2 Years',
  location: 'Gurugram, India',
  /** One or two plain sentences under the name. */
  intro:
    'I build data pipelines, backend APIs and LLM systems. Currently SDE 1 at Nitro Commerce, Gurugram.',
  resume: '/Sarthak_Singh_Resume.pdf',
  email: 'sarthak.iiitu@gmail.com',
  linkedin: { label: 'linkedin.com/in/sarthak661', href: 'https://www.linkedin.com/in/sarthak661/' },
  github: { label: 'github.com/sarthaksingh007', href: 'https://github.com/sarthaksingh007' },
};

export const seo = {
  title: 'Sarthak Singh · Backend & AI Engineer',
  description:
    'Backend & AI Engineer, 2 years. Data pipelines, backend APIs and LLM systems. SDE 1 at Nitro Commerce. Built Nyaya Search, an AI legal research engine.',
};

export const nav: NavLink[] = [
  { no: '02', label: 'Nyaya', href: '#nyaya' },
  { no: '03', label: 'Work', href: '#work' },
  { no: '04', label: 'Projects', href: '#projects' },
  { no: '05', label: 'Skills', href: '#skills' },
  { no: '07', label: 'Contact', href: '#contact' },
];

// -------------------------------------------------------------------- hero

export const heroMetrics: Metric[] = [
  {
    figure: '12{s} -> <1{s}',
    caption: 'query latency on billion-row tables after the Redshift to ClickHouse migration',
    key: true,
  },
  {
    figure: '50M+ {rows/day}',
    caption: 'incremental ETL from AWS RDS into ClickHouse',
    count: true,
  },
  {
    figure: '<2{s} {p95}',
    caption: 'answers over 35,000+ Supreme Court judgments',
  },
  {
    figure: '100{%}',
    caption: 'citation validity, with 95% answer accuracy on a labelled test set',
    count: true,
  },
];

/**
 * Caption of the point cloud on the first screen. It is shown while the scene is running
 * and, on one-column screens, also next to the still image of the cloud. {drawn} and {total}
 * are filled in from public/data/nyaya-cloud.json ({drawn} is the number of points actually
 * on screen). Phones show only `text` and the link.
 */
export const sceneCaption = {
  lead: 'Point cloud: ',
  text: '{drawn} of {total} real paragraph embeddings',
  tail: ' from Nyaya Search',
  link: { label: 'Explore it', href: '#embedding' },
};

// ------------------------------------------------------------ nyaya search

export const nyaya = {
  name: 'Nyaya Search',
  kind: 'AI Legal Research Engine',
  lede: [
    'A RAG engine over 35,000+ Supreme Court judgments that answers legal questions with paragraph-level citations at p95 under 2s.',
    'Every citation and quote is validated in code before it is displayed.',
  ],
  live: { label: 'Live · Google sign-in', href: 'https://nyaya.paediaconnect.com/' },
  stack: [
    'Python',
    'FastAPI',
    'PostgreSQL + pgvector',
    'Redis',
    'Groq API',
    'bge-m3',
    'Cloudflare Code Mode',
    'MCP',
    'Docker',
  ],
  pipeline: [
    {
      name: 'PDFs',
      figure: '35,000+',
      caption: 'Supreme Court judgments',
      count: true,
    },
    {
      name: 'Paragraphs',
      figure: '500K+',
      caption: 'paragraphs indexed through PostgreSQL job queues',
      count: true,
    },
    {
      name: 'Embeddings',
      figure: '1024{-d}',
      caption: 'bge-m3 vectors stored in pgvector',
    },
    {
      name: 'Hybrid search',
      figure: '2 {signals}',
      caption: 'keyword + vector search',
    },
    {
      name: 'Citation check',
      figure: '100{%}',
      caption: 'citation validity; every citation and quote is checked in code',
      count: true,
      key: true,
    },
    {
      name: 'Answer',
      figure: '<2{s} {p95}',
      caption: 'repeat answers from the Redis cache in 46 ms',
    },
  ] satisfies Stage[],
  safeguardsLabel: 'Public API safeguards',
  safeguards: ['Per-IP rate limits', 'Daily LLM budget cap', 'Redis answer cache'],
  accuracy: '95% answer accuracy on a labelled test set',
};

/**
 * The embedding-space window at the top of the Nyaya section. Counts, topic names and the
 * projection are read from public/data/nyaya-cloud.json; only the wording lives here.
 * Numbers in the captions are ones the page already states.
 */
export const embedding = {
  title: 'Embedding space',
  /** {drawn}, {total} and {projection} come from the data file. */
  caption: '{drawn} of {total} paragraph embeddings',
  model: 'bge-m3, 1024-d, projected to 3-d with UMAP',
  questionsLabel: 'Recorded questions',
  topicsLabel: 'Topics',
  topicsNote: 'Topics are k-means clusters, named by hand from their most distinctive words.',
  topicsHint: 'Point at a topic to show it alone, with its most distinctive words.',
  /** The same hint for the still image, where a topic cannot be shown alone. */
  topicsHintStill: 'Point at a topic for its most distinctive words.',
  /** {n} hits, {total} embedded paragraphs, {topic} cluster label. */
  readout: '{n} nearest of {total} · topic: {topic}',
  readLink: 'Read the checked answer',
  readLinkFlagged: 'Read the answer and what the checker flagged',
  /** Shown for a question asked in Hindi when its position matches the English one. */
  sameSpot: 'Asked in Hindi, it lands beside the English version: {shared} of the {n} nearest paragraphs are the same.',
  /** Label of the small map of the whole cloud, shown while a question is in focus. */
  mapLabel: 'Where it sits',
  reset: 'Reset view',
  hintMouse: 'Drag to orbit · hover a point for its judgment',
  hintTouch: 'Drag sideways to orbit',
  still: 'Still image of this view. The live, explorable version needs JavaScript and WebGL2.',
  posterAlt: 'Point cloud of paragraph embeddings from Nyaya Search, coloured by topic.',
  tourLabel: 'Pipeline, step by step',
  tour: [
    { name: 'PDFs', caption: '35,000+ Supreme Court judgments. Each stack is one judgment in this sample.' },
    { name: 'Paragraphs', caption: 'Judgments are split into 500K+ paragraphs. Each dot is one paragraph.' },
    { name: 'Embeddings', caption: 'Each paragraph becomes a 1024-d bge-m3 vector. Paragraphs about the same thing land together.' },
    { name: 'Search', caption: 'The question is embedded the same way. Keyword + vector search returns its nearest paragraphs.' },
    { name: 'Citation check', caption: 'Only the paragraphs the answer cites stay lit. Every citation and quote is checked in code.' },
    { name: 'Answer', caption: 'The cited answer comes back at p95 under 2s.' },
  ],
};

/** The strip inside the Redshift to ClickHouse block. */
export const stream = {
  title: 'Rows on their way into ClickHouse',
  caption: 'Simulated stream, not live data',
  stages: [
    { name: 'AWS RDS', note: 'source rows' },
    { name: 'Incremental ETL', note: 'batched inserts' },
    { name: 'ClickHouse', note: 'columns' },
  ],
};

// -------------------------------------------------------------------- work

export const jobs: Job[] = [
  {
    id: 'nitro',
    company: 'Nitro Commerce',
    place: 'Gurugram',
    href: 'https://nitrocommerce.ai/',
    role: 'SDE 1',
    dates: 'October 2025 – Present',
    mode: 'On-site',
    rows: [
      {
        figure: '12{s} -> <1{s}',
        label: 'query latency',
        text: 'Migrated the OLAP warehouse from Redshift to ClickHouse via S3 and ETL pipelines, lowering cost by INR 10K/day and query latency on billion-row tables from 12s to under 1s.',
      },
      {
        figure: '50M+',
        label: 'rows/day',
        text: 'Automated incremental ETL jobs moving 50M+ rows/day from AWS RDS into ClickHouse, with batched inserts, row-count checks and retries.',
      },
      {
        figure: '{INR} 5M+',
        label: 'ad spend saved',
        text: 'Built an ads automation service on FastAPI, ARQ workers and PostgreSQL that schedules start/stop for 1,000+ campaigns, saving INR 5M+ in ad spend.',
      },
      {
        figure: '3{s} -> 0.2{s}',
        label: 'API response time',
        text: 'Optimized the brand dashboard reporting APIs for 150+ concurrent clients with connection pooling, pagination and partitioned materialized views, cutting response time from 3s to 0.2s.',
      },
      {
        figure: '1,000+',
        label: 'conversations daily',
        text: 'Engineered LangChain + LangGraph chatbots used by brands, persisting memory in PostgreSQL so chats resume across sessions, handling 1,000+ conversations daily.',
      },
    ],
  },
  {
    id: 'zodiaclabs',
    company: 'Zodiaclabs',
    place: 'Gurugram',
    href: 'https://zodiac.nitrocommerce.ai/',
    role: 'Founding Engineer',
    dates: 'January 2025 – September 2025',
    mode: 'On-site',
    rows: [
      {
        figure: '40{%}',
        label: 'fewer network calls',
        text: 'Developed a React Query data layer eliminating duplicate requests, trimming network calls by 40%.',
      },
      {
        figure: '60 {FPS}',
        label: 'image-heavy tables',
        text: 'Accelerated 20MB+ image-heavy tables (10K+ rows) to 60 FPS with list virtualization and lazy loading.',
      },
      {
        figure: '15+',
        label: 'features shipped',
        text: 'Shipped 15+ features with founders and designers, managing frontend state in Zustand.',
      },
      {
        figure: '25+',
        label: 'user events tracked',
        text: 'Integrated Sentry and Mixpanel into ZodiacAI, tracking 25+ user events and cutting bug-resolution time.',
      },
      {
        figure: '3.5{s} -> 1.8{s}',
        label: 'load time',
        text: 'Reduced initial bundle size by 35% through code splitting, improving load time from 3.5s to 1.8s.',
      },
    ],
  },
  {
    id: 'glowtechmor',
    company: 'GlowTechMor Private Limited',
    place: 'Bangalore',
    href: 'https://www.glowtechmor.com/',
    role: 'MERN Stack Intern',
    dates: 'November 2023 – May 2024',
    mode: 'Remote',
    rows: [
      {
        figure: '60 -> 85+',
        label: 'Lighthouse score',
        text: 'Enhanced the RailKafe React/Redux UI with 10+ REST APIs, raising the Lighthouse score from 60 to 85+.',
      },
      {
        figure: '20+',
        label: 'teammates',
        text: 'Delivered EmailHub MERN modules and Slack integrations, writing setup guides for 20+ teammates.',
      },
    ],
  },
];

/** The two small figures inside the Nitro Commerce block. */
export const warehouse = {
  title: 'Redshift to ClickHouse migration',
  race: {
    caption: 'Query latency on billion-row tables',
    /** Scale of the axis, in seconds. */
    max: 12,
    ticks: [0, 4, 8, 12],
    bars: [
      { name: 'Redshift', seconds: 12, value: '12s', key: false },
      // "under 1s": the bar is drawn at the 1s upper bound.
      { name: 'ClickHouse', seconds: 1, value: '<1s', key: true },
    ],
    note: 'The ClickHouse bar is drawn at 1s, the upper bound.',
    extra: 'Cost lowered by INR 10K/day.',
  },
  flow: {
    caption: 'Incremental ETL and reporting path',
    nodes: [
      { kind: 'Source', name: 'AWS RDS', notes: ['source database'] },
      {
        kind: 'Jobs',
        name: 'Incremental ETL',
        figure: '50M+ {rows/day}',
        notes: ['batched inserts', 'row-count checks', 'retries'],
      },
      {
        kind: 'Warehouse',
        name: 'ClickHouse',
        figure: '12{s} -> <1{s}',
        notes: ['billion-row tables'],
      },
      {
        kind: 'Serving',
        name: 'Dashboard reporting APIs',
        figure: '3{s} -> 0.2{s}',
        notes: ['150+ concurrent clients'],
      },
    ] satisfies FlowNode[],
  },
};

// ---------------------------------------------------------------- projects

export const agency = {
  name: 'Autonomous Multi-Agent Social Media Agency',
  stack: ['CrewAI', 'FastAPI', 'React', 'TypeScript', 'PostgreSQL', 'Docker', 'Pydantic'],
  link: { label: 'GitHub', href: 'https://github.com/sarthaksingh007/ai_agent_social' },
  rows: [
    {
      figure: '4',
      label: 'AI agents',
      text: 'Created a CrewAI pipeline where 4 AI agents research, write, validate and publish social content.',
    },
    {
      figure: '3',
      label: 'workers',
      text: 'Designed a Docker-based FastAPI + PostgreSQL backend with validated handoffs across 3 workers.',
    },
    {
      figure: '<5 {min}',
      label: 'releases',
      text: 'Implemented CI/CD on GitHub Actions and Cloudflare Tunnel, adding test gates and under 5-minute releases.',
    },
  ] satisfies Row[],
};

/** The Nyaya card in Projects points back up to section 02. */
export const nyayaCard = {
  text: 'A RAG engine over 35,000+ Supreme Court judgments with paragraph-level citations. The recorded answers and the pipeline are in section 02.',
  figures: [
    { figure: '35,000+', label: 'judgments' },
    { figure: '500K+', label: 'paragraphs' },
    { figure: '<2{s}', label: 'p95' },
  ],
  up: { label: 'Section 02', href: '#nyaya' },
};

/**
 * Other public repositories. Names and descriptions are copied from GitHub
 * (checked 2026-11-27); only repositories that are public are listed.
 */
export const repos: Repo[] = [
  {
    name: 'well-well',
    description:
      'Evidence-first copilot for oil-well operations (FlytBase Asset Intelligence Copilot challenge). Gemini/Gemma 4, PostgreSQL, BGE-large.',
    language: 'Python',
    href: 'https://github.com/sarthaksingh007/well-well',
  },
  {
    name: 'lsm',
    description:
      'Loan Management System: borrowers apply for loans and executives manage the loan lifecycle with role-based access. Next.js, Express, TypeScript, MongoDB.',
    language: 'TypeScript',
    href: 'https://github.com/sarthaksingh007/lsm',
  },
  {
    name: 'faff',
    description:
      'System design case study: bottleneck and failure analysis with breaking-point estimates, monitoring and a mitigation plan. Docker Compose.',
    language: 'JavaScript',
    href: 'https://github.com/sarthaksingh007/faff',
  },
];

// ------------------------------------------------------------------ skills

export const skills: SkillGroup[] = [
  { title: 'Languages', items: ['Python', 'TypeScript', 'JavaScript', 'SQL', 'C++'] },
  {
    title: 'Backend',
    items: [
      'FastAPI',
      'Node.js',
      'Express.js',
      'NestJS',
      'REST APIs',
      'GraphQL',
      'WebSockets',
      'Microservices',
      'ARQ',
    ],
  },
  {
    title: 'AI & LLMs',
    items: [
      'LangChain',
      'LangGraph',
      'CrewAI',
      'RAG',
      'Vector Databases (pgvector, Pinecone)',
      'AI Agents',
      'MCP',
      'Prompt Engineering',
      'OpenAI API',
    ],
  },
  {
    title: 'Databases',
    items: ['PostgreSQL', 'ClickHouse', 'MongoDB', 'Redis', 'MySQL', 'ETL Pipelines'],
  },
  {
    title: 'Cloud & DevOps',
    items: [
      'AWS (S3, RDS, EC2, Redshift)',
      'Docker',
      'Nginx',
      'GitHub Actions (CI/CD)',
      'Linux',
      'Git',
    ],
  },
  {
    title: 'Frontend',
    items: ['React', 'Next.js', 'Redux', 'Zustand', 'React Query', 'Tailwind CSS'],
  },
  { title: 'Automation & Tools', items: ['Selenium', 'Puppeteer', 'Sentry', 'Mixpanel'] },
];

// --------------------------------------------------------------- education

export const education = {
  degree: 'B.Tech, Information Technology',
  school: 'Indian Institute of Information Technology, Una',
  dates: 'April 2021 – May 2025',
  grade: 'CGPA 8.12',
  role: {
    title: 'Vice President',
    org: 'Entrepreneurship Cell, IIIT Una',
    dates: 'July 2024 – December 2024',
    text: 'Led a 20-member team, pitched 5+ sponsors and hosted events for 500+ students.',
  },
};

// ------------------------------------------------------------------ footer

export const footer = {
  built: 'Built with Astro and three.js',
};
