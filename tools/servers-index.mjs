const token = process.env.GITHUB_TOKEN;
const [owner, name] = (process.env.REPOSITORY ?? '').split('/');
const MAX_TOPICS = Number(process.env.MAX_TOPICS ?? 500);
const SNIPPET = 220;

if (!token || !owner || !name) {
  console.error('GITHUB_TOKEN and REPOSITORY (owner/name) are required');
  process.exit(1);
}

async function graphql(query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      authorization: `bearer ${token}`,
      'content-type': 'application/json',
      'user-agent': 'multislice-servers-index'
    },
    body: JSON.stringify({ query, variables })
  });
  const data = await response.json();
  if (!response.ok || data.errors) throw new Error(JSON.stringify(data.errors ?? data));
  return data.data;
}

function emojiFrom(html) {
  const match = /<g-emoji[^>]*>([^<]+)<\/g-emoji>/.exec(html ?? '');
  return match ? match[1] : '';
}

function snippet(text) {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > SNIPPET ? `${clean.slice(0, SNIPPET - 1).trimEnd()}…` : clean;
}

function seconds(date) {
  return date ? Math.floor(Date.parse(date) / 1000) : 0;
}

const REPOSITORY = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    id
    nameWithOwner
    hasDiscussionsEnabled
    discussionCategories(first: 50) {
      nodes { id name slug emojiHTML description isAnswerable }
    }
  }
}`;

const DISCUSSIONS = `query($owner: String!, $name: String!, $after: String) {
  repository(owner: $owner, name: $name) {
    discussions(first: 100, after: $after, orderBy: { field: UPDATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number
        title
        url
        createdAt
        updatedAt
        upvoteCount
        isAnswered
        locked
        bodyText
        author { login avatarUrl url }
        category { slug }
        comments { totalCount }
      }
    }
  }
}`;

const { repository } = await graphql(REPOSITORY, { owner, name });
const index = {
  version: 1,
  generated: Math.floor(Date.now() / 1000),
  repo: repository.nameWithOwner,
  repoId: repository.id,
  enabled: repository.hasDiscussionsEnabled,
  servers: [],
  topics: []
};

if (repository.hasDiscussionsEnabled) {
  index.servers = repository.discussionCategories.nodes.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    emoji: emojiFrom(category.emojiHTML),
    description: category.description ?? '',
    answerable: category.isAnswerable
  }));

  let after = null;
  while (index.topics.length < MAX_TOPICS) {
    const data = await graphql(DISCUSSIONS, { owner, name, after });
    const page = data.repository.discussions;
    for (const node of page.nodes) {
      index.topics.push({
        number: node.number,
        title: node.title,
        url: node.url,
        server: node.category?.slug ?? '',
        author: node.author?.login ?? 'ghost',
        avatar: node.author?.avatarUrl ?? '',
        authorUrl: node.author?.url ?? '',
        created: seconds(node.createdAt),
        updated: seconds(node.updatedAt),
        replies: node.comments.totalCount,
        upvotes: node.upvoteCount,
        answered: node.isAnswered === true,
        locked: node.locked,
        snippet: snippet(node.bodyText)
      });
    }
    if (!page.pageInfo.hasNextPage) break;
    after = page.pageInfo.endCursor;
  }
  index.topics = index.topics.slice(0, MAX_TOPICS);
  const counts = new Map();
  for (const topic of index.topics) counts.set(topic.server, (counts.get(topic.server) ?? 0) + 1);
  for (const server of index.servers) server.topics = counts.get(server.slug) ?? 0;
}

process.stdout.write(`${JSON.stringify(index)}\n`);
