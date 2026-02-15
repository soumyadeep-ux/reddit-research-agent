import { z } from "zod";

const TOKEN_URL = "https://www.reddit.com/api/v1/access_token";
const API_BASE = "https://oauth.reddit.com";

interface RedditToken {
  access_token: string;
  expires_at: number;
}

interface RateLimitState {
  remaining: number;
  resetAt: number;
}

export class RedditClient {
  private clientId: string;
  private clientSecret: string;
  private username: string;
  private password: string;
  private userAgent: string;
  private token: RedditToken | null = null;
  private rateLimit: RateLimitState = { remaining: 600, resetAt: 0 };

  constructor() {
    this.clientId = this.requireEnv("REDDIT_CLIENT_ID");
    this.clientSecret = this.requireEnv("REDDIT_CLIENT_SECRET");
    this.username = this.requireEnv("REDDIT_USERNAME");
    this.password = this.requireEnv("REDDIT_PASSWORD");
    this.userAgent = `macos:reddit-research-agent:v1.0.0 (by /u/${this.username})`;
  }

  private requireEnv(key: string): string {
    const value = process.env[key];
    if (!value) throw new Error(`Missing required env var: ${key}`);
    return value;
  }

  private async authenticate(): Promise<string> {
    if (this.token && Date.now() < this.token.expires_at) {
      return this.token.access_token;
    }

    const credentials = Buffer.from(
      `${this.clientId}:${this.clientSecret}`
    ).toString("base64");

    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": this.userAgent,
      },
      body: new URLSearchParams({
        grant_type: "password",
        username: this.username,
        password: this.password,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Reddit auth failed (${response.status}): ${error}`);
    }

    const data = await response.json();
    this.token = {
      access_token: data.access_token,
      expires_at: Date.now() + (data.expires_in - 60) * 1000,
    };

    return this.token.access_token;
  }

  private updateRateLimit(headers: Headers): void {
    const remaining = headers.get("x-ratelimit-remaining");
    const reset = headers.get("x-ratelimit-reset");
    if (remaining) this.rateLimit.remaining = parseFloat(remaining);
    if (reset) this.rateLimit.resetAt = Date.now() + parseInt(reset) * 1000;
  }

  private async throttle(): Promise<void> {
    if (this.rateLimit.remaining < 10) {
      const waitMs = this.rateLimit.resetAt - Date.now();
      if (waitMs > 0) {
        console.error(`Rate limit low (${this.rateLimit.remaining}), waiting ${waitMs}ms`);
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }
  }

  async request(endpoint: string, options: RequestInit = {}): Promise<any> {
    await this.throttle();
    const token = await this.authenticate();

    const url = endpoint.startsWith("http") ? endpoint : `${API_BASE}${endpoint}`;

    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        "User-Agent": this.userAgent,
        ...options.headers,
      },
    });

    this.updateRateLimit(response.headers);

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Reddit API error (${response.status}): ${error}`);
    }

    return response.json();
  }

  // --- Read endpoints ---

  async searchSubreddits(query: string, limit = 10) {
    const params = new URLSearchParams({ q: query, limit: String(limit) });
    return this.request(`/subreddits/search?${params}`);
  }

  async searchPosts(
    query: string,
    options: { subreddit?: string; sort?: string; time?: string; limit?: number } = {}
  ) {
    const params = new URLSearchParams({
      q: query,
      sort: options.sort || "relevance",
      t: options.time || "week",
      limit: String(options.limit || 25),
    });
    const prefix = options.subreddit ? `/r/${options.subreddit}` : "";
    if (options.subreddit) params.set("restrict_sr", "true");
    return this.request(`${prefix}/search?${params}`);
  }

  async getHotPosts(subreddit: string, limit = 25) {
    const params = new URLSearchParams({ limit: String(limit) });
    return this.request(`/r/${subreddit}/hot?${params}`);
  }

  async getNewPosts(subreddit: string, limit = 25) {
    const params = new URLSearchParams({ limit: String(limit) });
    return this.request(`/r/${subreddit}/new?${params}`);
  }

  async getPostDetails(postId: string, options: { sort?: string; limit?: number } = {}) {
    const id = postId.startsWith("t3_") ? postId.slice(3) : postId;
    const params = new URLSearchParams({
      sort: options.sort || "top",
      limit: String(options.limit || 50),
      depth: "3",
    });
    return this.request(`/comments/${id}?${params}`);
  }

  async getSubredditInfo(subreddit: string) {
    return this.request(`/r/${subreddit}/about`);
  }

  async getUserHistory(username: string, type: "overview" | "submitted" | "comments" = "overview", limit = 25) {
    const params = new URLSearchParams({ limit: String(limit), sort: "new" });
    return this.request(`/user/${username}/${type}?${params}`);
  }

  // --- Write endpoints ---

  async submitComment(parentId: string, text: string) {
    return this.request("/api/comment", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        thing_id: parentId,
        text,
        api_type: "json",
      }),
    });
  }

  async submitPost(subreddit: string, title: string, options: { text?: string; url?: string } = {}) {
    const body: Record<string, string> = {
      sr: subreddit,
      kind: options.url ? "link" : "self",
      title,
      api_type: "json",
      resubmit: "false",
    };
    if (options.text) body.text = options.text;
    if (options.url) body.url = options.url;

    return this.request("/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(body),
    });
  }
}
