import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { RedditClient } from "./reddit-client.js";

const reddit = new RedditClient();

const server = new McpServer({
  name: "reddit-research-agent",
  version: "1.0.0",
});

// --- Tool: search_subreddits ---
server.registerTool(
  "search_subreddits",
  {
    title: "Search Subreddits",
    description: "Discover relevant subreddits by topic keyword",
    inputSchema: {
      query: z.string().describe("Search query for finding subreddits"),
      limit: z.number().min(1).max(25).default(10).describe("Max results to return"),
    },
  },
  async ({ query, limit }) => {
    const data = await reddit.searchSubreddits(query, limit);
    const subreddits = data.data.children.map((child: any) => ({
      name: child.data.display_name,
      title: child.data.title,
      description: child.data.public_description,
      subscribers: child.data.subscribers,
      url: child.data.url,
    }));
    return { content: [{ type: "text" as const, text: JSON.stringify(subreddits, null, 2) }] };
  }
);

// --- Tool: search_posts ---
server.registerTool(
  "search_posts",
  {
    title: "Search Posts",
    description: "Search for posts across Reddit or within a specific subreddit",
    inputSchema: {
      query: z.string().describe("Search query"),
      subreddit: z.string().optional().describe("Limit search to this subreddit"),
      sort: z.enum(["relevance", "hot", "top", "new", "comments"]).default("relevance").describe("Sort order"),
      time_filter: z.enum(["hour", "day", "week", "month", "year", "all"]).default("week").describe("Time filter"),
      limit: z.number().min(1).max(100).default(25).describe("Max results"),
    },
  },
  async ({ query, subreddit, sort, time_filter, limit }) => {
    const data = await reddit.searchPosts(query, {
      subreddit,
      sort,
      time: time_filter,
      limit,
    });
    const posts = data.data.children.map((child: any) => ({
      id: child.data.name,
      title: child.data.title,
      author: child.data.author,
      subreddit: child.data.subreddit,
      score: child.data.score,
      num_comments: child.data.num_comments,
      selftext: child.data.selftext?.substring(0, 500),
      permalink: `https://reddit.com${child.data.permalink}`,
      created_utc: child.data.created_utc,
    }));
    return { content: [{ type: "text" as const, text: JSON.stringify(posts, null, 2) }] };
  }
);

// --- Tool: get_hot_posts ---
server.registerTool(
  "get_hot_posts",
  {
    title: "Get Hot Posts",
    description: "Get trending/hot posts from a subreddit",
    inputSchema: {
      subreddit: z.string().describe("Subreddit name (without r/)"),
      limit: z.number().min(1).max(100).default(25).describe("Max posts to return"),
    },
  },
  async ({ subreddit, limit }) => {
    const data = await reddit.getHotPosts(subreddit, limit);
    const posts = data.data.children.map((child: any) => ({
      id: child.data.name,
      title: child.data.title,
      author: child.data.author,
      score: child.data.score,
      num_comments: child.data.num_comments,
      selftext: child.data.selftext?.substring(0, 500),
      permalink: `https://reddit.com${child.data.permalink}`,
      created_utc: child.data.created_utc,
    }));
    return { content: [{ type: "text" as const, text: JSON.stringify(posts, null, 2) }] };
  }
);

// --- Tool: get_new_posts ---
server.registerTool(
  "get_new_posts",
  {
    title: "Get New Posts",
    description: "Get latest posts from a subreddit",
    inputSchema: {
      subreddit: z.string().describe("Subreddit name (without r/)"),
      limit: z.number().min(1).max(100).default(25).describe("Max posts to return"),
    },
  },
  async ({ subreddit, limit }) => {
    const data = await reddit.getNewPosts(subreddit, limit);
    const posts = data.data.children.map((child: any) => ({
      id: child.data.name,
      title: child.data.title,
      author: child.data.author,
      score: child.data.score,
      num_comments: child.data.num_comments,
      selftext: child.data.selftext?.substring(0, 500),
      permalink: `https://reddit.com${child.data.permalink}`,
      created_utc: child.data.created_utc,
    }));
    return { content: [{ type: "text" as const, text: JSON.stringify(posts, null, 2) }] };
  }
);

