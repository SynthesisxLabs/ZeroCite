export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      audit_runs: {
        Row: {
          audit_id: string;
          competitor_domain: string | null;
          country: string;
          created_at: string;
          id: string;
          mode: string;
          overlap_percent: number;
          paradox_domain: string | null;
          query: string;
          report: Json;
          target_domain: string | null;
          target_score: number | null;
          total_cache_saved_credits: number;
          total_estimated_credits: number;
          user_id: string | null;
          winner_score: number | null;
          workspace_key: string | null;
        };
        Insert: {
          audit_id: string;
          competitor_domain?: string | null;
          country?: string;
          created_at?: string;
          id?: string;
          mode?: string;
          overlap_percent?: number;
          paradox_domain?: string | null;
          query: string;
          report: Json;
          target_domain?: string | null;
          target_score?: number | null;
          total_cache_saved_credits?: number;
          total_estimated_credits?: number;
          user_id?: string | null;
          winner_score?: number | null;
          workspace_key?: string | null;
        };
        Update: {
          audit_id?: string;
          competitor_domain?: string | null;
          country?: string;
          created_at?: string;
          id?: string;
          mode?: string;
          overlap_percent?: number;
          paradox_domain?: string | null;
          query?: string;
          report?: Json;
          target_domain?: string | null;
          target_score?: number | null;
          total_cache_saved_credits?: number;
          total_estimated_credits?: number;
          user_id?: string | null;
          winner_score?: number | null;
          workspace_key?: string | null;
        };
        Relationships: [];
      };
      billing_orders: {
        Row: {
          amount: number;
          created_at: string;
          currency: string;
          id: string;
          payment_link_id: string;
          plan: string;
          raw_payload: Json | null;
          razorpay_event_id: string | null;
          razorpay_payment_id: string | null;
          reference_id: string;
          short_url: string | null;
          status: string;
          updated_at: string;
          user_id: string | null;
          workspace_key: string | null;
        };
        Insert: {
          amount: number;
          created_at?: string;
          currency?: string;
          id?: string;
          payment_link_id: string;
          plan: string;
          raw_payload?: Json | null;
          razorpay_event_id?: string | null;
          razorpay_payment_id?: string | null;
          reference_id: string;
          short_url?: string | null;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
          workspace_key?: string | null;
        };
        Update: {
          amount?: number;
          created_at?: string;
          currency?: string;
          id?: string;
          payment_link_id?: string;
          plan?: string;
          raw_payload?: Json | null;
          razorpay_event_id?: string | null;
          razorpay_payment_id?: string | null;
          reference_id?: string;
          short_url?: string | null;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
          workspace_key?: string | null;
        };
        Relationships: [];
      };
      cache_entries: {
        Row: {
          cache_key: string;
          content_type: string;
          created_at: string;
          credits_estimated: number;
          endpoint: string;
          expires_at: string | null;
          params_json: string;
          response_body: string;
          status_code: number;
        };
        Insert: {
          cache_key: string;
          content_type?: string;
          created_at?: string;
          credits_estimated?: number;
          endpoint: string;
          expires_at?: string | null;
          params_json?: string;
          response_body: string;
          status_code?: number;
        };
        Update: {
          cache_key?: string;
          content_type?: string;
          created_at?: string;
          credits_estimated?: number;
          endpoint?: string;
          expires_at?: string | null;
          params_json?: string;
          response_body?: string;
          status_code?: number;
        };
        Relationships: [];
      };
      credit_audit_log: {
        Row: {
          cache_hit: boolean;
          created_at: string;
          endpoint: string;
          estimated_credits: number;
          id: number;
          latency_ms: number;
          params_summary: string;
          session_id: string | null;
          status_code: number;
        };
        Insert: {
          cache_hit?: boolean;
          created_at?: string;
          endpoint: string;
          estimated_credits?: number;
          id?: number;
          latency_ms?: number;
          params_summary?: string;
          session_id?: string | null;
          status_code?: number;
        };
        Update: {
          cache_hit?: boolean;
          created_at?: string;
          endpoint?: string;
          estimated_credits?: number;
          id?: number;
          latency_ms?: number;
          params_summary?: string;
          session_id?: string | null;
          status_code?: number;
        };
        Relationships: [];
      };
      scheduled_monitors: {
        Row: {
          cadence: string;
          competitor_domain: string | null;
          country: string;
          created_at: string;
          enabled: boolean;
          id: string;
          last_run_at: string | null;
          last_signal_score: number | null;
          query: string;
          subscriber_key: string;
          target_domain: string | null;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          cadence?: string;
          competitor_domain?: string | null;
          country?: string;
          created_at?: string;
          enabled?: boolean;
          id?: string;
          last_run_at?: string | null;
          last_signal_score?: number | null;
          query: string;
          subscriber_key: string;
          target_domain?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          cadence?: string;
          competitor_domain?: string | null;
          country?: string;
          created_at?: string;
          enabled?: boolean;
          id?: string;
          last_run_at?: string | null;
          last_signal_score?: number | null;
          query?: string;
          subscriber_key?: string;
          target_domain?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          created_at: string;
          credits_used_this_period: number;
          customer_email: string | null;
          id: string;
          monthly_credit_quota: number;
          payment_link_id: string | null;
          plan: string;
          status: string;
          subscriber_key: string;
          updated_at: string;
          user_id: string | null;
          valid_until: string | null;
        };
        Insert: {
          created_at?: string;
          credits_used_this_period?: number;
          customer_email?: string | null;
          id?: string;
          monthly_credit_quota?: number;
          payment_link_id?: string | null;
          plan?: string;
          status?: string;
          subscriber_key: string;
          updated_at?: string;
          user_id?: string | null;
          valid_until?: string | null;
        };
        Update: {
          created_at?: string;
          credits_used_this_period?: number;
          customer_email?: string | null;
          id?: string;
          monthly_credit_quota?: number;
          payment_link_id?: string | null;
          plan?: string;
          status?: string;
          subscriber_key?: string;
          updated_at?: string;
          user_id?: string | null;
          valid_until?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
