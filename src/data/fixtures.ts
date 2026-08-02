import type {
  CatalogItem,
  CatalogMatch,
  ContentProfile,
  EntityTarget,
} from "../types";

export interface MockCatalogRecord {
  item: CatalogItem;
  filterValues: Record<string, string[]>;
  distributionId: string;
  matches: CatalogMatch[];
}

const nightMarketTarget: EntityTarget = {
  profileId: "night-market-field-guide",
};

export const richProfileFixture: ContentProfile = {
  id: "night-market-field-guide",
  kindLabel: "Field guide",
  eyebrow: "Lantern House Field Guides · Volume 08",
  title: "After Dark",
  subtitle: "A Field Guide to Night Markets",
  description:
    "An illustrated reading companion for the food, light, and small rituals that make a night market feel like a city within a city.",
  sourceLabel: "Lantern House Press",
  byline: "Mara Velez",
  badges: [
    { id: "guide", label: "Field guide", tone: "accent" },
    { id: "second-edition", label: "Second edition" },
  ],
  metadata: [
    { id: "published", label: "Published", value: "Spring 2025" },
    { id: "reading-time", label: "Reading time", value: "24 minutes" },
    { id: "language", label: "Language", value: "English" },
  ],
  stats: [
    { id: "markets", label: "Markets visited", value: 27 },
    { id: "vendors", label: "Vendors interviewed", value: 84 },
    { id: "recipes", label: "Recipes annotated", value: 16 },
  ],
  sources: [
    {
      id: "publisher-page",
      label: "Publisher edition page",
      href: "https://example.com/lantern-house/after-dark",
      byline: "Lantern House Press",
    },
    {
      id: "field-notes",
      label: "Selected field notes",
      href: "https://example.com/lantern-house/after-dark/notes",
    },
  ],
  outline: [
    {
      id: "arrival",
      label: "Arrival",
      kindLabel: "Introduction",
      articleId: "arrival-article",
    },
    {
      id: "market-language",
      label: "The language of a market",
      kindLabel: "Chapter",
      articleId: "market-language-article",
      children: [
        {
          id: "lantern-lines",
          label: "Follow the lantern line",
          kindLabel: "Field note",
          articleId: "lantern-lines-article",
        },
        {
          id: "reading-stalls",
          label: "Reading a stall",
          kindLabel: "Field note",
          articleId: "reading-stalls-article",
        },
      ],
    },
    {
      id: "shared-table",
      label: "The shared table",
      kindLabel: "Chapter",
      articleId: "shared-table-article",
    },
  ],
  articles: [
    {
      id: "arrival-article",
      nodeId: "arrival",
      eyebrow: "Introduction",
      title: "Arrive before the lights come on",
      summary:
        "The best way to understand a night market is to watch an ordinary street become a temporary neighborhood.",
      blocks: [
        {
          id: "arrival-prose",
          type: "prose",
          paragraphs: [
            "In late afternoon, folding tables arrive before the crowds. Cooks chalk short menus, neighbors drag stools into loose rows, and a line of paper lanterns gives the street its temporary ceiling.",
            "This guide starts in that in-between hour. Look first for how a place is assembled: the paths people leave open, the sounds that carry, and the tables where strangers are expected to sit together.",
          ],
        },
        {
          id: "arrival-statement",
          type: "statement",
          label: "Field principle",
          statement: "A market is a conversation before it is a collection of stalls.",
          attribution: "Mara Velez",
        },
        {
          id: "arrival-callout",
          type: "callout",
          heading: "Try this",
          text: "Walk one complete loop before buying anything. On the second pass, follow the longest local queue.",
          tone: "accent",
        },
      ],
    },
    {
      id: "market-language-article",
      nodeId: "market-language",
      eyebrow: "Chapter one",
      title: "The language of a market",
      blocks: [
        {
          id: "language-prose",
          type: "prose",
          paragraphs: [
            "Every market develops a shorthand. A lifted bowl can mean one more serving; a clipped token may hold a place in line; a stack of empty trays is a better clock than any posted closing time.",
          ],
        },
        {
          id: "language-definitions",
          type: "definitions",
          heading: "Working vocabulary",
          entries: [
            {
              id: "anchor-stall",
              term: "Anchor stall",
              definition:
                "A long-running vendor that regulars use as a meeting point and newcomers use for orientation.",
            },
            {
              id: "lantern-line",
              term: "Lantern line",
              definition:
                "The illuminated path that informally defines the market's main walking route.",
            },
            {
              id: "shared-table-definition",
              term: "Shared table",
              definition:
                "Seating kept open across stalls, where a purchase from any vendor is welcome.",
            },
          ],
        },
      ],
    },
    {
      id: "lantern-lines-article",
      nodeId: "lantern-lines",
      eyebrow: "Field note",
      title: "Follow the lantern line",
      blocks: [
        {
          id: "lantern-prose",
          type: "prose",
          paragraphs: [
            "Paper lanterns do more than light the stalls. Their spacing tells you where the market expects people to slow down, where queues may form, and where the street returns to ordinary traffic.",
          ],
        },
        {
          id: "lantern-list",
          type: "list",
          heading: "What to notice",
          style: "bullet",
          items: [
            {
              id: "lantern-height",
              title: "Height",
              text: "Lower lights often mark a seated or quieter section.",
            },
            {
              id: "lantern-color",
              title: "Color",
              text: "A change in color can signal a new lane or group of vendors.",
            },
            {
              id: "lantern-gaps",
              title: "Gaps",
              text: "Unlit gaps are usually working space; keep the route clear.",
            },
          ],
        },
      ],
    },
    {
      id: "reading-stalls-article",
      nodeId: "reading-stalls",
      eyebrow: "Field note",
      title: "Reading a stall",
      summary: "Small material choices reveal how a vendor expects the evening to unfold.",
      blocks: [
        {
          id: "stall-list",
          type: "list",
          heading: "A three-pass reading",
          style: "number",
          items: [
            {
              id: "stall-menu",
              title: "Read the menu",
              text: "Shorter menus usually indicate a stall preparing each serving to order.",
            },
            {
              id: "stall-tools",
              title: "Notice the tools",
              text: "A single well-used pan often says more about the specialty than the sign does.",
            },
            {
              id: "stall-regulars",
              title: "Watch the regulars",
              text: "They know which condiments are shared and where finished bowls belong.",
            },
          ],
        },
      ],
    },
    {
      id: "shared-table-article",
      nodeId: "shared-table",
      eyebrow: "Chapter two",
      title: "The shared table",
      blocks: [
        {
          id: "table-prose",
          type: "prose",
          paragraphs: [
            "At a shared table, courses arrive from different kitchens and on different clocks. The useful etiquette is simple: occupy only the space you need, pass what is meant to travel, and leave the surface ready for the next plate.",
          ],
        },
        {
          id: "table-callout",
          type: "callout",
          text: "If every seat is taken, ask before hovering. A small question is part of the table's social rhythm.",
        },
      ],
      sources: [
        {
          id: "table-interviews",
          label: "Shared-table interviews",
          href: "https://example.com/lantern-house/after-dark/tables",
          note: "Edited excerpts from six market visits.",
        },
      ],
    },
  ],
  tabs: [
    { id: "guide", label: "Guide", kind: "articles" },
    {
      id: "quick-facts",
      label: "Quick facts",
      kind: "blocks",
      blocks: [
        {
          id: "facts-stats",
          type: "stats",
          stats: [
            { id: "first-light", label: "Typical first light", value: "5:40 p.m." },
            { id: "average-loop", label: "Average walking loop", value: "18 min" },
            { id: "shared-seats", label: "Shared seats observed", value: 412 },
          ],
        },
        {
          id: "facts-callout",
          type: "callout",
          heading: "Best starting point",
          text: "Begin at the edge where deliveries enter. It reveals the market's working order before you join its public flow.",
          tone: "neutral",
        },
      ],
    },
    {
      id: "reading-list",
      label: "Reading list",
      kind: "blocks",
      blocks: [
        {
          id: "reading-links",
          type: "links",
          heading: "Continue exploring",
          links: [
            {
              id: "street-light",
              label: "A short history of street light",
              href: "https://example.com/reading/street-light",
              description: "An illustrated timeline of portable and public lighting.",
            },
            {
              id: "public-table",
              label: "The public table",
              href: "https://example.com/reading/public-table",
              description: "Notes on informal seating and shared meals.",
            },
          ],
        },
      ],
    },
  ],
  defaultTabId: "guide",
  defaultArticleId: "arrival-article",
};

