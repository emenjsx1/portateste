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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      campaigns: {
        Row: {
          attachments: Json | null
          channel: string | null
          company_id: string
          content: string | null
          created_at: string | null
          created_by: string | null
          id: string
          scheduled_at: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["campaign_status"] | null
          subject: string | null
          title: string
          total_delivered: number | null
          total_read: number | null
          total_sent: number | null
          updated_at: string | null
        }
        Insert: {
          attachments?: Json | null
          channel?: string | null
          company_id: string
          content?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          scheduled_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["campaign_status"] | null
          subject?: string | null
          title: string
          total_delivered?: number | null
          total_read?: number | null
          total_sent?: number | null
          updated_at?: string | null
        }
        Update: {
          attachments?: Json | null
          channel?: string | null
          company_id?: string
          content?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          scheduled_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["campaign_status"] | null
          subject?: string | null
          title?: string
          total_delivered?: number | null
          total_read?: number | null
          total_sent?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          address: string | null
          city: string | null
          cnpj: string | null
          country: string | null
          created_at: string | null
          email: string | null
          id: string
          logo_url: string | null
          name: string
          phone: string | null
          qr_code_public: string | null
          updated_at: string | null
          website: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          cnpj?: string | null
          country?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          logo_url?: string | null
          name: string
          phone?: string | null
          qr_code_public?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          cnpj?: string | null
          country?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          phone?: string | null
          qr_code_public?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Relationships: []
      }
      company_plans: {
        Row: {
          company_id: string
          created_at: string | null
          expires_at: string | null
          id: string
          plan_id: string
          started_at: string | null
          status: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          plan_id: string
          started_at?: string | null
          status?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          plan_id?: string
          started_at?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_plans_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_plans_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          company_id: string
          created_at: string | null
          description: string | null
          id: string
          name: string
        }
        Insert: {
          company_id: string
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          company_id?: string
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount: number
          billing_details: Json | null
          company_id: string | null
          created_at: string | null
          currency: string | null
          due_date: string | null
          id: string
          invoice_number: string
          issued_at: string | null
          paid_at: string | null
          payment_method: string | null
          plan_id: string | null
          status: string
          updated_at: string | null
        }
        Insert: {
          amount: number
          billing_details?: Json | null
          company_id?: string | null
          created_at?: string | null
          currency?: string | null
          due_date?: string | null
          id?: string
          invoice_number: string
          issued_at?: string | null
          paid_at?: string | null
          payment_method?: string | null
          plan_id?: string | null
          status: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          billing_details?: Json | null
          company_id?: string | null
          created_at?: string | null
          currency?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string
          issued_at?: string | null
          paid_at?: string | null
          payment_method?: string | null
          plan_id?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      managers: {
        Row: {
          company_id: string
          created_at: string | null
          department_id: string | null
          email: string | null
          id: string
          name: string
          phone: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          department_id?: string | null
          email?: string | null
          id?: string
          name: string
          phone?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          department_id?: string | null
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "managers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "managers_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      message_logs: {
        Row: {
          channel: string
          company_id: string
          content: string
          created_at: string
          delivered_at: string | null
          direction: string
          error_message: string | null
          id: string
          instance_id: string | null
          message_id: string | null
          phone: string | null
          read_at: string | null
          status: string | null
          visitor_id: string | null
        }
        Insert: {
          channel?: string
          company_id: string
          content: string
          created_at?: string
          delivered_at?: string | null
          direction?: string
          error_message?: string | null
          id?: string
          instance_id?: string | null
          message_id?: string | null
          phone?: string | null
          read_at?: string | null
          status?: string | null
          visitor_id?: string | null
        }
        Update: {
          channel?: string
          company_id?: string
          content?: string
          created_at?: string
          delivered_at?: string | null
          direction?: string
          error_message?: string | null
          id?: string
          instance_id?: string | null
          message_id?: string | null
          phone?: string | null
          read_at?: string | null
          status?: string | null
          visitor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_logs_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_logs_visitor_id_fkey"
            columns: ["visitor_id"]
            isOneToOne: false
            referencedRelation: "visitors"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          attachments: Json | null
          category: string
          channel: string
          company_id: string | null
          content: string
          created_at: string | null
          id: string
          is_active: boolean | null
          is_default: boolean | null
          name: string
          subject: string | null
          updated_at: string | null
        }
        Insert: {
          attachments?: Json | null
          category?: string
          channel?: string
          company_id?: string | null
          content: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          name: string
          subject?: string | null
          updated_at?: string | null
        }
        Update: {
          attachments?: Json | null
          category?: string
          channel?: string
          company_id?: string | null
          content?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          name?: string
          subject?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          company_id: string
          created_at: string
          data: Json | null
          id: string
          is_read: boolean
          message: string
          title: string
          type: string
          user_id: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean
          message: string
          title: string
          type?: string
          user_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean
          message?: string
          title?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_requests: {
        Row: {
          amount: number
          company_id: string
          created_at: string | null
          current_plan_id: string | null
          id: string
          new_plan_id: string
          notes: string | null
          payment_method: string
          proof_url: string | null
          reference: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string | null
        }
        Insert: {
          amount?: number
          company_id: string
          created_at?: string | null
          current_plan_id?: string | null
          id?: string
          new_plan_id: string
          notes?: string | null
          payment_method?: string
          proof_url?: string | null
          reference?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string | null
          current_plan_id?: string | null
          id?: string
          new_plan_id?: string
          notes?: string | null
          payment_method?: string
          proof_url?: string | null
          reference?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_requests_current_plan_id_fkey"
            columns: ["current_plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_requests_new_plan_id_fkey"
            columns: ["new_plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          created_at: string | null
          currency: string | null
          departments_limit: number | null
          description: string | null
          description_en: string | null
          has_api: boolean | null
          has_email_campaigns: boolean | null
          has_reports: boolean | null
          has_whatsapp: boolean | null
          id: string
          is_active: boolean | null
          name: string
          name_en: string | null
          price: number
          price_brl: number | null
          price_eur: number | null
          price_usd: number | null
          price_zar: number | null
          users_limit: number | null
          visitors_limit: number | null
        }
        Insert: {
          created_at?: string | null
          currency?: string | null
          departments_limit?: number | null
          description?: string | null
          description_en?: string | null
          has_api?: boolean | null
          has_email_campaigns?: boolean | null
          has_reports?: boolean | null
          has_whatsapp?: boolean | null
          id?: string
          is_active?: boolean | null
          name: string
          name_en?: string | null
          price?: number
          price_brl?: number | null
          price_eur?: number | null
          price_usd?: number | null
          price_zar?: number | null
          users_limit?: number | null
          visitors_limit?: number | null
        }
        Update: {
          created_at?: string | null
          currency?: string | null
          departments_limit?: number | null
          description?: string | null
          description_en?: string | null
          has_api?: boolean | null
          has_email_campaigns?: boolean | null
          has_reports?: boolean | null
          has_whatsapp?: boolean | null
          id?: string
          is_active?: boolean | null
          name?: string
          name_en?: string | null
          price?: number
          price_brl?: number | null
          price_eur?: number | null
          price_usd?: number | null
          price_zar?: number | null
          users_limit?: number | null
          visitors_limit?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          company_id: string | null
          created_at: string | null
          full_name: string | null
          has_completed_onboarding: boolean | null
          id: string
          is_blocked: boolean | null
          is_super_admin: boolean | null
          phone: string | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          company_id?: string | null
          created_at?: string | null
          full_name?: string | null
          has_completed_onboarding?: boolean | null
          id: string
          is_blocked?: boolean | null
          is_super_admin?: boolean | null
          phone?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          company_id?: string | null
          created_at?: string | null
          full_name?: string | null
          has_completed_onboarding?: boolean | null
          id?: string
          is_blocked?: boolean | null
          is_super_admin?: boolean | null
          phone?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      smtp_settings: {
        Row: {
          company_id: string
          created_at: string | null
          from_email: string
          from_name: string | null
          host: string
          id: string
          is_active: boolean | null
          password: string
          port: number | null
          updated_at: string | null
          use_tls: boolean | null
          username: string
        }
        Insert: {
          company_id: string
          created_at?: string | null
          from_email: string
          from_name?: string | null
          host: string
          id?: string
          is_active?: boolean | null
          password: string
          port?: number | null
          updated_at?: string | null
          use_tls?: boolean | null
          username: string
        }
        Update: {
          company_id?: string
          created_at?: string | null
          from_email?: string
          from_name?: string | null
          host?: string
          id?: string
          is_active?: boolean | null
          password?: string
          port?: number | null
          updated_at?: string | null
          use_tls?: boolean | null
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "smtp_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      system_integrations: {
        Row: {
          config: Json
          created_at: string
          id: string
          service_name: string
          updated_at: string
        }
        Insert: {
          config?: Json
          created_at?: string
          id?: string
          service_name: string
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          id?: string
          service_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          key: string
          updated_at: string | null
          value: Json
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          key: string
          updated_at?: string | null
          value?: Json
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          key?: string
          updated_at?: string | null
          value?: Json
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      visit_history: {
        Row: {
          action: string
          action_by: string | null
          company_id: string
          created_at: string | null
          id: string
          notes: string | null
          visitor_id: string
        }
        Insert: {
          action: string
          action_by?: string | null
          company_id: string
          created_at?: string | null
          id?: string
          notes?: string | null
          visitor_id: string
        }
        Update: {
          action?: string
          action_by?: string | null
          company_id?: string
          created_at?: string | null
          id?: string
          notes?: string | null
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "visit_history_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visit_history_visitor_id_fkey"
            columns: ["visitor_id"]
            isOneToOne: false
            referencedRelation: "visitors"
            referencedColumns: ["id"]
          },
        ]
      }
      visitors: {
        Row: {
          check_in_at: string | null
          check_out_at: string | null
          company_id: string
          company_name: string | null
          created_at: string | null
          created_by: string | null
          department_id: string | null
          document_number: string | null
          document_type: string | null
          email: string | null
          feedback: string | null
          feedback_at: string | null
          full_name: string
          id: string
          manager_id: string | null
          notes: string | null
          phone: string | null
          photo_url: string | null
          qr_code: string | null
          rating: number | null
          status: Database["public"]["Enums"]["visitor_status"] | null
          updated_at: string | null
        }
        Insert: {
          check_in_at?: string | null
          check_out_at?: string | null
          company_id: string
          company_name?: string | null
          created_at?: string | null
          created_by?: string | null
          department_id?: string | null
          document_number?: string | null
          document_type?: string | null
          email?: string | null
          feedback?: string | null
          feedback_at?: string | null
          full_name: string
          id?: string
          manager_id?: string | null
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          qr_code?: string | null
          rating?: number | null
          status?: Database["public"]["Enums"]["visitor_status"] | null
          updated_at?: string | null
        }
        Update: {
          check_in_at?: string | null
          check_out_at?: string | null
          company_id?: string
          company_name?: string | null
          created_at?: string | null
          created_by?: string | null
          department_id?: string | null
          document_number?: string | null
          document_type?: string | null
          email?: string | null
          feedback?: string | null
          feedback_at?: string | null
          full_name?: string
          id?: string
          manager_id?: string | null
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          qr_code?: string | null
          rating?: number | null
          status?: Database["public"]["Enums"]["visitor_status"] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "visitors_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visitors_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visitors_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "managers"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_instances: {
        Row: {
          company_id: string
          created_at: string | null
          evolution_api_key: string | null
          evolution_api_url: string | null
          id: string
          instance_name: string
          phone_number: string | null
          qr_code: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          evolution_api_key?: string | null
          evolution_api_url?: string | null
          id?: string
          instance_name: string
          phone_number?: string | null
          qr_code?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          evolution_api_key?: string | null
          evolution_api_url?: string | null
          id?: string
          instance_name?: string
          phone_number?: string | null
          qr_code?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_instances_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_queue: {
        Row: {
          attempts: number
          company_id: string
          created_at: string
          created_by: string | null
          error_message: string | null
          id: string
          instance_id: string
          max_attempts: number
          message: string
          phone: string
          scheduled_at: string
          sent_at: string | null
          status: string
          visitor_id: string | null
        }
        Insert: {
          attempts?: number
          company_id: string
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          id?: string
          instance_id: string
          max_attempts?: number
          message: string
          phone: string
          scheduled_at?: string
          sent_at?: string | null
          status?: string
          visitor_id?: string | null
        }
        Update: {
          attempts?: number
          company_id?: string
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          id?: string
          instance_id: string
          max_attempts?: number
          message?: string
          phone?: string
          scheduled_at?: string
          sent_at?: string | null
          status?: string
          visitor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_queue_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_queue_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_queue_visitor_id_fkey"
            columns: ["visitor_id"]
            isOneToOne: false
            referencedRelation: "visitors"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_super_admin_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          user_id: string
          full_name: string
          avatar_url: string
          email: string
          phone: string
          company_id: string
          company_name: string
          company_cnpj: string
          plan_id: string
          plan_name: string
          subscription_status: string
          expires_at: string
        }[]
      }
      get_user_company_id: {
        Args: {
          _user_id: string
        }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_super_admin: {
        Args: {
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user" | "manager" | "super_admin"
      campaign_status: "draft" | "scheduled" | "sent" | "failed"
      visitor_status: "pending" | "checked_in" | "checked_out" | "cancelled"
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
    Enums: {
      app_role: ["admin", "user", "manager", "super_admin"],
      campaign_status: ["draft", "scheduled", "sent", "failed"],
      visitor_status: ["pending", "checked_in", "checked_out", "cancelled"],
    },
  },
} as const
