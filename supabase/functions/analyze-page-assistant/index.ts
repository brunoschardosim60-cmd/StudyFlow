import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface AssistantSuggestion {
  title: string;
  cue: string;
  answer: string;
  insertText: string;
  activityPrompt: string;
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function requireUser(req: Request) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const authHeader = req.headers.get("Authorization");

  if (!supabaseUrl || !supabaseAnonKey || !authHeader) return null;

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: authHeader,
      },
    },
  });

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

function sanitizeSuggestions(input: unknown) {
  if (!Array.isArray(input)) return [];

  return input
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item) => {
      const title = typeof item.title === "string" ? item.title.trim() : "";
      const cue = typeof item.cue === "string" ? item.cue.trim() : "";
      const answer = typeof item.answer === "string" ? item.answer.trim() : "";
      const insertText = typeof item.insertText === "string" ? item.insertText.trim() : "";
      const activityPrompt = typeof item.activityPrompt === "string" ? item.activityPrompt.trim() : "";

      if (!title || !cue || !answer || !insertText || !activityPrompt) return null;
      return { title, cue, answer, insertText, activityPrompt };
    })
    .filter((item): item is AssistantSuggestion => Boolean(item))
    .slice(0, 2);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const user = await requireUser(req);
    if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

    const { text = "", notebookTitle = "", pageLabel = "" } = await req.json();
    if (typeof text !== "string" || text.trim().length < 8) {
      return jsonResponse({ suggestions: [] });
    }

    const trimmedText = text.trim().slice(0, 6000);
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const controller = new AbortController();
    timeoutId = setTimeout(() => controller.abort(), 10000);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `Voce e um assistente de estudo para caderno digital.
Analise o texto da pagina e identifique ate 2 oportunidades claras de ajuda imediata.
Priorize perguntas explicitas, contas, duvidas, lacunas como "?", "quanto e", "explique", "defina", "resolva", "por que", "como".
Para cada oportunidade, devolva:
- title: um titulo curto e util
- cue: qual parte da pagina chamou sua atencao
- answer: resposta curta e didatica
- insertText: texto pronto para colar no caderno
- activityPrompt: uma atividade curta para praticar em seguida
Se nao houver nada claro para ajudar, retorne um array vazio.
Seja objetivo e util, sem floreio.`,
          },
          {
            role: "user",
            content: `Caderno: ${String(notebookTitle || "(sem titulo)")}
Pagina: ${String(pageLabel || "(sem identificacao)")}

Texto da pagina:
${trimmedText}`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_page_help",
              description: "Return proactive notebook help suggestions",
              parameters: {
                type: "object",
                properties: {
                  suggestions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        title: { type: "string" },
                        cue: { type: "string" },
                        answer: { type: "string" },
                        insertText: { type: "string" },
                        activityPrompt: { type: "string" },
                      },
                      required: ["title", "cue", "answer", "insertText", "activityPrompt"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["suggestions"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_page_help" } },
      }),
    });

    if (!response.ok) {
      const status = response.status;
      const textBody = await response.text();
      console.error("AI gateway error:", status, textBody);
      return jsonResponse({ error: "Erro ao analisar a pagina." }, 500);
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) return jsonResponse({ suggestions: [] });

    const result = JSON.parse(toolCall.function.arguments);
    const suggestions = sanitizeSuggestions(result?.suggestions);

    if (timeoutId) clearTimeout(timeoutId);
    return jsonResponse({ suggestions });
  } catch (error) {
    if (timeoutId) clearTimeout(timeoutId);
    console.error("Page assistant error:", error);
    if (error instanceof DOMException && error.name === "AbortError") {
      return jsonResponse({ error: "A analise demorou demais. Tente novamente." }, 504);
    }
    return jsonResponse({ error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});
