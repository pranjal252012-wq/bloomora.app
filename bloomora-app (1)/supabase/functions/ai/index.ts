import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const env = (k: string) => Deno.env.get(k)!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return reply({ error: "Please sign in." }, 401);
  const { mode, input = {}, files = [], history = [], profile } = await req.json();
  if (mode === "delete") {
    const { error } = await createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY")).auth.admin.deleteUser(user.id);
    return error ? reply({ error: error.message }, 500) : reply({ text: "ok" });
  }
  const { data: allowed } = await db.rpc("use_ai");
  if (!allowed) return reply({ error: "Daily AI limit reached. Try again tomorrow." }, 429);
  const tasks: Record<string, string> = {
    chat: "Answer the student's question, step by step where useful.",
    lecture: "Write a structured lesson for the request.",
    notes: "Write revision notes, or summarise the text if mode is summarise.",
    quiz: 'Return only a JSON array of 5 objects: {"question","options":[4 strings],"answer":index 0-3,"explanation"}.',
  };
  if (!tasks[mode]) return reply({ error: "Unknown request." }, 400);
  const content = [
    ...files.map((f: { type: string; data: string }) => ({ type: f.type === "application/pdf" ? "document" : "image", source: { type: "base64", media_type: f.type, data: f.data } })),
    { type: "text", text: String(mode === "chat" ? input.message || "Explain the attachment." : JSON.stringify(input)).slice(0, 8000) },
  ];
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": env("ANTHROPIC_API_KEY"), "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("AI_MODEL") ?? "claude-haiku-5-5",
      max_tokens: 2000,
      system: `You are Bloomora, a tutor for school students in classes 6-12. Keep everything age-appropriate and on learning. Use plain text, no Markdown. Use the student's class, board and language. Say when unsure. Student profile: ${String(profile).slice(0, 500)}\nTask: ${tasks[mode]}`,
      messages: [...history.slice(-8), { role: "user", content }],
    }),
  });
  if (!res.ok) { console.error(await res.text()); return reply({ error: "The tutor is unavailable right now." }, 502); }
  const out = await res.json();
  return reply({ text: out.content.filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("") });
});
