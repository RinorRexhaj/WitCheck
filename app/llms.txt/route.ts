import { llmsTxt } from "@/lib/seo";

/** /llms.txt (llmstxt.org): a plain summary of the site for AI tools. */
export function GET() {
  return new Response(llmsTxt(process.env), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
