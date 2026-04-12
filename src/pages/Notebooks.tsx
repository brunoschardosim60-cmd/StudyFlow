import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, BookOpen, Trash2, Loader2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { ALL_SUBJECTS } from "@/lib/studyData";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Notebook {
  id: string;
  title: string;
  subject: string | null;
  cover_color: string;
  created_at: string;
  updated_at: string;
}

const COVER_COLORS = [
  "#3B82F6", "#8B5CF6", "#EC4899", "#F97316",
  "#10B981", "#EF4444", "#06B6D4", "#6366F1",
];

export default function Notebooks() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSubject, setNewSubject] = useState<string>("");
  const [newColor, setNewColor] = useState(COVER_COLORS[0]);

  useEffect(() => {
    if (user) loadNotebooks();
  }, [user]);

  const loadNotebooks = async () => {
    const { data, error } = await supabase
      .from("notebooks")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) {
      toast.error("Erro ao carregar cadernos");
      console.error(error);
    } else {
      setNotebooks(data || []);
    }
    setLoading(false);
  };

  const createNotebook = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    const { data, error } = await supabase
      .from("notebooks")
      .insert({
        title: newTitle.trim(),
        subject: newSubject || null,
        cover_color: newColor,
        user_id: user!.id,
      })
      .select()
      .single();
    if (error) {
      toast.error("Erro ao criar caderno");
      console.error(error);
    } else if (data) {
      setNotebooks((prev) => [data, ...prev]);
      setShowNew(false);
      setNewTitle("");
      setNewSubject("");
      toast.success("Caderno criado!");
      navigate(`/notebooks/${data.id}`);
    }
    setCreating(false);
  };

  const deleteNotebook = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Apagar este caderno e todas as páginas?")) return;
    const { error } = await supabase.from("notebooks").delete().eq("id", id);
    if (error) toast.error("Erro ao apagar");
    else setNotebooks((prev) => prev.filter((n) => n.id !== id));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-5xl mx-auto px-2 sm:px-4 py-5 sm:py-8 space-y-5 sm:space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigate("/")}
              className="rounded-lg h-11 w-11 sm:h-10 sm:w-10"
              title="Voltar"
              aria-label="Voltar"
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
            <h1 className="font-heading text-xl sm:text-2xl font-bold truncate">Meus Cadernos</h1>
          </div>
          <Button onClick={() => setShowNew(true)} className="gap-1.5 w-full sm:w-auto">
            <Plus className="w-4 h-4" /> Novo Caderno
          </Button>
        </div>

        {showNew && (
          <div className="glass-card rounded-xl p-4 space-y-3">
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Nome do caderno..."
              onKeyDown={(e) => e.key === "Enter" && createNotebook()}
              autoFocus
            />
            <div className="flex gap-3 flex-wrap items-end">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Matéria (opcional)</p>
                <Select value={newSubject} onValueChange={(v) => setNewSubject(v === "__none__" ? "" : v)}>
                  <SelectTrigger className="w-full sm:w-[180px]">
                    <SelectValue placeholder="Sem matéria" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Sem matéria</SelectItem>
                    {ALL_SUBJECTS.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Cor da capa</p>
                <div className="flex gap-1.5 flex-wrap max-w-[220px] sm:max-w-none">
                  {COVER_COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setNewColor(c)}
                      className={`w-11 h-11 sm:w-7 sm:h-7 rounded-lg transition-all ${newColor === c ? "ring-2 ring-offset-2 ring-primary scale-110" : ""}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex gap-2 ml-auto w-full sm:w-auto">
                <Button variant="ghost" size="sm" className="flex-1 sm:flex-none" onClick={() => setShowNew(false)}>Cancelar</Button>
                <Button size="sm" className="flex-1 sm:flex-none" onClick={createNotebook} disabled={creating}>
                  {creating && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
                  Criar
                </Button>
              </div>
            </div>
          </div>
        )}

        {notebooks.length === 0 && !showNew ? (
          <div className="text-center py-16 space-y-3">
            <BookOpen className="w-12 h-12 text-muted-foreground/40 mx-auto" />
            <p className="text-muted-foreground">Nenhum caderno ainda.</p>
            <Button onClick={() => setShowNew(true)} variant="outline" className="gap-1.5">
              <Plus className="w-4 h-4" /> Criar primeiro caderno
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
            {notebooks.map((nb) => (
              <div
                key={nb.id}
                onClick={() => navigate(`/notebooks/${nb.id}`)}
                className="group cursor-pointer"
              >
                <div
                  className="aspect-[3/4] rounded-xl flex flex-col justify-end p-4 relative overflow-hidden transition-transform hover:scale-[1.02] shadow-md"
                  style={{ backgroundColor: nb.cover_color }}
                >
                  <button
                    onClick={(e) => deleteNotebook(nb.id, e)}
                    className="absolute top-2 right-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 bg-black/30 rounded-lg min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-2 sm:p-1.5 text-white hover:bg-black/50 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <div className="bg-white/20 backdrop-blur-sm rounded-lg p-3">
                    <p className="font-heading font-bold text-white text-sm truncate">{nb.title}</p>
                    {nb.subject && (
                      <p className="text-white/70 text-xs truncate">{nb.subject}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
