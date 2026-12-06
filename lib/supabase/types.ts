export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          username_key: string | null;
          full_name: string;
          employee_code: string | null;
          email: string | null;
          department: string | null;
          department_id: string | null;
          role: "employee" | "manager" | "ceo" | "admin" | "owner";
          avatar_url: string | null;
          must_change_password: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username: string;
          full_name: string;
          employee_code?: string | null;
          email?: string | null;
          department?: string | null;
          department_id?: string | null;
          role?: "employee" | "manager" | "ceo" | "admin" | "owner";
          avatar_url?: string | null;
          must_change_password?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          full_name?: string;
          employee_code?: string | null;
          email?: string | null;
          department?: string | null;
          department_id?: string | null;
          role?: "employee" | "manager" | "ceo" | "admin" | "owner";
          avatar_url?: string | null;
          must_change_password?: boolean;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      app_settings: {
        Row: {
          organization_id: string;
          id: number;
          price_per_day_irt: number;
          min_lead_days: number;
          max_advance_days: number;
          coffee_price_per_shot_irt: number;
          coffee_max_shots_per_day: number;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: number;
          price_per_day_irt?: number;
          min_lead_days?: number;
          max_advance_days?: number;
          coffee_price_per_shot_irt?: number;
          coffee_max_shots_per_day?: number;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          price_per_day_irt?: number;
          min_lead_days?: number;
          max_advance_days?: number;
          coffee_price_per_shot_irt?: number;
          coffee_max_shots_per_day?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      weekly_menu: {
        Row: {
          organization_id: string;
          weekday: number;
          main_dish: string;
          side_or_drink: string | null;
          tag: string | null;
          is_enabled: boolean;
          category_id: string | null;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          weekday: number;
          main_dish: string;
          side_or_drink?: string | null;
          tag?: string | null;
          is_enabled?: boolean;
          category_id?: string | null;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          main_dish?: string;
          side_or_drink?: string | null;
          tag?: string | null;
          is_enabled?: boolean;
          category_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      menu_overrides: {
        Row: {
          organization_id: string;
          service_date: string;
          main_dish: string | null;
          side_or_drink: string | null;
          tag: string | null;
          is_closed: boolean;
          category_id: string | null;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          service_date: string;
          main_dish?: string | null;
          side_or_drink?: string | null;
          tag?: string | null;
          is_closed?: boolean;
          category_id?: string | null;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          main_dish?: string | null;
          side_or_drink?: string | null;
          tag?: string | null;
          is_closed?: boolean;
          category_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      lunch_reservations: {
        Row: {
          organization_id: string;
          id: string;
          user_id: string;
          service_date: string;
          price_irt: number;
          created_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          user_id: string;
          service_date: string;
          price_irt?: number;
          created_at?: string;
        };
        Update: {
          organization_id?: string;
          service_date?: string;
          price_irt?: number;
        };
        Relationships: [];
      };
      lunch_guests: {
        Row: {
          organization_id: string;
          id: string;
          service_date: string;
          name: string;
          note: string | null;
          price_irt: number;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          service_date: string;
          name: string;
          note?: string | null;
          price_irt?: number;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          organization_id?: string;
          service_date?: string;
          name?: string;
          note?: string | null;
          price_irt?: number;
        };
        Relationships: [];
      };
      services: {
        Row: {
          organization_id: string;
          id: string;
          slug: string;
          name: string;
          unit_label: string;
          description: string | null;
          price_irt: number;
          max_per_day: number;
          is_active: boolean;
          sort_order: number;
          category_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          slug: string;
          name: string;
          unit_label?: string;
          description?: string | null;
          price_irt?: number;
          max_per_day?: number;
          is_active?: boolean;
          sort_order?: number;
          category_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          slug?: string;
          name?: string;
          unit_label?: string;
          description?: string | null;
          price_irt?: number;
          max_per_day?: number;
          is_active?: boolean;
          sort_order?: number;
          category_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      service_orders: {
        Row: {
          organization_id: string;
          id: string;
          user_id: string;
          service_id: string;
          service_date: string;
          quantity: number;
          unit_price_irt: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          user_id: string;
          service_id: string;
          service_date: string;
          quantity: number;
          unit_price_irt?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          service_date?: string;
          quantity?: number;
          unit_price_irt?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      departments: {
        Row: {
          organization_id: string;
          id: string;
          name: string;
          manager_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          name: string;
          manager_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          name?: string;
          manager_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      organizations: {
        Row: {
          id: string;
          slug: string;
          name: string;
          status: string;
          plan: string;
          is_default: boolean;
          created_by: string | null;
          settings: Json;
          archived_at: string | null;
          archived_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          status?: string;
          plan?: string;
          is_default?: boolean;
          created_by?: string | null;
          settings?: Json;
          archived_at?: string | null;
          archived_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          slug?: string;
          name?: string;
          status?: string;
          plan?: string;
          is_default?: boolean;
          settings?: Json;
          archived_at?: string | null;
          archived_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      organization_members: {
        Row: {
          organization_id: string;
          user_id: string;
          role: string;
          status: string;
          department_id: string | null;
          employee_code: string | null;
          joined_at: string | null;
          invited_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id: string;
          user_id: string;
          role?: string;
          status?: string;
          department_id?: string | null;
          employee_code?: string | null;
          joined_at?: string | null;
          invited_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          role?: string;
          status?: string;
          department_id?: string | null;
          employee_code?: string | null;
          joined_at?: string | null;
          invited_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      organization_invites: {
        Row: {
          id: string;
          organization_id: string;
          token_hash: string;
          role: string;
          email: string | null;
          employee_code: string | null;
          max_uses: number;
          uses: number;
          expires_at: string;
          revoked_at: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          token_hash: string;
          role?: string;
          email?: string | null;
          employee_code?: string | null;
          max_uses?: number;
          uses?: number;
          expires_at?: string;
          revoked_at?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          role?: string;
          email?: string | null;
          employee_code?: string | null;
          max_uses?: number;
          uses?: number;
          expires_at?: string;
          revoked_at?: string | null;
        };
        Relationships: [];
      };
      digital_settings: {
        Row: {
          organization_id: string;
          id: number;
          self_service_enabled: boolean;
          default_inbound_ids: number[];
          manager_quota_cap: number;
          sub_base_url: string | null;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: number;
          self_service_enabled?: boolean;
          default_inbound_ids?: number[];
          manager_quota_cap?: number;
          sub_base_url?: string | null;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          self_service_enabled?: boolean;
          default_inbound_ids?: number[];
          manager_quota_cap?: number;
          sub_base_url?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      v2ray_quotas: {
        Row: {
          organization_id: string;
          user_id: string;
          max_configs: number;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          user_id: string;
          max_configs?: number;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          max_configs?: number;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      v2ray_configs: {
        Row: {
          organization_id: string;
          id: string;
          user_id: string;
          label: string;
          client_id: string;
          sub_id: string;
          email: string;
          inbound_ids: number[];
          status: "active" | "revoked" | "error";
          traffic_limit_gb: number | null;
          expires_on: string | null;
          error_message: string | null;
          created_by: string | null;
          revoked_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          user_id: string;
          label: string;
          client_id: string;
          sub_id: string;
          email: string;
          inbound_ids?: number[];
          status?: "active" | "revoked" | "error";
          traffic_limit_gb?: number | null;
          expires_on?: string | null;
          error_message?: string | null;
          created_by?: string | null;
          revoked_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          status?: "active" | "revoked" | "error";
          inbound_ids?: number[];
          error_message?: string | null;
          revoked_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      access_capabilities: {
        Row: {
          key: string;
          group_key: string;
          sort_order: number;
          scopes: string[];
          category_module: string | null;
          created_at: string;
        };
        Insert: {
          key: string;
          group_key: string;
          sort_order?: number;
          scopes?: string[];
          category_module?: string | null;
          created_at?: string;
        };
        Update: {
          group_key?: string;
          sort_order?: number;
          scopes?: string[];
          category_module?: string | null;
        };
        Relationships: [];
      };
      access_categories: {
        Row: {
          organization_id: string;
          id: string;
          module: string;
          slug: string;
          name: string;
          description: string | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          module: string;
          slug: string;
          name: string;
          description?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          module?: string;
          slug?: string;
          name?: string;
          description?: string | null;
          sort_order?: number;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      access_grants: {
        Row: {
          organization_id: string;
          id: string;
          subject_type: "role" | "team" | "team_manager" | "user";
          role: "employee" | "manager" | "ceo" | "admin" | "owner" | null;
          department_id: string | null;
          user_id: string | null;
          capability: string;
          category_id: string | null;
          mode: "grant" | "deny";
          scope: "none" | "self" | "team" | "all";
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          subject_type: "role" | "team" | "team_manager" | "user";
          role?: "employee" | "manager" | "ceo" | "admin" | "owner" | null;
          department_id?: string | null;
          user_id?: string | null;
          capability: string;
          category_id?: string | null;
          mode?: "grant" | "deny";
          scope?: "none" | "self" | "team" | "all";
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          subject_type?: "role" | "team" | "team_manager" | "user";
          role?: "employee" | "manager" | "ceo" | "admin" | "owner" | null;
          department_id?: string | null;
          user_id?: string | null;
          capability?: string;
          category_id?: string | null;
          mode?: "grant" | "deny";
          scope?: "none" | "self" | "team" | "all";
          updated_at?: string;
        };
        Relationships: [];
      };
      org_board_posts: {
        Row: {
          organization_id: string;
          id: string;
          author_id: string;
          title: string;
          body: string;
          tag: string | null;
          is_pinned: boolean;
          pinned_at: string | null;
          pinned_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          author_id: string;
          title: string;
          body: string;
          tag?: string | null;
          is_pinned?: boolean;
          pinned_at?: string | null;
          pinned_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          title?: string;
          body?: string;
          tag?: string | null;
          is_pinned?: boolean;
          pinned_at?: string | null;
          pinned_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      org_events: {
        Row: {
          organization_id: string;
          id: string;
          title: string;
          description: string | null;
          starts_at: string;
          is_main: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          title: string;
          description?: string | null;
          starts_at: string;
          is_main?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          title?: string;
          description?: string | null;
          starts_at?: string;
          is_main?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          organization_id: string;
          id: string;
          name: string;
          description: string | null;
          color: string;
          icon: string;
          status: "active" | "archived";
          created_by: string | null;
          archived_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          name: string;
          description?: string | null;
          color?: string;
          icon?: string;
          status?: "active" | "archived";
          created_by?: string | null;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          name?: string;
          description?: string | null;
          color?: string;
          icon?: string;
          status?: "active" | "archived";
          created_by?: string | null;
          archived_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_members: {
        Row: {
          organization_id: string;
          id: string;
          project_id: string;
          user_id: string | null;
          department_id: string | null;
          added_by: string | null;
          created_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          project_id: string;
          user_id?: string | null;
          department_id?: string | null;
          added_by?: string | null;
          created_at?: string;
        };
        Update: {
          organization_id?: string;
          project_id?: string;
          user_id?: string | null;
          department_id?: string | null;
          added_by?: string | null;
        };
        Relationships: [];
      };
      project_columns: {
        Row: {
          organization_id: string;
          id: string;
          project_id: string;
          name: string;
          workflow_status: "todo" | "doing" | "done";
          position: number;
          is_default: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          project_id: string;
          name: string;
          workflow_status: "todo" | "doing" | "done";
          position?: number;
          is_default?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          project_id?: string;
          name?: string;
          workflow_status?: "todo" | "doing" | "done";
          position?: number;
          is_default?: boolean;
          created_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_task_members: {
        Row: {
          organization_id: string;
          id: string;
          project_id: string;
          task_id: string;
          user_id: string | null;
          department_id: string | null;
          added_by: string | null;
          created_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          project_id: string;
          task_id: string;
          user_id?: string | null;
          department_id?: string | null;
          added_by?: string | null;
          created_at?: string;
        };
        Update: {
          organization_id?: string;
          project_id?: string;
          task_id?: string;
          user_id?: string | null;
          department_id?: string | null;
          added_by?: string | null;
        };
        Relationships: [];
      };
      project_tasks: {
        Row: {
          organization_id: string;
          id: string;
          project_id: string;
          column_id: string;
          title: string;
          description: string | null;
          status: "todo" | "doing" | "done";
          // Legacy values are kept for the pre-workflow migration fallback.
          priority:
            | "low"
            | "high"
            | "urgent"
            | "force"
            | "very_important"
            | "important"
            | "normal"
            | "not_so_important"
            | "not_important"
            | "lowest";
          assignee_id: string | null;
          due_date: string | null;
          due_time: string | null;
          position: number;
          created_by: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          project_id: string;
          column_id?: string;
          title: string;
          description?: string | null;
          status?: "todo" | "doing" | "done";
          priority?:
            | "low"
            | "high"
            | "urgent"
            | "force"
            | "very_important"
            | "important"
            | "normal"
            | "not_so_important"
            | "not_important"
            | "lowest";
          assignee_id?: string | null;
          due_date?: string | null;
          due_time?: string | null;
          position?: number;
          created_by?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          project_id?: string;
          column_id?: string;
          title?: string;
          description?: string | null;
          status?: "todo" | "doing" | "done";
          priority?:
            | "low"
            | "high"
            | "urgent"
            | "force"
            | "very_important"
            | "important"
            | "normal"
            | "not_so_important"
            | "not_important"
            | "lowest";
          assignee_id?: string | null;
          due_date?: string | null;
          due_time?: string | null;
          position?: number;
          created_by?: string | null;
          completed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_task_events: {
        Row: {
          id: number;
          organization_id: string;
          project_id: string | null;
          task_id: string | null;
          actor_id: string | null;
          event_type: string;
          from_status: string | null;
          to_status: string | null;
          from_column_id: string | null;
          to_column_id: string | null;
          payload: Json;
          occurred_at: string;
        };
        Insert: {
          id?: number;
          organization_id?: string;
          project_id?: string | null;
          task_id?: string | null;
          actor_id?: string | null;
          event_type: string;
          from_status?: string | null;
          to_status?: string | null;
          from_column_id?: string | null;
          to_column_id?: string | null;
          payload?: Json;
          occurred_at?: string;
        };
        Update: {
          project_id?: string | null;
          task_id?: string | null;
          actor_id?: string | null;
          event_type?: string;
          from_status?: string | null;
          to_status?: string | null;
          from_column_id?: string | null;
          to_column_id?: string | null;
          payload?: Json;
        };
        Relationships: [];
      };
      project_activity_read_defaults: {
        Row: {
          organization_id: string;
          baseline_at: string;
        };
        Insert: {
          organization_id: string;
          baseline_at?: string;
        };
        Update: {
          baseline_at?: string;
        };
        Relationships: [];
      };
      project_task_activity_reads: {
        Row: {
          organization_id: string;
          task_id: string;
          user_id: string;
          last_read_at: string;
        };
        Insert: {
          organization_id: string;
          task_id: string;
          user_id: string;
          last_read_at?: string;
        };
        Update: {
          last_read_at?: string;
        };
        Relationships: [];
      };
      project_task_comments: {
        Row: {
          id: string;
          organization_id: string;
          project_id: string;
          task_id: string;
          author_id: string | null;
          body: string;
          mentioned_user_ids: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id?: string;
          project_id: string;
          task_id: string;
          author_id?: string | null;
          body: string;
          mentioned_user_ids?: string[];
          created_at?: string;
        };
        Update: {
          project_id?: string;
          task_id?: string;
          author_id?: string | null;
          body?: string;
          mentioned_user_ids?: string[];
        };
        Relationships: [];
      };
      project_task_comment_mentions: {
        Row: {
          id: string;
          organization_id: string;
          project_id: string;
          task_id: string;
          comment_id: string;
          mentioned_user_id: string;
          author_id: string | null;
          created_at: string;
          read_at: string | null;
        };
        Insert: {
          id?: string;
          organization_id?: string;
          project_id: string;
          task_id: string;
          comment_id: string;
          mentioned_user_id: string;
          author_id?: string | null;
          created_at?: string;
          read_at?: string | null;
        };
        Update: {
          read_at?: string | null;
        };
        Relationships: [];
      };
      project_task_attachments: {
        Row: {
          id: string;
          organization_id: string;
          project_id: string;
          task_id: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id?: string;
          project_id: string;
          task_id: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Update: {
          file_name?: string;
          mime_type?: string;
          size_bytes?: number;
          uploaded_by?: string | null;
        };
        Relationships: [];
      };
      project_task_time_entries: {
        Row: {
          id: string;
          organization_id: string;
          project_id: string | null;
          task_id: string;
          user_id: string | null;
          started_at: string;
          stopped_at: string | null;
          elapsed_seconds: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id?: string;
          project_id?: string | null;
          task_id: string;
          user_id?: string | null;
          started_at?: string;
          stopped_at?: string | null;
          elapsed_seconds?: number;
          created_at?: string;
        };
        Update: {
          stopped_at?: string | null;
          elapsed_seconds?: number;
        };
        Relationships: [];
      };
      form_types: {
        Row: {
          organization_id: string;
          id: string;
          slug: string;
          title: string;
          description: string | null;
          fields: Json;
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          slug: string;
          title: string;
          description?: string | null;
          fields?: Json;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          slug?: string;
          title?: string;
          description?: string | null;
          fields?: Json;
          is_active?: boolean;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      form_submissions: {
        Row: {
          organization_id: string;
          id: string;
          form_slug: string;
          form_title: string;
          form_fields: Json;
          requester_id: string;
          requester_name: string;
          requester_department_id: string | null;
          requester_department_name: string | null;
          manager_id: string | null;
          manager_name: string | null;
          target_role: "manager" | "ceo" | "admin" | "owner";
          status:
            | "pending_manager"
            | "pending_review"
            | "approved"
            | "rejected"
            | "cancelled";
          subject: string;
          data: Json;
          requester_signature_name: string | null;
          requester_signature_data: string | null;
          manager_note: string | null;
          manager_signature_name: string | null;
          manager_signature_data: string | null;
          manager_decided_at: string | null;
          reviewer_id: string | null;
          reviewer_name: string | null;
          reviewer_note: string | null;
          reviewer_signature_name: string | null;
          reviewer_signature_data: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          form_slug: string;
          form_title: string;
          form_fields?: Json;
          requester_id: string;
          requester_name: string;
          requester_department_id?: string | null;
          requester_department_name?: string | null;
          manager_id?: string | null;
          manager_name?: string | null;
          target_role?: "manager" | "ceo" | "admin" | "owner";
          status?:
            | "pending_manager"
            | "pending_review"
            | "approved"
            | "rejected"
            | "cancelled";
          subject: string;
          data?: Json;
          requester_signature_name?: string | null;
          requester_signature_data?: string | null;
          manager_note?: string | null;
          manager_signature_name?: string | null;
          manager_signature_data?: string | null;
          manager_decided_at?: string | null;
          reviewer_id?: string | null;
          reviewer_name?: string | null;
          reviewer_note?: string | null;
          reviewer_signature_name?: string | null;
          reviewer_signature_data?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          form_slug?: string;
          form_title?: string;
          form_fields?: Json;
          requester_id?: string;
          requester_name?: string;
          requester_department_id?: string | null;
          requester_department_name?: string | null;
          manager_id?: string | null;
          manager_name?: string | null;
          target_role?: "manager" | "ceo" | "admin" | "owner";
          status?:
            | "pending_manager"
            | "pending_review"
            | "approved"
            | "rejected"
            | "cancelled";
          subject?: string;
          data?: Json;
          requester_signature_name?: string | null;
          requester_signature_data?: string | null;
          manager_note?: string | null;
          manager_signature_name?: string | null;
          manager_signature_data?: string | null;
          manager_decided_at?: string | null;
          reviewer_id?: string | null;
          reviewer_name?: string | null;
          reviewer_note?: string | null;
          reviewer_signature_name?: string | null;
          reviewer_signature_data?: string | null;
          reviewed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      form_files: {
        Row: {
          organization_id: string;
          id: string;
          submission_id: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          submission_id: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Update: {
          organization_id?: string;
          submission_id?: string;
          storage_path?: string;
          file_name?: string;
          mime_type?: string;
          size_bytes?: number;
          uploaded_by?: string | null;
        };
        Relationships: [];
      };
      form_events: {
        Row: {
          organization_id: string;
          id: string;
          submission_id: string;
          actor_id: string | null;
          actor_name: string | null;
          action:
            | "submitted"
            | "manager_approved"
            | "manager_rejected"
            | "approved"
            | "rejected"
            | "cancelled";
          note: string | null;
          created_at: string;
        };
        Insert: {
          organization_id?: string;
          id?: string;
          submission_id: string;
          actor_id?: string | null;
          actor_name?: string | null;
          action:
            | "submitted"
            | "manager_approved"
            | "manager_rejected"
            | "approved"
            | "rejected"
            | "cancelled";
          note?: string | null;
          created_at?: string;
        };
        Update: {
          organization_id?: string;
          submission_id?: string;
          actor_id?: string | null;
          actor_name?: string | null;
          action?:
            | "submitted"
            | "manager_approved"
            | "manager_rejected"
            | "approved"
            | "rejected"
            | "cancelled";
          note?: string | null;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      resolve_login_email: {
        Args: { p_username: string };
        Returns: string | null;
      };
      can_reserve: {
        Args: { p_service_date: string };
        Returns: boolean;
      };
      normalize_username: {
        Args: { p_username: string };
        Returns: string | null;
      };
      archive_organization: {
        Args: { p_organization_id: string };
        Returns: undefined;
      };
      preview_organization_invite_public: {
        Args: { p_token: string };
        Returns: Json;
      };
      my_effective_access: {
        Args: Record<PropertyKey, never>;
        Returns: {
          capability: string;
          category_id: string | null;
          scope: string;
        }[];
      };
      my_organizations: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          slug: string;
          name: string;
          role: string;
          status: string;
          is_current: boolean;
          is_default: boolean;
          logo_url: string | null;
          logo_background: string | null;
        }[];
      };
      current_organization_id: {
        Args: Record<PropertyKey, never>;
        Returns: string | null;
      };
      my_organization_by_slug: {
        Args: { p_slug: string };
        Returns: {
          id: string;
          slug: string;
          name: string;
          role: string;
          status: string;
          settings: Json;
        }[];
      };
      can_create_organization: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      create_organization: {
        Args: { p_name: string; p_slug: string };
        Returns: Json;
      };
      create_organization_invite: {
        Args: {
          p_token: string;
          p_role?: string;
          p_email?: string | null;
          p_employee_code?: string | null;
          p_max_uses?: number;
          p_expires_in_days?: number;
        };
        Returns: string;
      };
      preview_organization_invite: {
        Args: { p_token: string };
        Returns: Json;
      };
      accept_organization_invite: {
        Args: { p_token: string };
        Returns: Json;
      };
      revoke_organization_invite: {
        Args: { p_id: string };
        Returns: undefined;
      };
      effective_access_for: {
        Args: { p_user_id: string };
        Returns: {
          capability: string;
          category_id: string | null;
          scope: string;
        }[];
      };
      category_scope: {
        Args: { p_capability: string; p_category_id: string | null };
        Returns: string;
      };
      can_view_category: {
        Args: { p_capability: string; p_category_id: string | null };
        Returns: boolean;
      };
      set_role_grants: {
        Args: { p_role: string; p_grants: Json };
        Returns: undefined;
      };
      set_subject_grants: {
        Args: {
          p_subject_type: string;
          p_department_id: string | null;
          p_user_id: string | null;
          p_grants: Json;
        };
        Returns: undefined;
      };
      set_main_org_event: {
        Args: { p_id: string };
        Returns: undefined;
      };
      app_role_rank: {
        Args: { p_role: string };
        Returns: number;
      };
      can_view_form: {
        Args: { p_id: string };
        Returns: boolean;
      };
      submit_form: {
        Args: {
          p_form_slug: string;
          p_form_title: string;
          p_form_fields: Json;
          p_subject: string;
          p_data: Json;
          p_target_role: string;
          p_requester_signature_name: string;
          p_requester_signature_data: string;
          p_attachments?: Json;
        };
        Returns: string;
      };
      decide_form_manager: {
        Args: {
          p_id: string;
          p_decision: string;
          p_target_role: string;
          p_note: string;
          p_signature_name: string;
          p_signature_data: string;
        };
        Returns: undefined;
      };
      decide_form: {
        Args: {
          p_id: string;
          p_decision: string;
          p_note: string;
          p_signature_name: string;
          p_signature_data: string;
        };
        Returns: undefined;
      };
      cancel_form: {
        Args: { p_id: string };
        Returns: undefined;
      };
      can_view_project: {
        Args: { p_project_id: string };
        Returns: boolean;
      };
      can_manage_project: {
        Args: { p_project_id: string };
        Returns: boolean;
      };
      project_includes_user: {
        Args: { p_project_id: string; p_user_id: string };
        Returns: boolean;
      };
      create_project: {
        Args: {
          p_name: string;
          p_description: string;
          p_color: string;
          p_icon: string;
          p_department_ids?: string[];
          p_user_ids?: string[];
        };
        Returns: string;
      };
      update_project: {
        Args: {
          p_id: string;
          p_name: string;
          p_description: string;
          p_color: string;
          p_icon: string;
        };
        Returns: undefined;
      };
      set_project_archived: {
        Args: { p_id: string; p_archived: boolean };
        Returns: undefined;
      };
      add_project_members: {
        Args: {
          p_id: string;
          p_department_ids?: string[];
          p_user_ids?: string[];
        };
        Returns: undefined;
      };
      remove_project_member: {
        Args: { p_member_id: string };
        Returns: undefined;
      };
      create_project_task: {
        Args: {
          p_project_id: string;
          p_title: string;
          p_description: string | null;
          p_priority:
            | "force"
            | "very_important"
            | "important"
            | "normal"
            | "not_so_important"
            | "not_important"
            | "lowest";
          p_column_id: string | null;
          p_status: "todo" | "doing" | "done";
          p_due_date: string | null;
          p_due_time: string | null;
          p_user_ids?: string[];
          p_department_ids?: string[];
        };
        Returns: string;
      };
      update_project_task: {
        Args: {
          p_task_id: string;
          p_title: string;
          p_description: string | null;
          p_priority:
            | "force"
            | "very_important"
            | "important"
            | "normal"
            | "not_so_important"
            | "not_important"
            | "lowest";
          p_column_id: string;
          p_due_date: string | null;
          p_due_time: string | null;
          p_user_ids?: string[];
          p_department_ids?: string[];
        };
        Returns: undefined;
      };
      move_project_task: {
        Args: { p_task_id: string; p_column_id: string };
        Returns: undefined;
      };
      create_project_column: {
        Args: {
          p_project_id: string;
          p_name: string;
          p_workflow_status: "todo" | "doing" | "done";
        };
        Returns: string;
      };
      rename_project_column: {
        Args: { p_column_id: string; p_name: string };
        Returns: undefined;
      };
      move_project_column: {
        Args: { p_column_id: string; p_direction: number };
        Returns: undefined;
      };
      delete_project_column: {
        Args: { p_column_id: string };
        Returns: undefined;
      };
      get_project_task_time_summary: {
        Args: { p_project_id: string };
        Returns: {
          total_seconds: number;
          active_timer_count: number;
          calculated_at: string;
        }[];
      };
      get_project_task_card_activity: {
        Args: { p_task_ids: string[] };
        Returns: {
          task_id: string;
          comment_count: number;
          comment_id: string | null;
          author_id: string | null;
          body: string | null;
          created_at: string | null;
          has_unread_activity: boolean;
        }[];
      };
      mark_project_task_activity_read: {
        Args: { p_task_id: string };
        Returns: undefined;
      };
      start_project_task_timer: {
        Args: { p_task_id: string };
        Returns: string;
      };
      stop_project_task_timer: {
        Args: { p_task_id: string };
        Returns: number;
      };
      create_project_task_comment: {
        Args: {
          p_task_id: string;
          p_body: string;
          p_mentioned_user_ids?: string[];
        };
        Returns: string;
      };
      add_project_task_attachment: {
        Args: {
          p_task_id: string;
          p_storage_path: string;
          p_file_name: string;
          p_mime_type: string;
          p_size_bytes: number;
        };
        Returns: string;
      };
      delete_project_task_attachment: {
        Args: { p_attachment_id: string };
        Returns: string;
      };
      mark_project_task_comment_mentions_read: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};


