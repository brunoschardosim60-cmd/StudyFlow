import { useState } from "react";
import { WeeklySlot, Subject, ALL_SUBJECTS, SUBJECT_COLORS } from "@/lib/studyData";
import { Check } from "lucide-react";

const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

interface WeeklyScheduleProps {
  slots: WeeklySlot[];
  onChange: (slots: WeeklySlot[]) => void;
}

export function WeeklySchedule({ slots, onChange }: WeeklyScheduleProps) {
  const [editingSlot, setEditingSlot] = useState<string | null>(null);

  const horarios = [...new Set(slots.map((s) => s.horario))].sort();

  const getSlot = (horario: string, dia: number) =>
    slots.find((s) => s.horario === horario && s.dia === dia);

  const updateSlot = (id: string, updates: Partial<WeeklySlot>) => {
    onChange(slots.map((s) => (s.id === id ? { ...s, ...updates } : s)));
  };

  return (
    <div className="glass-card rounded-xl overflow-hidden">
      <div className="overflow-x-auto px-1 sm:px-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <th className="p-3 font-heading font-semibold text-left">Horário</th>
              {DIAS.map((dia) => (
                <th key={dia} className="p-3 font-heading font-semibold text-center">{dia}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {horarios.map((horario) => (
              <tr key={horario} className="border-b border-border/50">
                <td className="p-3 font-medium text-muted-foreground">{horario}</td>
                {DIAS.map((_, dia) => {
                  const slot = getSlot(horario, dia);
                  if (!slot) return <td key={dia} className="p-2" />;

                  const isEditing = editingSlot === slot.id;

                  return (
                    <td key={dia} className="p-2">
                      {isEditing ? (
                        <div className="space-y-1">
                          <select
                            value={slot.materia || ""}
                            onChange={(e) => updateSlot(slot.id, { materia: (e.target.value || null) as Subject | null })}
                            className="w-full text-xs px-2 py-1 rounded bg-muted border border-border"
                          >
                            <option value="">—</option>
                            {ALL_SUBJECTS.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={slot.descricao}
                            onChange={(e) => updateSlot(slot.id, { descricao: e.target.value })}
                            placeholder="Descrição..."
                            className="w-full text-xs px-2 py-1 rounded bg-muted border border-border"
                          />
                          <button
                            onClick={() => setEditingSlot(null)}
                            className="text-xs text-primary font-medium"
                          >
                            OK
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => setEditingSlot(slot.id)}
                          className={`p-2 rounded-lg cursor-pointer min-h-[40px] flex flex-col gap-1 transition-all hover:ring-2 hover:ring-primary/20
                            ${slot.materia ? `${SUBJECT_COLORS[slot.materia]} bg-opacity-15` : "bg-muted/30"}`}
                        >
                          {slot.materia && (
                            <span className={`text-[10px] font-bold uppercase tracking-wider ${slot.materia ? "text-primary-foreground" : ""}`}>
                              {slot.materia}
                            </span>
                          )}
                          {slot.descricao && (
                            <span className="text-[10px] text-primary-foreground/80 truncate">{slot.descricao}</span>
                          )}
                          {slot.concluido && (
                            <Check className="w-3 h-3 text-secondary" />
                          )}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
