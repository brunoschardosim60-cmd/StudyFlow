

## Plano atualizado: Pre-filtro client-side antes de chamar IA

### Mudança adicional

Adicionar um filtro leve no client (`NotebookEditor.tsx`) antes de chamar a IA. Sem ML, sem complexidade — apenas heurísticas simples:

**Regras de descarte (não chama IA se):**
- Bounding box total dos strokes < 30x30px (rabisco minúsculo)
- Menos de 2 strokes (um traço isolado não é conta)
- Strokes muito espalhados: se a distância média entre strokes > 60% da largura do canvas (rabiscos aleatórios sem padrão)

**Onde:** no callback `onAutoSolve` em `NotebookEditor.tsx`, antes de chamar `solveMath()`. Calcula bounding box e dispersão dos strokes atuais. Se não passar, ignora silenciosamente.

**Custo zero de IA** para rabiscos óbvios, sem afetar contas válidas como `5+3=` (que têm bounding box razoável e strokes próximos).

### Plano completo com essa adição

**1. `DrawingCanvas.tsx`**
- Debounce 2s após último stroke → chama `onAutoSolve`
- Campo `fontSize` em `MathSuggestion` para tamanho proporcional
- Renderiza ghost com fontSize dinâmico + fade-out 10s
- Novo stroke perto (~40px) de sugestão a remove
- Expõe `getStrokeBounds()`

**2. `DrawingToolbar.tsx`**
- Remove botão "Resolver" e props `onSolveMath`/`solvingMath`
- Adiciona dot de status: cinza (idle), azul pulsante (processando), verde (resolvido)

**3. `NotebookEditor.tsx`**
- **Pre-filtro client-side**: antes de chamar IA, valida bounding box (>30x30px), mínimo 2 strokes, dispersão < 60% do canvas
- Cache local (`Map` com hash dos strokes)
- Contexto contínuo: envia `previousResults` para IA
- Posicionamento preciso via `x_percent`/`y_percent` + `stroke_height`
- Detecção de erro: `is_correction=true` → ghost vermelho
- Debounce adaptativo: rápido → 3s, lento → 1.5s
- Timer de fade remove sugestões após 10s
- Loading indicator sutil

**4. `supabase/functions/solve-math/index.ts`**
- Prompt com instrução: retornar `[]` se não houver matemática
- Aceita `previousResults` para contexto
- Schema: `stroke_height`, `is_correction`, `user_answer`, `steps`

### Fluxo com filtro

1. Rabisco pequeno → filtro client descarta → nenhuma chamada
2. Strokes espalhados sem padrão → filtro descarta
3. `5+3=` → passa filtro → debounce 2s → IA → ghost "8" proporcional → fade 10s
4. Mesmo cálculo repetido → cache → resultado instantâneo