// --- Tool: get_post_details ---
server.registerTool(
  "get_post_details",
  {
    title: "Get Post Details",
    description: "Get a full post with its comment tree",
    inputSchema: {
      post_id: z.string().describe("Post ID (e.g. 't3_abc123' or just 'abc123')"),
      comment_sort: z.enum(["confidence", "top", "new", "controversial", "old"]).default("top").describe("Comment sort order"),
      comment_limit: z.number().min(1).max(200).default(50).describe("Max comments"),
    },
  },
  async ({ post_id, comment_sort, comment_limit }) => {
    const data = await reddit.getPostDetails(post_id, {
      sort: comment_sort,
      limit: comment_limit,
    });
    const post = data[0]?.data?.children?.[0]?.data;
    const comments = data[1]?.data?.children
      ?.filter((c: any) => c.kind === "t1")
      ?.map((c: any) => ({
        id: c.data.name,
        author: c.data.author,
        body: c.data.body?.substring(0, 1000),
        score: c.data.score,
      }));

    const result = {
      post: post
        ? {
            id: post.name,
            title: post.title,
            author: post.author,
            selftext: post.selftext,
            score: post.score,
            num_comments: post.num_comments,
            subreddit: post.subreddit,
            permalink: `https://reddit.com${post.permalink}`,
          }
        : null,
      comments: comments || [],
    };
    return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
  }
);

// --- Tool: get_subreddit_info ---
server.registerTool(
  "get_subreddit_info",
  {
    title: "Get Subreddit Info",
    description: "Get subreddit details including rules, description, and subscriber count",
    inputSchema: {
      subreddit: z.string().describe("Subreddit name (without r/)"),
    },
  },
  async ({ subreddit }) => {
    const data = await reddit.getSubredditInfo(subreddit);
    const info = {
      name: data.data.display_name,
      title: data.data.title,
      description: data.data.public_description,
      full_description: data.data.description?.substring(0, 2000),
      subscribers: data.data.subscribers,
      active_users: data.data.accounts_active,
      submit_text: data.data.submit_text,
      over18: data.data.over18,
    };
    return { content: [{ type: "text" as const, text: JSON.stringify(info, null, 2) }] };
  }
);

// --- Tool: get_user_history ---
server.registerTool(
  "get_user_history",
  {
    title: "Get User History",
    description: "Get a user's recent posts and comments",
    inputSchema: {
      username: z.string().describe("Reddit username (without u/)"),
      type: z.enum(["overview", "submitted", "comments"]).default("overview").describe("Type of history"),
      limit: z.number().min(1).max(100).default(25).describe("Max items"),
    },
  },
  async ({ username, type, limit }) => {
    const data = await reddit.getUserHistory(username, type, limit);
    const items = data.data.children.map((child: any) => ({
      kind: child.kind,
      id: child.data.name,
      subreddit: child.data.subreddit,
      title: child.data.title || undefined,
      body: child.data.body?.substring(0, 500) || child.data.selftext?.substring(0, 500),
      score: child.data.score,
      created_utc: child.data.created_utc,
    }));
    return { content: [{ type: "text" as const, text: JSON.stringify(items, null, 2) }] };
  }
);

// --- Tool: submit_comment ---
server.registerTool(
  "submit_comment",
  {
    title: "Submit Comment",
    description: "Post a comment on a Reddit thread. IMPORTANT: Only use after human approval of the comment text.",
    inputSchema: {
      parent_id: z.string().describe("Fullname of parent post (t3_xxx) or comment (t1_xxx) to reply to"),
      text: z.string().describe("Comment text in Markdown format"),
    },
  },
  async ({ parent_id, text }) => {
    const data = await reddit.submitComment(parent_id, text);
    if (data.json?.errors?.length > 0) {
      return {
        content: [{ type: "text" as const, text: `Error: ${JSON.stringify(data.json.errors)}` }],
        isError: true,
      };
    }
    const comment = data.json?.data?.things?.[0]?.data;
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({
            success: true,
            comment_id: comment?.name,
            body: comment?.body,
          }, null, 2),
        },
      ],
    };
  }
);

// --- Tool: submit_post ---
server.registerTool(
  "submit_post",
  {
    title: "Submit Post",
    description: "Create a new Reddit post. IMPORTANT: Only use after human approval of the post content.",
    inputSchema: {
      subreddit: z.string().describe("Subreddit name (without r/)"),
      title: z.string().describe("Post title"),
      text: z.string().optional().describe("Post body in Markdown (for self/text posts)"),
      url: z.string().optional().describe("URL (for link posts, mutually exclusive with text)"),
    },
  },
  async ({ subreddit, title, text, url }) => {
    const data = await reddit.submitPost(subreddit, title, { text, url });
    if (data.json?.errors?.length > 0) {
      return {
        content: [{ type: "text" as const, text: `Error: ${JSON.stringify(data.json.errors)}` }],
        isError: true,
      };
    }
    const post = data.json?.data;
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({
            success: true,
            post_id: post?.name,
            url: post?.url,
          }, null, 2),
        },
      ],
    };
  }
);

// --- Start server ---
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Reddit MCP Server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
