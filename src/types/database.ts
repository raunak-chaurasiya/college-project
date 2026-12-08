export type ProfileRole = "student" | "admin";
export type ContestStatus = "draft" | "scheduled" | "live" | "ended";
export type QuestionDifficulty = "easy" | "medium" | "hard";
export type TrackName = "beginner" | "advanced";
export type ParticipantSubmissionStatus =
  | "not_started"
  | "in_progress"
  | "submitted"
  | "expired";
export type SubmissionStatus =
  | "queued"
  | "processing"
  | "accepted"
  | "partial"
  | "wrong_answer"
  | "compile_error"
  | "runtime_error"
  | "time_limit_exceeded"
  | "memory_limit_exceeded"
  | "evaluation_error";
export type SupportedLanguageDb = "C" | "C++" | "Python" | "Java";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          student_number: string | null;
          email: string;
          program: string;
          academic_year: string;
          division: string | null;
          role: ProfileRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          student_number?: string | null;
          email: string;
          program: string;
          academic_year: string;
          division?: string | null;
          role?: ProfileRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          student_number?: string | null;
          email?: string;
          program?: string;
          academic_year?: string;
          division?: string | null;
          role?: ProfileRole;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      contests: {
        Row: {
          id: string;
          title: string;
          slug: string;
          description: string;
          start_at: string | null;
          end_at: string | null;
          duration_minutes: number;
          status: ContestStatus;
          registration_open: boolean;
          results_frozen: boolean;
          results_frozen_at: string | null;
          results_frozen_by: string | null;
          is_common_final_round: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          slug: string;
          description?: string;
          start_at?: string | null;
          end_at?: string | null;
          duration_minutes?: number;
          status?: ContestStatus;
          registration_open?: boolean;
          results_frozen?: boolean;
          results_frozen_at?: string | null;
          results_frozen_by?: string | null;
          is_common_final_round?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          slug?: string;
          description?: string;
          start_at?: string | null;
          end_at?: string | null;
          duration_minutes?: number;
          status?: ContestStatus;
          registration_open?: boolean;
          results_frozen?: boolean;
          results_frozen_at?: string | null;
          results_frozen_by?: string | null;
          is_common_final_round?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contests_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      tracks: {
        Row: {
          id: string;
          contest_id: string;
          name: TrackName;
          title: string;
          description: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          contest_id: string;
          name: TrackName;
          title: string;
          description?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          contest_id?: string;
          name?: TrackName;
          title?: string;
          description?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tracks_contest_id_fkey";
            columns: ["contest_id"];
            isOneToOne: false;
            referencedRelation: "contests";
            referencedColumns: ["id"];
          },
        ];
      };
      contest_participants: {
        Row: {
          id: string;
          contest_id: string;
          track_id: string;
          student_id: string;
          registered_at: string;
          started_at: string | null;
          expires_at: string | null;
          submission_status: ParticipantSubmissionStatus;
        };
        Insert: {
          id?: string;
          contest_id: string;
          track_id: string;
          student_id: string;
          registered_at?: string;
          started_at?: string | null;
          expires_at?: string | null;
          submission_status?: ParticipantSubmissionStatus;
        };
        Update: {
          id?: string;
          contest_id?: string;
          track_id?: string;
          student_id?: string;
          registered_at?: string;
          started_at?: string | null;
          expires_at?: string | null;
          submission_status?: ParticipantSubmissionStatus;
        };
        Relationships: [
          {
            foreignKeyName: "contest_participants_contest_id_fkey";
            columns: ["contest_id"];
            isOneToOne: false;
            referencedRelation: "contests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contest_participants_contest_id_track_id_fkey";
            columns: ["contest_id", "track_id"];
            isOneToOne: false;
            referencedRelation: "tracks";
            referencedColumns: ["contest_id", "id"];
          },
          {
            foreignKeyName: "contest_participants_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      questions: {
        Row: {
          id: string;
          track_id: string;
          title: string;
          statement: string;
          constraints: string;
          input_format: string;
          output_format: string;
          difficulty: QuestionDifficulty;
          marks: number;
          execution_time_limit: number;
          memory_limit: number;
          display_order: number;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          track_id: string;
          title: string;
          statement: string;
          constraints?: string;
          input_format?: string;
          output_format?: string;
          difficulty?: QuestionDifficulty;
          marks: number;
          execution_time_limit?: number;
          memory_limit?: number;
          display_order?: number;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          track_id?: string;
          title?: string;
          statement?: string;
          constraints?: string;
          input_format?: string;
          output_format?: string;
          difficulty?: QuestionDifficulty;
          marks?: number;
          execution_time_limit?: number;
          memory_limit?: number;
          display_order?: number;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "questions_track_id_fkey";
            columns: ["track_id"];
            isOneToOne: false;
            referencedRelation: "tracks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "questions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      test_cases: {
        Row: {
          id: string;
          question_id: string;
          input_data: string;
          expected_output: string;
          is_sample: boolean;
          points: number;
          display_order: number;
        };
        Insert: {
          id?: string;
          question_id: string;
          input_data?: string;
          expected_output: string;
          is_sample?: boolean;
          points?: number;
          display_order?: number;
        };
        Update: {
          id?: string;
          question_id?: string;
          input_data?: string;
          expected_output?: string;
          is_sample?: boolean;
          points?: number;
          display_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "test_cases_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ];
      };
      submissions: {
        Row: {
          id: string;
          participant_id: string;
          question_id: string;
          language: SupportedLanguageDb;
          source_code: string;
          status: SubmissionStatus;
          score: number;
          max_score: number;
          passed_test_cases: number;
          total_test_cases: number;
          execution_time: number | null;
          memory_used: number | null;
          error_summary: string | null;
          created_at: string;
          evaluated_at: string | null;
        };
        Insert: {
          id?: string;
          participant_id: string;
          question_id: string;
          language: SupportedLanguageDb;
          source_code: string;
          status?: SubmissionStatus;
          score?: number;
          max_score?: number;
          passed_test_cases?: number;
          total_test_cases?: number;
          execution_time?: number | null;
          memory_used?: number | null;
          error_summary?: string | null;
          created_at?: string;
          evaluated_at?: string | null;
        };
        Update: {
          id?: string;
          participant_id?: string;
          question_id?: string;
          language?: SupportedLanguageDb;
          source_code?: string;
          status?: SubmissionStatus;
          score?: number;
          max_score?: number;
          passed_test_cases?: number;
          total_test_cases?: number;
          execution_time?: number | null;
          memory_used?: number | null;
          error_summary?: string | null;
          created_at?: string;
          evaluated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "submissions_participant_id_fkey";
            columns: ["participant_id"];
            isOneToOne: false;
            referencedRelation: "contest_participants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "submissions_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ];
      };
      contest_results: {
        Row: {
          id: string;
          contest_id: string;
          track_id: string;
          student_id: string;
          rank: number;
          total_score: number;
          solved_count: number;
          wrong_attempts: number;
          final_score_at: string | null;
          question_breakdown: unknown;
          frozen_at: string;
        };
        Insert: {
          id?: string;
          contest_id: string;
          track_id: string;
          student_id: string;
          rank: number;
          total_score?: number;
          solved_count?: number;
          wrong_attempts?: number;
          final_score_at?: string | null;
          question_breakdown?: unknown;
          frozen_at?: string;
        };
        Update: {
          id?: string;
          contest_id?: string;
          track_id?: string;
          student_id?: string;
          rank?: number;
          total_score?: number;
          solved_count?: number;
          wrong_attempts?: number;
          final_score_at?: string | null;
          question_breakdown?: unknown;
          frozen_at?: string;
        };
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          id: string;
          admin_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          details: Record<string, unknown>;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          details?: Record<string, unknown>;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string | null;
          details?: Record<string, unknown>;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_audit_logs_admin_id_fkey";
            columns: ["admin_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      leaderboard_scores: {
        Row: {
          contest_id: string;
          student_id: string;
          track_id: string;
          total_score: number;
          solved_count: number;
          wrong_attempts: number;
          final_score_at: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      start_contest_attempt: {
        Args: {
          p_contest_id: string;
          p_student_id: string;
        };
        Returns: {
          participant_id: string;
          started_at: string;
          expires_at: string;
          submission_status: ParticipantSubmissionStatus;
          already_started: boolean;
        }[];
      };
    };
  };
};
