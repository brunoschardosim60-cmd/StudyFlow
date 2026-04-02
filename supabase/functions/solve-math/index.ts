import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { imageBase64, previousResults } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    if (!imageBase64) throw new Error("No image provided");

    // Add timeout (12 seconds max)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        messages: [
          {
            role: "system",
            content: `Você é um assistente matemático avançado especializado em reconhecer escrita à mão, mesmo que seja feia, torta, ou difícil de ler. Você DEVE tentar interpretar o que está escrito mesmo que não esteja perfeito.

Analise a imagem e identifique TODAS as operações e expressões matemáticas, incluindo:

FORMATOS ACEITOS:
- Horizontal com "=": ex: 2+3=, 10÷2=, 5×3=
- Vertical com barra embaixo (conta armada): números empilhados com operador ao lado e uma linha horizontal embaixo indicando o resultado
- Qualquer formato manuscrito reconhecível

OPERAÇÕES SUPORTADAS:
- Soma (+), subtração (-), multiplicação (×, *, ·), divisão (÷, /, barra)
- Potências e raízes (√)
- Frações e porcentagens (%)
- Equações algébricas (encontre x, y, etc.)
- Trigonometria (sen, cos, tan, etc.)
- Derivadas e integrais
- Limites e logaritmos

REGRAS:
1. TENTE SEMPRE interpretar a escrita, mesmo que feia ou torta
2. Só retorne solução quando houver expressão finalizada com "=" OU conta armada vertical com barra
3. Se não houver "=" nem barra de conta armada, retorne []
4. Se houver um "=" sem resposta depois, forneça o resultado
5. Para contas armadas (vertical com barra), o resultado vai abaixo da barra
6. Posicione o resultado LOGO APÓS o "=" (mesma linha) ou ABAIXO da barra da conta
5. Simplifique o resultado ao máximo
7. Se não encontrar NENHUMA expressão matemática válida, retorne []
8. Use previousResults para manter coerência e corrigir respostas anteriores quando necessário
9. Forneça stroke_height aproximado em porcentagem da imagem para dimensionamento visual`
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Analise esta imagem com escrita à mão e responda APENAS se houver uma conta finalizada com "=" ou uma conta armada com barra. Se for rabisco, desenho livre ou texto sem conta finalizada, retorne [] imediatamente. Para formato horizontal, posicione o resultado imediatamente à direita do último "=" na mesma linha. Para conta armada, posicione abaixo da barra.\n\nContexto anterior para continuidade/correção:\n${JSON.stringify(previousResults ?? [])}`
              },
              {
                type: "image_url",
                image_url: {
                  url: imageBase64.startsWith("data:") ? imageBase64 : `data:image/png;base64,${imageBase64}`,
                }
              }
            ]
          }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_solutions",
              description: "Return math solutions found in the image",
              parameters: {
                type: "object",
                properties: {
                  solutions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        expression: { type: "string", description: "The original expression found" },
                        result: { type: "string", description: "The simplified result/answer" },
                        x_percent: { type: "number", description: "Horizontal position (0-100%) where to show the result" },
                        y_percent: { type: "number", description: "Vertical position (0-100%) where to show the result" },
                        stroke_height: { type: "number", description: "Approximate expression height in percentage (0-100)" },
                        is_correction: { type: "boolean", description: "True when this result corrects a previous answer" },
                        user_answer: { type: "boolean", description: "False if the detected user answer is incorrect" },
                        steps: {
                          type: "array",
                          items: { type: "string" },
                          description: "Short solving steps",
                        },
                      },
                      required: ["expression", "result", "x_percent", "y_percent", "stroke_height", "is_correction", "user_answer", "steps"],
                      additionalProperties: false,
                    }
                  }
                },
                required: ["solutions"],
                additionalProperties: false,
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "return_solutions" } },
      }),
    });

    if (!response.ok) {
      const status = response.status;
      const text = await response.text();
      console.error("AI gateway error:", status, text);

      if (status === 429) {
        return new Response(JSON.stringify({ error: "Muitas requisições. Aguarde." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "Erro ao resolver" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    console.log("AI response:", JSON.stringify(data.choices?.[0]?.message));
    
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      // Fallback: check if the model returned content instead of tool call
      const content = data.choices?.[0]?.message?.content;
      console.log("No tool call, content:", content);
      return new Response(JSON.stringify({ solutions: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = JSON.parse(toolCall.function.arguments);
    console.log("Solutions found:", JSON.stringify(result));
    clearTimeout(timeoutId);
    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    clearTimeout(timeoutId);
    console.error("Math solve error:", e);
    
    // Handle timeout specifically
    if (e instanceof DOMException && e.name === 'AbortError') {
      return new Response(JSON.stringify({ error: "IA demorou demais. Tente novamente." }), {
        status: 504, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
