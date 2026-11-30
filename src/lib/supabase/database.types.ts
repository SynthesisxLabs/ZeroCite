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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      api_keys: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          revoked_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          revoked_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      api_rate_limits: {
        Row: {
          bucket_key: string
          hit_count: number
          updated_at: string
          window_start: string
        }
        Insert: {
          bucket_key: string
          hit_count?: number
          updated_at?: string
          window_start?: string
        }
        Update: {
          bucket_key?: string
          hit_count?: number
          updated_at?: string
          window_start?: string
        }
        Relationships: []
      }
      audit_runs: {
        Row: {
          audit_id: string
          competitor_domain: string | null
          country: string
          created_at: string
          id: string
          mode: string
          overlap_percent: number
          paradox_domain: string | null
          query: string
          report: Json
          target_domain: string | null
          target_score: number | null
          total_cache_saved_credits: number
          total_estimated_credits: number
          user_id: string | null
          winner_score: number | null
          workspace_id: string | null
          workspace_key: string | null
        }
        Insert: {
          audit_id: string
          competitor_domain?: string | null
          country?: string
          created_at?: string
          id?: string
          mode?: string
          overlap_percent?: number
          paradox_domain?: string | null
          query: string
          report: Json
          target_domain?: string | null
          target_score?: number | null
          total_cache_saved_credits?: number
          total_estimated_credits?: number
          user_id?: string | null
          winner_score?: number | null
          workspace_id?: string | null
          workspace_key?: string | null
        }
        Update: {
          audit_id?: string
          competitor_domain?: string | null
          country?: string
          created_at?: string
          id?: string
          mode?: string
          overlap_percent?: number
          paradox_domain?: string | null
          query?: string
          report?: Json
          target_domain?: string | null
          target_score?: number | null
          total_cache_saved_credits?: number
          total_estimated_credits?: number
          user_id?: string | null
          winner_score?: number | null
          workspace_id?: string | null
          workspace_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_orders: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          payment_link_id: string
          plan: string
          raw_payload: Json | null
          razorpay_event_id: string | null
          razorpay_payment_id: string | null
          reference_id: string
          short_url: string | null
          status: string
          updated_at: string
          user_id: string | null
          workspace_id: string | null
          workspace_key: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          payment_link_id: string
          plan: string
          raw_payload?: Json | null
          razorpay_event_id?: string | null
          razorpay_payment_id?: string | null
          reference_id: string
          short_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          workspace_id?: string | null
          workspace_key?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          payment_link_id?: string
          plan?: string
          raw_payload?: Json | null
          razorpay_event_id?: string | null
          razorpay_payment_id?: string | null
          reference_id?: string
          short_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          workspace_id?: string | null
          workspace_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_orders_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      cache_entries: {
        Row: {
          cache_key: string
          content_type: string
          created_at: string
          credits_estimated: number
          endpoint: string
          expires_at: string | null
          params_json: string
          response_body: string
          status_code: number
        }
        Insert: {
          cache_key: string
          content_type?: string
          created_at?: string
          credits_estimated?: number
          endpoint: string
          expires_at?: string | null
          params_json?: string
          response_body: string
          status_code?: number
        }
        Update: {
          cache_key?: string
          content_type?: string
          created_at?: string
          credits_estimated?: number
          endpoint?: string
          expires_at?: string | null
          params_json?: string
          response_body?: string
          status_code?: number
        }
        Relationships: []
      }
      credit_audit_log: {
        Row: {
          cache_hit: boolean
          created_at: string
          endpoint: string
          estimated_credits: number
          id: number
          latency_ms: number
          params_summary: string
          session_id: string | null
          status_code: number
          workspace_id: string | null
        }
        Insert: {
          cache_hit?: boolean
          created_at?: string
          endpoint: string
          estimated_credits?: number
          id?: number
          latency_ms?: number
          params_summary?: string
          session_id?: string | null
          status_code?: number
          workspace_id?: string | null
        }
        Update: {
          cache_hit?: boolean
          created_at?: string
          endpoint?: string
          estimated_credits?: number
          id?: number
          latency_ms?: number
          params_summary?: string
          session_id?: string | null
          status_code?: number
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "credit_audit_log_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          default_workspace_id: string | null
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          default_workspace_id?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          default_workspace_id?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_profiles_default_workspace"
            columns: ["default_workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_monitors: {
        Row: {
          cadence: string
          competitor_domain: string | null
          country: string
          created_at: string
          enabled: boolean
          id: string
          last_run_at: string | null
          last_signal_score: number | null
          query: string
          subscriber_key: string
          target_domain: string | null
          updated_at: string
          user_id: string | null
          workspace_id: string | null
        }
        Insert: {
          cadence?: string
          competitor_domain?: string | null
          country?: string
          created_at?: string
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          last_signal_score?: number | null
          query: string
          subscriber_key: string
          target_domain?: string | null
          updated_at?: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          cadence?: string
          competitor_domain?: string | null
          country?: string
          created_at?: string
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          last_signal_score?: number | null
          query?: string
          subscriber_key?: string
          target_domain?: string | null
          updated_at?: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_monitors_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cached_audits_used: number
          created_at: string
          credits_used_this_period: number
          customer_email: string | null
          id: string
          monthly_credit_quota: number
          payment_link_id: string | null
          plan: string
          status: string
          subscriber_key: string
          updated_at: string
          user_id: string | null
          valid_until: string | null
          workspace_id: string | null
        }
        Insert: {
          cached_audits_used?: number
          created_at?: string
          credits_used_this_period?: number
          customer_email?: string | null
          id?: string
          monthly_credit_quota?: number
          payment_link_id?: string | null
          plan?: string
          status?: string
          subscriber_key: string
          updated_at?: string
          user_id?: string | null
          valid_until?: string | null
          workspace_id?: string | null
        }
        Update: {
          cached_audits_used?: number
          created_at?: string
          credits_used_this_period?: number
          customer_email?: string | null
          id?: string
          monthly_credit_quota?: number
          payment_link_id?: string | null
          plan?: string
          status?: string
          subscriber_key?: string
          updated_at?: string
          user_id?: string | null
          valid_until?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          role: string
          user_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          role?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_rate_limit: {
        Args: { p_bucket_key: string; p_limit: number; p_window_ms: number }
        Returns: {
          allowed: boolean
          remaining: number
          retry_after_seconds: number
        }[]
      }
      cleanup_expired_cache: { Args: never; Returns: number }
      consume_cached_audit_quota: {
        Args: { p_free_limit?: number; p_subscriber_key: string }
        Returns: {
          allowed: boolean
          cached_used: number
          plan: string
          remaining_cached: number
        }[]
      }
      consume_subscriber_credits: {
        Args: { p_credits: number; p_subscriber_key: string }
        Returns: {
          allowed: boolean
          credits_used_this_period: number
          monthly_credit_quota: number
          plan: string
          remaining_credits: number
        }[]
      }
      get_telemetry_summary: {
        Args: never
        Returns: {
          cache_hit_count: number
          live_call_count: number
          total_credits_saved_by_cache: number
          total_live_credits_spent: number
        }[]
      }
      get_telemetry_summary_scoped: {
        Args: { p_workspace_id?: string }
        Returns: {
          cache_hit_count: number
          live_call_count: number
          total_credits_saved_by_cache: number
          total_live_credits_spent: number
        }[]
      }
      is_workspace_member: {
        Args: { p_workspace_id: string }
        Returns: boolean
      }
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
