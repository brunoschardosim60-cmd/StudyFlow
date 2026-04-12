import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface StudyActivity {
  title: string;
  prompt: string;
}

interface SourcePayload {
  text: string;
  sourceKind: "youtube" | "web";
  extractionMethod: "youtube-transcript" | "page-mirror";
  sourceTitle?: string;
}

interface CaptionTrack {
  langCode: string;
  name?: string;
  kind?: string;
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

function sanitizeUrl(input: unknown) {
  if (typeof input !== "string") return null;
  try {
    const url = new URL(input.trim());
    if (!["http:", "https:"].includes(url.protocol)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function sanitizeActivities(input: unknown) {
  if (!Array.isArray(input)) return [];

  return input
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item) => {
      const title = typeof item.title === "string" ? item.title.trim() : "";
      const prompt = typeof item.prompt === "string" ? item.prompt.trim() : "";
      if (!title || !prompt) return null;
      return { title, prompt };
    })
    .filter((item): item is StudyActivity => Boolean(item))
    .slice(0, 4);
}

function decodeHtmlEntities(input: string) {
  return input
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseYouTubeVideoId(sourceUrl: string): string | null {
  try {
    const url = new URL(sourceUrl);
    const hostname = url.hostname.replace(/^www\./, "");

    if (hostname === "youtu.be") {
      return url.pathname.split("/").filter(Boolean)[0] ?? null;
    }

    if (hostname === "youtube.com" || hostname === "m.youtube.com") {
      if (url.pathname === "/watch") return url.searchParams.get("v");
      const pathParts = url.pathname.split("/").filter(Boolean);
      if (["embed", "shorts", "live"].includes(pathParts[0] ?? "")) {
        return pathParts[1] ?? null;
      }
    }

    return null;
  } catch {
    return null;
  }
}

function parseCaptionTracks(xml: string): CaptionTrack[] {
  const trackMatches = xml.match(/<track\b[^>]*\/>/g) ?? [];
  return trackMatches
    .map((track) => {
      const langCode = track.match(/lang_code="([^"]+)"/)?.[1]?.trim();
      if (!langCode) return null;

      const rawName = track.match(/name="([^"]*)"/)?.[1] ?? "";
      const kind = track.match(/kind="([^"]+)"/)?.[1]?.trim();

      return {
        langCode,
        name: decodeHtmlEntities(rawName),
        kind,
      };
    })
    .filter((track): track is CaptionTrack => Boolean(track));
}

function pickCaptionTrack(tracks: CaptionTrack[]) {
  const preferredLanguages = ["pt-BR", "pt", "en", "en-US"];
  const sorted = [...tracks].sort((a, b) => {
    const aLang = preferredLanguages.indexOf(a.langCode);
    const bLang = preferredLanguages.indexOf(b.langCode);
    const aScore = aLang === -1 ? 99 : aLang;
    const bScore = bLang === -1 ? 99 : bLang;
    const aAsrPenalty = a.kind === "asr" ? 1 : 0;
    const bAsrPenalty = b.kind === "asr" ? 1 : 0;
    return aScore - bScore || aAsrPenalty - bAsrPenalty;
  });

  return sorted[0] ?? null;
}

async function fetchText(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    method: "GET",
    signal,
    headers: {
      "User-Agent": "StudyFlow/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(`Fetch failed: ${response.status}`);
  }

  return response.text();
}

