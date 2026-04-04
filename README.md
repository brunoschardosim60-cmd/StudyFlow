# StudyFlow

Aplicação de estudos com revisão espaçada, caderno inteligente e recursos de IA.

## Visão geral

O StudyFlow combina três pilares em um fluxo único:

- organização de estudo (temas, revisões, agenda semanal)
- execução do estudo (timer e sessões)
- reforço com IA (quiz, flashcards, motivação e solver matemático)

## Principais recursos

- Cronograma de revisões com intervalos `1, 3, 7, 14, 30, 60`
- Opção de pular fim de semana no cálculo das revisões
- Revisões do dia, atrasadas e próximas com priorização visual
- Timer de estudo com contexto de tópico/matéria
- Quiz adaptativo por tema com dificuldade (`facil`, `medio`, `dificil`)
- Flashcards com IA baseados nas anotações do usuário
- Cadernos com editor rico, modo desenho, sticky notes e solver matemático
- Integração do caderno com estudo:
	- criar tópico da página
	- gerar flashcards da página
	- gerar quiz da página
	- vincular página a matéria/tópico

## Stack

- Frontend: React + TypeScript + Vite
- UI: Tailwind CSS + shadcn/ui
- Estado local: hooks + localStorage
- Backend e Auth: Supabase
- IA (edge functions): Supabase Functions + gateway Lovable
- Deploy: Vercel

## Estrutura resumida

- `src/pages/Index.tsx`: dashboard principal
- `src/hooks/useStudyDashboard.ts`: camada de domínio da home
- `src/lib/studyData.ts`: modelo e regras de negócio de estudo
- `src/pages/NotebookEditor.tsx`: caderno e integração com estudo
- `src/components/QuizDialog.tsx`: quiz por tema
- `src/components/TopicNotesDialog.tsx`: anotações + flashcards
- `supabase/functions/*`: funções de IA

## Rodando localmente

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar variáveis de ambiente

Crie um arquivo `.env` na raiz:

```env
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

Para funções de IA no Supabase, configure também:

```env
LOVABLE_API_KEY=...
```

### 3. Rodar em desenvolvimento

```bash
npm run dev
```

### 4. Build de validação

```bash
npm run build:dev
```

## Deploy

Projeto preparado para Vercel:

```bash
npx vercel --prod --yes
```

## Modelo de dados (estudo)

O núcleo de revisão usa `RevisionStep`:

```ts
type RevisionStep = {
	scheduledDate: string | null;
	completed: boolean;
	completedAt?: string | null;
	difficulty?: "easy" | "medium" | "hard";
};
```

Isso permite evoluir para:

- revisão adaptativa
- histórico por etapa
- reagendamento inteligente
- métricas por dificuldade

## Variáveis e custos de IA

As funções de IA devem ter limites e monitoramento em produção:

- rate limit por usuário
- cota diária por feature
- telemetria de uso
- fallback em erro/timeout

## Roadmap

### Sprint 1

- [x] Migrar revisão para `RevisionStep`
- [x] Extrair lógica da home para `useStudyDashboard`
- [x] Associar sessão de estudo a tópico/matéria
- [x] Ação "Estudar agora" na tabela

### Sprint 2

- [x] Flashcards baseados em anotações
- [x] Quiz adaptativo com dificuldade e contexto

### Sprint 3

- [x] Conectar Notebook ao fluxo de revisão
- [ ] Versionar storage para migrações futuras (`study-*-v2`)
- [ ] Persistência em banco por usuário (tópicos/sessões/agenda)

## Observações

- O projeto mantém compatibilidade com dados legados no localStorage.
- Em produção, recomenda-se migrar o núcleo de estudo para tabelas no Supabase.
