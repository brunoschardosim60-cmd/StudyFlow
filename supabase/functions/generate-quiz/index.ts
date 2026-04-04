import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { tema, materia, dificuldade = "medio", contexto } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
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
Gere exatamente 5 questões sobre o tema dado. Cada questão deve ter 4 alternativas.
Adapte o nível de dificuldade solicitado (facil, medio, dificil).
Quando houver contexto do aluno (dominio, errosRecentes, atrasadas), priorize lacunas e erros recorrentes.
Responda usando a função fornecida.`
          },
          {
            role: "user",
            content: `Crie 5 questões de múltipla escolha sobre "${tema}" na matéria "${materia}" para um estudante de vestibular/ENEM.
Dificuldade: ${dificuldade}.
Contexto do aluno (pode estar vazio): ${JSON.stringify(contexto ?? {})}.`
          }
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
                          description: "Exatamente 4 alternativas"
                        },
                        correta: {
                          type: "number",
                          description: "Índice da alternativa correta (0-3)"
                        },
                        explicacao: {
                          type: "string",
                          description: "Breve explicação da resposta correta"
                        }
                      },
                      required: ["pergunta", "alternativas", "correta", "explicacao"],
                      additionalProperties: false
                    }
                  }
                },
                required: ["questions"],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "return_quiz" } },
      }),
    });

    if (!response.ok) {
      const status = response.status;
      const text = await response.text();
      console.error("AI gateway error:", status, text);

      if (status === 429) {
        return new Response(JSON.stringify({ error: "Muitas requisições. Aguarde um momento." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "Créditos de IA esgotados." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ error: "Erro ao gerar quiz" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      throw new Error("No tool call in response");
    }

    const quizData = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(quizData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("Quiz generation error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