async function fetchYouTubeTitle(videoId: string, signal: AbortSignal) {
  try {
    const response = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`, {
      method: "GET",
      signal,
      headers: {
        "User-Agent": "StudyFlow/1.0",
      },
    });

    if (!response.ok) return "";
    const data = await response.json();
    return typeof data?.title === "string" ? data.title.trim() : "";
  } catch {
    return "";
  }
}

async function fetchYouTubeTranscript(videoId: string, signal: AbortSignal): Promise<SourcePayload | null> {
  const listUrl = `https://video.google.com/timedtext?type=list&v=${encodeURIComponent(videoId)}`;
  const tracksXml = await fetchText(listUrl, signal);
  const tracks = parseCaptionTracks(tracksXml);
  const selectedTrack = pickCaptionTrack(tracks);
  if (!selectedTrack) return null;

  const transcriptUrl = new URL("https://video.google.com/timedtext");
  transcriptUrl.searchParams.set("v", videoId);
  transcriptUrl.searchParams.set("lang", selectedTrack.langCode);
  if (selectedTrack.name) transcriptUrl.searchParams.set("name", selectedTrack.name);
  if (selectedTrack.kind) transcriptUrl.searchParams.set("kind", selectedTrack.kind);

  const transcriptXml = await fetchText(transcriptUrl.toString(), signal);
  const textNodes = transcriptXml.match(/<text\b[^>]*>[\s\S]*?<\/text>/g) ?? [];
  const transcript = textNodes
    .map((node) => node.replace(/^<text\b[^>]*>/, "").replace(/<\/text>$/, ""))
    .map(decodeHtmlEntities)
    .filter(Boolean)
    .join(" ")
    .slice(0, 20000);

  if (!transcript.trim()) return null;

  const title = await fetchYouTubeTitle(videoId, signal);
  return {
    text: transcript,
    sourceKind: "youtube",
    extractionMethod: "youtube-transcript",
    sourceTitle: title || undefined,
  };
}

async function fetchMirroredSource(sourceUrl: string, signal: AbortSignal): Promise<SourcePayload> {
  const mirrorUrl = `https://r.jina.ai/http://${sourceUrl.replace(/^https?:\/\//, "")}`;
  const sourceResponse = await fetch(mirrorUrl, {
    method: "GET",
    signal,
    headers: {
      "User-Agent": "StudyFlow/1.0",
    },
  });

  if (!sourceResponse.ok) {
    const sourceText = await sourceResponse.text();
    console.error("Source mirror error:", sourceResponse.status, sourceText);
    throw new Error("Nao foi possivel ler esta URL agora.");
  }

  const sourceText = (await sourceResponse.text()).slice(0, 16000);
  if (!sourceText.trim()) {
    throw new Error("A URL nao retornou conteudo suficiente para analisar.");
  }

  return {
    text: sourceText,
    sourceKind: "web",
    extractionMethod: "page-mirror",
  };
}

async function extractSourcePayload(sourceUrl: string, signal: AbortSignal): Promise<SourcePayload> {
  const youtubeVideoId = parseYouTubeVideoId(sourceUrl);
  if (youtubeVideoId) {
    try {
      const transcriptPayload = await fetchYouTubeTranscript(youtubeVideoId, signal);
      if (transcriptPayload) return transcriptPayload;
    } catch (error) {
      console.warn("YouTube transcript extraction failed, falling back to page mirror:", error);
    }
  }

  return fetchMirroredSource(sourceUrl, signal);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let fetchTimeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const user = await requireUser(req);
    if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

    const body = await req.json();
    const sourceUrl = sanitizeUrl(body?.url);
    if (!sourceUrl) return jsonResponse({ error: "URL invalida." }, 400);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const fetchController = new AbortController();
    fetchTimeoutId = setTimeout(() => fetchController.abort(), 15000);
    const sourcePayload = await extractSourcePayload(sourceUrl, fetchController.signal);
    if (fetchTimeoutId) clearTimeout(fetchTimeoutId);
    fetchTimeoutId = undefined;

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
            content: `Voce transforma fontes de estudo em material pronto para revisar.
Leia o conteudo bruto da fonte e devolva:
- summary: resumo didatico em 4 a 7 linhas
- takeaways: 3 a 5 pontos essenciais
- activities: 3 atividades curtas para praticar com base no material
Se a fonte vier de transcricao de video, organize a explicacao com clareza de aula.
Se vier de artigo ou pagina, mantenha foco em conceitos e aplicacao. Seja objetivo.`,
          },
          {
            role: "user",
            content: `URL: ${sourceUrl}
Tipo da fonte: ${sourcePayload.sourceKind}
Metodo de extracao: ${sourcePayload.extractionMethod}
Titulo detectado: ${sourcePayload.sourceTitle || "(nao identificado)"}

Conteudo bruto da fonte:
${sourcePayload.text}`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_source_analysis",
              description: "Return study material extracted from a source",
              parameters: {
                type: "object",
                properties: {
                  summary: { type: "string" },
                  takeaways: {
                    type: "array",
                    items: { type: "string" },
                  },
                  activities: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        title: { type: "string" },
                        prompt: { type: "string" },
                      },
                      required: ["title", "prompt"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["summary", "takeaways", "activities"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_source_analysis" } },
      }),
    });

    if (!response.ok) {
      const status = response.status;
      const text = await response.text();
      console.error("AI gateway error:", status, text);
      return jsonResponse({ error: "Erro ao analisar a URL." }, 500);
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No tool call in response");

    const result = JSON.parse(toolCall.function.arguments);
    const summary = typeof result?.summary === "string" ? result.summary.trim() : "";
    const takeaways = Array.isArray(result?.takeaways)
      ? result.takeaways.map((item: unknown) => String(item).trim()).filter(Boolean).slice(0, 5)
      : [];
    const activities = sanitizeActivities(result?.activities);

    if (timeoutId) clearTimeout(timeoutId);
    if (fetchTimeoutId) clearTimeout(fetchTimeoutId);
    return jsonResponse({
      summary,
      takeaways,
      activities,
      sourceUrl,
      sourceKind: sourcePayload.sourceKind,
      extractionMethod: sourcePayload.extractionMethod,
      sourceTitle: sourcePayload.sourceTitle || "",
    });
  } catch (error) {
    if (timeoutId) clearTimeout(timeoutId);
    if (fetchTimeoutId) clearTimeout(fetchTimeoutId);
    console.error("Study source analysis error:", error);
    if (error instanceof DOMException && error.name === "AbortError") {
      return jsonResponse({ error: "A analise da fonte demorou demais. Tente novamente." }, 504);
    }
    return jsonResponse({ error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});
