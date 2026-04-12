import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface FlashcardPayload {
  frente: string;
  verso: string;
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

function sanitizeSummary(input: unknown) {
  return typeof input === "string" ? input.trim() : "";
}

function sanitizeFlashcards(input: unknown): FlashcardPayload[] | null {
  if (!Array.isArray(input)) return null;

  const flashcards = input
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item) => {
      if (typeof item.frente !== "string" || typeof item.verso !== "string") return null;
      return {
        frente: item.frente.trim(),
        verso: item.verso.trim(),
      };
    })
    .filter((card): card is FlashcardPayload => Boolean(card?.frente && card.verso));

  return flashcards.length > 0 ? flashcards : null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const user = await requireUser(req);
    if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

    const { tema, materia, notas = "", quantidade = 8, somenteResumo = false } = await req.json();
    if (typeof tema !== "string" || typeof materia !== "string" || !tema.trim() || !materia.trim()) {
      return jsonResponse({ error: "Tema e matéria são obrigatórios." }, 400);
    }

    const amount = Math.min(10, Math.max(3, Number(quantidade) || 8));
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const controller = new AbortController();
    timeoutId = setTimeout(() => controller.abort(), 15000);

    const summaryToolName = "return_summary";
    const flashcardToolName = "return_flashcards";
    const toolName = somenteResumo ? summaryToolName : flashcardToolName;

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
            content: `Você é um professor especialista que ajuda estudantes de vestibular e ENEM.
Primeiro, escreva um resumo curto e didático (3 a 6 linhas) das anotações, destacando ideias-chave.
${somenteResumo ? "Retorne somente o resumo no formato da função." : `Depois, gere exatamente ${amount} flashcards sobre o tema dado. Cada flashcard deve ter uma pergunta (frente) e resposta concisa (verso).`}
Priorize as anotações do usuário quando elas existirem. Se estiverem vazias, use apenas tema e matéria.
Responda usando a função fornecida.`,
          },
          {
            role: "user",
            content: `${somenteResumo ? `Gere apenas um resumo didático das anotações sobre "${tema}" na matéria "${materia}".` : `Crie ${amount} flashcards de estudo sobre "${tema}" na matéria "${materia}" para um estudante de vestibular/ENEM.`}
Anotações do usuário: ${notas || "(vazio)"}`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: flashcardToolName,
              description: "Return summary and flashcards",
              parameters: {
                type: "object",
                properties: {
                  resumo: {
                    type: "string",
                    description: "Resumo curto e didático da página",
                  },
                  flashcards: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        frente: { type: "string", description: "Pergunta do flashcard" },
                        verso: { type: "string", description: "Resposta do flashcard" },
                      },
                      required: ["frente", "verso"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["resumo", "flashcards"],
                additionalProperties: false,
              },
            },
          },
          {
            type: "function",
            function: {
              name: summaryToolName,
              description: "Return only summary",
              parameters: {
                type: "object",
                properties: {
                  resumo: {
                    type: "string",
                    description: "Resumo curto e didático da página",
                  },
                },
                required: ["resumo"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: toolName } },
      }),
    });

    if (!response.ok) {
      const status = response.status;
      const text = await response.text();
      console.error("AI gateway error:", status, text);

      if (status === 429) return jsonResponse({ error: "Muitas requisições. Aguarde um momento." }, 429);
      return jsonResponse({ error: "Erro ao gerar flashcards" }, 500);
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No tool call in response");

    const result = JSON.parse(toolCall.function.arguments);
    const resumo = sanitizeSummary(result?.resumo);

    if (somenteResumo) {
      if (timeoutId) clearTimeout(timeoutId);
      return jsonResponse({ resumo });
    }

    const flashcards = sanitizeFlashcards(result?.flashcards);
    if (!flashcards) throw new Error("Invalid flashcard payload returned by model");

    if (timeoutId) clearTimeout(timeoutId);
    return jsonResponse({ resumo, flashcards });
  } catch (error) {
    if (timeoutId) clearTimeout(timeoutId);
    console.error("Flashcard generation error:", error);
    if (error instanceof DOMException && error.name === "AbortError") {
      return jsonResponse({ error: "IA demorou demais. Tente novamente." }, 504);
    }
    return jsonResponse({ error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});
