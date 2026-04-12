import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface QuizQuestion {
  pergunta: string;
  alternativas: string[];
  correta: number;
  explicacao: string;
  feedbackErro?: string;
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

function sanitizeQuizQuestions(input: unknown, expectedCount: number): QuizQuestion[] | null {
  if (!Array.isArray(input)) return null;

  const questions = input
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item) => {
      const alternativas = Array.isArray(item.alternativas)
        ? item.alternativas.map((alt) => String(alt)).slice(0, 4)
        : [];
      const correta = Number(item.correta);

      if (
        typeof item.pergunta !== "string" ||
        alternativas.length !== 4 ||
        !Number.isInteger(correta) ||
        correta < 0 ||
        correta > 3 ||
        typeof item.explicacao !== "string"
      ) {
        return null;
      }

      return {
        pergunta: item.pergunta.trim(),
        alternativas,
        correta,
        explicacao: item.explicacao.trim(),
        feedbackErro: typeof item.feedbackErro === "string" ? item.feedbackErro.trim() : undefined,
      };
    })
    .filter((question): question is QuizQuestion => Boolean(question?.pergunta && question.explicacao));

  return questions.length === expectedCount ? questions : null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const user = await requireUser(req);
    if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

    const { tema, materia, dificuldade = "medio", quantidade = 5, focoErros = false, contexto } = await req.json();
    if (typeof tema !== "string" || typeof materia !== "string" || !tema.trim() || !materia.trim()) {
      return jsonResponse({ error: "Tema e matéria são obrigatórios." }, 400);
    }

    const totalQuestoes = Math.max(3, Math.min(8, Number(quantidade) || 5));
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const controller = new AbortController();
    timeoutId = setTimeout(() => controller.abort(), 15000);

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
            content: `Você é um professor especialista que cria questões de múltipla escolha para vestibular e ENEM.
Gere exatamente ${totalQuestoes} questões sobre o tema dado. Cada questão deve ter 4 alternativas.
Adapte o nível de dificuldade solicitado (facil, medio, dificil).
Quando houver contexto do aluno (dominio, errosRecentes, atrasadas), priorize lacunas e erros recorrentes.
Quando focoErros=true, concentre as perguntas em erros recentes e inclua um campo feedbackErro explicando por que o aluno costuma errar esse ponto.
Responda usando a função fornecida.`,
          },
          {
            role: "user",
            content: `Crie ${totalQuestoes} questões de múltipla escolha sobre "${tema}" na matéria "${materia}" para um estudante de vestibular/ENEM.
Dificuldade: ${dificuldade}.
Modo foco em erros: ${focoErros ? "ativo" : "inativo"}.
Contexto do aluno (pode estar vazio): ${JSON.stringify(contexto ?? {})}.`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_quiz",
              description: "Return quiz questions",
              parameters: {
                type: "object",
                properties: {
                  questions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        pergunta: { type: "string", description: "A pergunta" },
                        alternativas: {
                          type: "array",
                          items: { type: "string" },
                          description: "Exatamente 4 alternativas",
                        },
                        correta: {
                          type: "number",
                          description: "Índice da alternativa correta (0-3)",
                        },
                        explicacao: {
                          type: "string",
                          description: "Breve explicação da resposta correta",
                        },
                        feedbackErro: {
                          type: "string",
                          description: "Opcional: explique de forma didática por que alunos erram esta questão",
                        },
                      },
                      required: ["pergunta", "alternativas", "correta", "explicacao"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["questions"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_quiz" } },
      }),
    });

    if (!response.ok) {
      const status = response.status;
      const text = await response.text();
      console.error("AI gateway error:", status, text);

      if (status === 429) return jsonResponse({ error: "Muitas requisições. Aguarde um momento." }, 429);
      if (status === 402) return jsonResponse({ error: "Créditos de IA esgotados." }, 402);
      return jsonResponse({ error: "Erro ao gerar quiz" }, 500);
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No tool call in response");

    const quizData = JSON.parse(toolCall.function.arguments);
    const questions = sanitizeQuizQuestions(quizData?.questions, totalQuestoes);
    if (!questions) throw new Error("Invalid quiz payload returned by model");

    if (timeoutId) clearTimeout(timeoutId);
    return jsonResponse({ questions });
  } catch (error) {
    if (timeoutId) clearTimeout(timeoutId);
    console.error("Quiz generation error:", error);
    if (error instanceof DOMException && error.name === "AbortError") {
      return jsonResponse({ error: "IA demorou demais. Tente novamente." }, 504);
    }
    return jsonResponse({ error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});
