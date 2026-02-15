# Reddit Research Agent

A lightweight MCP (Model Context Protocol) server that wraps Reddit's API for researching resume/career subreddits. Designed for human-in-the-loop community engagement.

## Purpose

This tool helps research career and resume-related subreddits to:

- **Discover** trending topics, common questions, and pain points job seekers face
- **Monitor** relevant discussions across multiple subreddits
- **Draft** helpful, human-reviewed responses for community engagement
- **Track** engagement opportunities with approval workflows

## How It Works

```
Claude Code Skill (orchestrator)
  → Reddit MCP Server (this repo — wraps Reddit API)
  → Supabase (stores findings, drafts, engagement status)
```

All Reddit interactions are **human-reviewed before posting**. The agent researches and drafts; you approve.

## Target Subreddits

- r/resumes — Resume feedback and advice
- r/jobs, r/careerguidance — Job search discussions
- r/cscareerquestions — Tech career advice
- r/recruitinghell — ATS frustrations and job search pain points
- Additional subreddits discovered dynamically based on relevance

## MCP Tools

| Tool | Description |
|------|-------------|
| `search_subreddits` | Discover relevant subreddits by topic |
| `search_posts` | Search posts with filters (sort, time range, subreddit) |
| `get_post_details` | Get a post with its comments |
| `get_top_posts` | Get top/hot/new posts from a subreddit |
| `submit_comment` | Post a human-approved comment |
| `submit_post` | Create a new post (requires approval) |

## Tech Stack

- **Runtime:** Node.js / TypeScript
- **Protocol:** MCP (Model Context Protocol) via `@modelcontextprotocol/sdk`
- **API:** Reddit API (script-type OAuth, personal use)
- **Storage:** Supabase (for research findings and draft management)

## Setup

```bash
npm install
cp .env.example .env  # Add your Reddit API credentials
npm run build
```

### Environment Variables

```env
REDDIT_CLIENT_ID=your_client_id
REDDIT_CLIENT_SECRET=your_client_secret
REDDIT_USERNAME=your_reddit_username
REDDIT_PASSWORD=your_reddit_password
```

### Claude Code MCP Configuration

Add to your Claude Code MCP settings:

```json
{
  "mcpServers": {
    "reddit": {
      "command": "node",
      "args": ["path/to/reddit-research-agent/dist/index.js"],
      "env": {
        "REDDIT_CLIENT_ID": "...",
        "REDDIT_CLIENT_SECRET": "...",
        "REDDIT_USERNAME": "...",
        "REDDIT_PASSWORD": "..."
      }
    }
  }
}
```

## Reddit API Compliance

- **App type:** Script (personal use only)
- **Rate limits:** Respects Reddit's 100 requests/minute limit
- **User-Agent:** Follows Reddit API guidelines (`platform:app_id:version (by /u/username)`)
- **No scraping:** Uses official API endpoints only
- **Human-in-the-loop:** All outbound content is reviewed before posting

## License

MIT