export const sparseProfileFixture: ContentProfile = {
  id: "quiet-trails",
  kindLabel: "Pocket index",
  title: "Quiet Trails",
  description: "Seven short walks for the hour before a city wakes.",
  sourceLabel: "North Window Editions",
  outline: [
    {
      id: "before-breakfast",
      label: "Before breakfast",
      articleId: "before-breakfast-article",
    },
  ],
  articles: [
    {
      id: "before-breakfast-article",
      nodeId: "before-breakfast",
      title: "Before breakfast",
      blocks: [
        {
          id: "before-breakfast-prose",
          type: "prose",
          paragraphs: [
            "Choose a familiar street and walk it before the shop doors open. The route does not need to be remote to feel quiet; it only needs to be early.",
          ],
        },
      ],
    },
  ],
  tabs: [],
  defaultArticleId: "before-breakfast-article",
};

interface BriefProfileInput {
  id: string;
  kindLabel: string;
  title: string;
  subtitle?: string;
  description: string;
  sourceLabel: string;
  byline: string;
  topic: string;
  note: string;
}

function makeBriefProfile(input: BriefProfileInput): ContentProfile {
  const nodeId = `${input.id}-opening`;
  const articleId = `${input.id}-article`;
  return {
    id: input.id,
    kindLabel: input.kindLabel,
    title: input.title,
    subtitle: input.subtitle,
    description: input.description,
    sourceLabel: input.sourceLabel,
    byline: input.byline,
    badges: [{ id: input.topic.toLowerCase(), label: input.topic }],
    metadata: [{ id: "edition", label: "Edition", value: "First edition" }],
    outline: [{ id: nodeId, label: "Opening note", articleId }],
    articles: [
      {
        id: articleId,
        nodeId,
        title: "Opening note",
        blocks: [
          {
            id: `${input.id}-prose`,
            type: "prose",
            paragraphs: [input.note],
          },
        ],
      },
    ],
    tabs: [{ id: "contents", label: "Contents", kind: "articles" }],
    defaultTabId: "contents",
    defaultArticleId: articleId,
  };
}

