export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      admin_action_logs: {
        Row: {
          action_type: string
          admin_id: string
          after_state: Json | null
          before_state: Json | null
          created_at: string
          id: string
          note: string
          user_id: string
        }
        Insert: {
          action_type: string
          admin_id: string
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          id?: string
          note?: string
          user_id: string
        }
        Update: {
          action_type?: string
          admin_id?: string
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          id?: string
          note?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_user_snapshots: {
        Row: {
          created_at: string
          created_by: string
          id: string
          reason: string
          snapshot: Json
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          reason?: string
          snapshot?: Json
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          reason?: string
          snapshot?: Json
          user_id?: string
        }
        Relationships: []
      }
      notebook_pages: {
        Row: {
          content: string
          created_at: string
          drawing_data: Json | null
          id: string
          notebook_id: string
          page_number: number
          updated_at: string
          user_id: string
        }
        Insert: {
          content?: string
          created_at?: string
          drawing_data?: Json | null
          id?: string
          notebook_id: string
          page_number?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          drawing_data?: Json | null
          id?: string
          notebook_id?: string
          page_number?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notebook_pages_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "notebooks"
            referencedColumns: ["id"]
          },
        ]
      }
      notebook_page_state: {
        Row: {
          created_at: string
          link_payload: Json
          meta_payload: Json
          notebook_id: string
          page_id: string
          summary: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          link_payload?: Json
          meta_payload?: Json
          notebook_id: string
          page_id: string
          summary?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          link_payload?: Json
          meta_payload?: Json
          notebook_id?: string
          page_id?: string
          summary?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notebook_page_state_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "notebooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebook_page_state_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: true
            referencedRelation: "notebook_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      notebook_ai_activities: {
        Row: {
          created_at: string
          detail: string
          id: string
          notebook_id: string | null
          page_id: string | null
          title: string
          topic_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          detail?: string
          id?: string
          notebook_id?: string | null
          page_id?: string | null
          title: string
          topic_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: string
          id?: string
          notebook_id?: string | null
          page_id?: string | null
          title?: string
          topic_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notebook_ai_activities_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "notebooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebook_ai_activities_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "notebook_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      notebooks: {
        Row: {
          cover_color: string
          created_at: string
          id: string
          subject: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cover_color?: string
          created_at?: string
          id?: string
          subject?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cover_color?: string
          created_at?: string
          id?: string
          subject?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          is_admin: boolean
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id: string
          is_admin?: boolean
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_admin?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      study_state: {
        Row: {
          created_at: string
          sessions: Json
          topics: Json
          updated_at: string
          user_id: string
          weekly_slots: Json
        }
        Insert: {
          created_at?: string
          sessions?: Json
          topics?: Json
          updated_at?: string
          user_id: string
          weekly_slots?: Json
        }
        Update: {
          created_at?: string
          sessions?: Json
          topics?: Json
          updated_at?: string
          user_id?: string
          weekly_slots?: Json
        }
        Relationships: []
      }
      study_sessions: {
        Row: {
          created_at: string
          duration_ms: number
          end_at: string | null
          id: string
          start_at: string
          subject: string | null
          topic_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          duration_ms?: number
          end_at?: string | null
          id: string
          start_at: string
          subject?: string | null
          topic_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          duration_ms?: number
          end_at?: string | null
          id?: string
          start_at?: string
          subject?: string | null
          topic_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      gamification_profiles: {
        Row: {
          created_at: string
          state: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          state?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          state?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      study_topics: {
        Row: {
          created_at: string
          flashcards: Json
          id: string
          materia: string
          notas: string
          quiz_attempts: number
          quiz_errors: Json
          quiz_last_score: number | null
          rating: number
          revisions: Json
          skip_weekends_revisions: boolean
          study_date: string
          tema: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          flashcards?: Json
          id: string
          materia: string
          notas?: string
          quiz_attempts?: number
          quiz_errors?: Json
          quiz_last_score?: number | null
          rating?: number
          revisions?: Json
          skip_weekends_revisions?: boolean
          study_date: string
          tema: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          flashcards?: Json
          id?: string
          materia?: string
          notas?: string
          quiz_attempts?: number
          quiz_errors?: Json
          quiz_last_score?: number | null
          rating?: number
          revisions?: Json
          skip_weekends_revisions?: boolean
          study_date?: string
          tema?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      weekly_slots: {
        Row: {
          concluido: boolean
          created_at: string
          descricao: string
          dia: number
          horario: string
          id: string
          materia: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          concluido?: boolean
          created_at?: string
          descricao?: string
          dia: number
          horario: string
          id: string
          materia?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          concluido?: boolean
          created_at?: string
          descricao?: string
          dia?: number
          horario?: string
          id?: string
          materia?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