export const cityTreesProfileFixture = makeBriefProfile({
  id: "city-trees-atlas",
  kindLabel: "Pocket atlas",
  title: "A Small Atlas of City Trees",
  description: "Leaf shapes, bark patterns, and seasonal clues for twenty common street trees.",
  sourceLabel: "North Window Editions",
  byline: "Eli Okafor",
  topic: "Nature",
  note: "Begin with the trees on your own block. Repetition trains the eye: the same branching habit seen each morning becomes a landmark by winter.",
});

export const listeningRoomsProfileFixture = makeBriefProfile({
  id: "listening-rooms",
  kindLabel: "Essay collection",
  title: "Listening Rooms",
  subtitle: "Notes on small stages and careful audiences",
  description: "Six essays about rooms designed around the act of listening.",
  sourceLabel: "Common Frequency",
  byline: "Nia Bell",
  topic: "Sound",
  note: "A listening room is built from agreements as much as materials. The stage asks for attention; the chairs and soft walls make that attention easier to sustain.",
});

export const breadNotebookProfileFixture = makeBriefProfile({
  id: "bread-notebook",
  kindLabel: "Working notebook",
  title: "Bread by Feel",
  subtitle: "A baker's seasonal notebook",
  description: "Practical observations for reading dough, temperature, and time without a rigid clock.",
  sourceLabel: "Lantern House Press",
  byline: "Jonah Reed",
  topic: "Food",
  note: "Write down how the dough feels before recording the number on the thermometer. Over a season, those paired observations become a vocabulary for your own kitchen.",
});

export const repairManualProfileFixture = makeBriefProfile({
  id: "repair-manual",
  kindLabel: "Handbook",
  title: "The Patient Repair",
  subtitle: "A handbook for objects worth keeping",
  description: "A calm sequence for inspecting, cleaning, mending, and documenting everyday objects.",
  sourceLabel: "Common Frequency",
  byline: "Sol Kim",
  topic: "Craft",
  note: "Before reaching for a tool, describe the failure in plain language. A good repair starts by separating what is worn from what is merely unfamiliar.",
});

export const mockProfiles: ContentProfile[] = [
  richProfileFixture,
  sparseProfileFixture,
  cityTreesProfileFixture,
  listeningRoomsProfileFixture,
  breadNotebookProfileFixture,
  repairManualProfileFixture,
];

const catalogItems: CatalogItem[] = [
  {
    id: "night-market-field-guide",
    kindId: "guide",
    kindLabel: "Field guide",
    eyebrow: "Lantern House Field Guides · Volume 08",
    title: "After Dark",
    subtitle: "A Field Guide to Night Markets",
    description:
      "Food, light, and small rituals in the temporary neighborhood of a night market.",
    sourceLabel: "Lantern House Press",
    byline: "Mara Velez",
    badges: [{ id: "cities", label: "Cities", tone: "accent" }],
    metadata: [{ id: "published", label: "Published", value: "Spring 2025" }],
    stats: [{ id: "chapters", label: "Chapters", value: 4 }],
    target: nightMarketTarget,
    matchCount: 0,
    initialMatches: [],
  },
  {
    id: "city-trees-atlas",
    kindId: "atlas",
    kindLabel: "Pocket atlas",
    title: "A Small Atlas of City Trees",
    description: "Leaf shapes and seasonal clues for twenty familiar street trees.",
    sourceLabel: "North Window Editions",
    byline: "Eli Okafor",
    badges: [{ id: "nature", label: "Nature" }],
    metadata: [{ id: "published", label: "Published", value: "Autumn 2024" }],
    target: { profileId: "city-trees-atlas" },
    matchCount: 0,
    initialMatches: [],
  },
  {
    id: "listening-rooms",
    kindId: "essays",
    kindLabel: "Essay collection",
    title: "Listening Rooms",
    subtitle: "Notes on small stages and careful audiences",
    description: "Six essays about rooms designed around the act of listening.",
    sourceLabel: "Common Frequency",
    byline: "Nia Bell",
    badges: [{ id: "sound", label: "Sound" }],
    metadata: [{ id: "published", label: "Published", value: "Winter 2025" }],
    target: { profileId: "listening-rooms" },
    matchCount: 0,
    initialMatches: [],
  },
  {
    id: "bread-notebook",
    kindId: "notebook",
    kindLabel: "Working notebook",
    title: "Bread by Feel",
    subtitle: "A baker's seasonal notebook",
    description: "Reading dough, temperature, and time without a rigid clock.",
    sourceLabel: "Lantern House Press",
    byline: "Jonah Reed",
    badges: [{ id: "food", label: "Food" }],
    metadata: [{ id: "published", label: "Published", value: "Summer 2024" }],
    target: { profileId: "bread-notebook" },
    matchCount: 0,
    initialMatches: [],
  },
  {
    id: "quiet-trails",
    kindId: "index",
    kindLabel: "Pocket index",
    title: "Quiet Trails",
    description: "Seven short walks for the hour before a city wakes.",
    sourceLabel: "North Window Editions",
    badges: [{ id: "walking", label: "Walking" }],
    target: { profileId: "quiet-trails" },
    matchCount: 0,
    initialMatches: [],
  },
  {
    id: "repair-manual",
    kindId: "handbook",
    kindLabel: "Handbook",
    title: "The Patient Repair",
    subtitle: "A handbook for objects worth keeping",
    description: "Inspecting, cleaning, mending, and documenting everyday objects.",
    sourceLabel: "Common Frequency",
    byline: "Sol Kim",
    badges: [{ id: "craft", label: "Craft" }],
    metadata: [{ id: "published", label: "Published", value: "Spring 2023" }],
    target: { profileId: "repair-manual" },
    matchCount: 0,
    initialMatches: [],
  },
];

const matchesByItem: Record<string, CatalogMatch[]> = {
  "night-market-field-guide": [
    {
      id: "night-market-lanterns",
      itemId: "night-market-field-guide",
      label: "Field note",
      title: "Follow the lantern line",
      excerpt:
        "Paper lanterns do more than light the stalls. Their spacing tells you where the market expects people to slow down.",
      matchedField: "Article",
      target: {
        profileId: "night-market-field-guide",
        nodeId: "lantern-lines",
        articleId: "lantern-lines-article",
      },
    },
    {
      // This intentional semantic duplicate exercises adapter-side deduping.
      id: "night-market-lanterns-import-copy",
      itemId: "night-market-field-guide",
      label: "Field note",
      title: "Follow the lantern line",
      excerpt:
        "Paper lanterns do more than light the stalls. Their spacing tells you where the market expects people to slow down.",
      matchedField: "Article",
      target: {
        profileId: "night-market-field-guide",
        nodeId: "lantern-lines",
        articleId: "lantern-lines-article",
      },
    },
    {
      id: "night-market-shared-table",
      itemId: "night-market-field-guide",
      label: "Chapter two",
      title: "The shared table",
      excerpt:
        "At a shared table, courses arrive from different kitchens and on different clocks.",
      matchedField: "Article",
      target: {
        profileId: "night-market-field-guide",
        nodeId: "shared-table",
        articleId: "shared-table-article",
      },
    },
    {
      id: "night-market-anchor-stall",
      itemId: "night-market-field-guide",
      label: "Definition",
      title: "Anchor stall",
      excerpt:
        "A long-running vendor that regulars use as a meeting point and newcomers use for orientation.",
      matchedField: "Definition",
      target: {
        profileId: "night-market-field-guide",
        nodeId: "market-language",
        articleId: "market-language-article",
      },
    },
  ],
  "city-trees-atlas": [
    {
      id: "city-trees-branching",
      itemId: "city-trees-atlas",
      label: "Opening note",
      excerpt:
        "The same branching habit seen each morning becomes a landmark by winter.",
      matchedField: "Article",
      target: {
        profileId: "city-trees-atlas",
        nodeId: "city-trees-atlas-opening",
        articleId: "city-trees-atlas-article",
      },
    },
  ],
  "listening-rooms": [
    {
      id: "listening-rooms-attention",
      itemId: "listening-rooms",
      label: "Opening note",
      excerpt:
        "The stage asks for attention; the chairs and soft walls make that attention easier to sustain.",
      matchedField: "Article",
      target: {
        profileId: "listening-rooms",
        nodeId: "listening-rooms-opening",
        articleId: "listening-rooms-article",
      },
    },
  ],
  "bread-notebook": [
    {
      id: "bread-notebook-temperature",
      itemId: "bread-notebook",
      label: "Opening note",
      excerpt:
        "Write down how the dough feels before recording the number on the thermometer.",
      matchedField: "Article",
      target: {
        profileId: "bread-notebook",
        nodeId: "bread-notebook-opening",
        articleId: "bread-notebook-article",
      },
    },
  ],
  "quiet-trails": [
    {
      id: "quiet-trails-early",
      itemId: "quiet-trails",
      label: "Before breakfast",
      excerpt:
        "The route does not need to be remote to feel quiet; it only needs to be early.",
      matchedField: "Article",
      target: {
        profileId: "quiet-trails",
        nodeId: "before-breakfast",
        articleId: "before-breakfast-article",
      },
    },
  ],
  "repair-manual": [
    {
      id: "repair-manual-failure",
      itemId: "repair-manual",
      label: "Opening note",
      excerpt:
        "A good repair starts by separating what is worn from what is merely unfamiliar.",
      matchedField: "Article",
      target: {
        profileId: "repair-manual",
        nodeId: "repair-manual-opening",
        articleId: "repair-manual-article",
      },
    },
  ],
};

const recordDetails: Record<
  string,
  Pick<MockCatalogRecord, "filterValues" | "distributionId">
> = {
  "night-market-field-guide": {
    filterValues: {
      kind: ["guide"],
      topic: ["cities", "food"],
      publisher: ["lantern-house"],
    },
    distributionId: "lantern-house",
  },
  "city-trees-atlas": {
    filterValues: {
      kind: ["atlas"],
      topic: ["nature", "cities"],
      publisher: ["north-window"],
    },
    distributionId: "north-window",
  },
  "listening-rooms": {
    filterValues: {
      kind: ["essays"],
      topic: ["sound", "cities"],
      publisher: ["common-frequency"],
    },
    distributionId: "common-frequency",
  },
  "bread-notebook": {
    filterValues: {
      kind: ["notebook"],
      topic: ["food", "craft"],
      publisher: ["lantern-house"],
    },
    distributionId: "lantern-house",
  },
  "quiet-trails": {
    filterValues: {
      kind: ["index"],
      topic: ["walking", "cities"],
      publisher: ["north-window"],
    },
    distributionId: "north-window",
  },
  "repair-manual": {
    filterValues: {
      kind: ["handbook"],
      topic: ["craft"],
      publisher: ["common-frequency"],
    },
    distributionId: "common-frequency",
  },
};

export const mockCatalogRecords: MockCatalogRecord[] = catalogItems.map(
  (item) => ({
    item,
    matches: matchesByItem[item.id] ?? [],
    ...recordDetails[item.id],
  }),
);

export const mockCatalogItems: CatalogItem[] = mockCatalogRecords.map(
  ({ item }) => item,
);
