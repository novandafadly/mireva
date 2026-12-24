
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "addon_catalog": {
                  Row: {
                    "increment": number,"is_active": boolean,"key": string,"limit_key": string,"name": string,"price_idr": number
                  }
                  ComputedFields: never
                  Insert: {
                    "increment": number,"is_active"?: boolean,"key": string,"limit_key": string,"name": string,"price_idr": number
                  }
                  Update: {
                    "increment"?: number,"is_active"?: boolean,"key"?: string,"limit_key"?: string,"name"?: string,"price_idr"?: number
                  }
                  Relationships: [
                    
                  ]
                },"addons": {
                  Row: {
                    "addon_key": string,"created_at": string,"id": string,"order_id": string,"quantity": number,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "addon_key": string,"created_at"?: string,"id"?: string,"order_id": string,"quantity": number,"wedding_id": string
                  }
                  Update: {
                    "addon_key"?: string,"created_at"?: string,"id"?: string,"order_id"?: string,"quantity"?: number,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "addons_addon_key_fkey"
      columns: ["addon_key"]
isOneToOne: false
      referencedRelation: "addon_catalog"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "addons_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "addons_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_actions": {
                  Row: {
                    "after_state": NonNullable<Json>,"before_state": Json | null,"created_at": string,"decided_at": string | null,"expires_at": string,"id": string,"kind": string,"payload": NonNullable<Json>,"status": string,"thread_id": string,"user_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "after_state": NonNullable<Json>,"before_state"?: Json | null,"created_at"?: string,"decided_at"?: string | null,"expires_at"?: string,"id"?: string,"kind": string,"payload": NonNullable<Json>,"status"?: string,"thread_id": string,"user_id"?: string,"wedding_id": string
                  }
                  Update: {
                    "after_state"?: NonNullable<Json>,"before_state"?: Json | null,"created_at"?: string,"decided_at"?: string | null,"expires_at"?: string,"id"?: string,"kind"?: string,"payload"?: NonNullable<Json>,"status"?: string,"thread_id"?: string,"user_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_actions_thread_fkey"
      columns: ["thread_id","wedding_id"]
isOneToOne: false
      referencedRelation: "ai_threads"
      referencedColumns: ["id","wedding_id"]
    }
                  ]
                },"ai_messages": {
                  Row: {
                    "content": string,"created_at": string,"id": string,"role": string,"thread_id": string,"user_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string,"id"?: string,"role": string,"thread_id": string,"user_id"?: string,"wedding_id": string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"id"?: string,"role"?: string,"thread_id"?: string,"user_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_messages_thread_fkey"
      columns: ["thread_id","wedding_id"]
isOneToOne: false
      referencedRelation: "ai_threads"
      referencedColumns: ["id","wedding_id"]
    }
                  ]
                },"ai_threads": {
                  Row: {
                    "created_at": string,"id": string,"title": string,"updated_at": string,"user_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_threads_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_usage": {
                  Row: {
                    "created_at": string,"feature": string,"id": string,"month_wib": string,"tokens_used": number,"user_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"feature": string,"id"?: string,"month_wib": string,"tokens_used": number,"user_id"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"feature"?: string,"id"?: string,"month_wib"?: string,"tokens_used"?: number,"user_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_usage_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"album_photos": {
                  Row: {
                    "consent_at": string,"consent_given": boolean,"created_at": string,"id": string,"mime_type": string,"path": string,"size_bytes": number,"status": string,"uploader_name": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_at": string,"consent_given": boolean,"created_at"?: string,"id"?: string,"mime_type": string,"path": string,"size_bytes": number,"status"?: string,"uploader_name"?: string,"wedding_id": string
                  }
                  Update: {
                    "consent_at"?: string,"consent_given"?: boolean,"created_at"?: string,"id"?: string,"mime_type"?: string,"path"?: string,"size_bytes"?: number,"status"?: string,"uploader_name"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "album_photos_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "bucket": string,"created_at": string,"entity_id": string,"entity_type": string,"file_name": string,"id": string,"mime_type": string,"path": string,"size_bytes": number,"uploaded_by": string | null,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket"?: string,"created_at"?: string,"entity_id": string,"entity_type": string,"file_name": string,"id"?: string,"mime_type"?: string,"path": string,"size_bytes"?: number,"uploaded_by"?: string | null,"wedding_id": string
                  }
                  Update: {
                    "bucket"?: string,"created_at"?: string,"entity_id"?: string,"entity_type"?: string,"file_name"?: string,"id"?: string,"mime_type"?: string,"path"?: string,"size_bytes"?: number,"uploaded_by"?: string | null,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_type": string,"created_at": string,"entity_id": string | null,"entity_type": string,"id": string,"meta": NonNullable<Json>,"wedding_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_type": string,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"meta"?: NonNullable<Json>,"wedding_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_type"?: string,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"meta"?: NonNullable<Json>,"wedding_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"budget_categories": {
                  Row: {
                    "created_at": string,"icon": string | null,"id": string,"name": string,"sort_order": number,"template_key": string | null,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"icon"?: string | null,"id"?: string,"name": string,"sort_order"?: number,"template_key"?: string | null,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"icon"?: string | null,"id"?: string,"name"?: string,"sort_order"?: number,"template_key"?: string | null,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "budget_categories_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"budget_item_shares": {
                  Row: {
                    "budget_item_id": string,"created_at": string,"id": string,"party_id": string,"share_bps": number,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget_item_id": string,"created_at"?: string,"id"?: string,"party_id": string,"share_bps": number,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "budget_item_id"?: string,"created_at"?: string,"id"?: string,"party_id"?: string,"share_bps"?: number,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "budget_item_shares_item_fkey"
      columns: ["budget_item_id","wedding_id"]
isOneToOne: false
      referencedRelation: "budget_items"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "budget_item_shares_party_fkey"
      columns: ["party_id","wedding_id"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "budget_item_shares_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"budget_items": {
                  Row: {
                    "category_id": string,"created_at": string,"estimated_amount": number,"id": string,"name": string,"notes": string,"pax_basis": string | null,"pax_manual": number | null,"pricing_mode": string,"sort_order": number,"template_key": string | null,"unit_price": number | null,"updated_at": string,"vendor_id": string | null,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"estimated_amount"?: number,"id"?: string,"name": string,"notes"?: string,"pax_basis"?: string | null,"pax_manual"?: number | null,"pricing_mode"?: string,"sort_order"?: number,"template_key"?: string | null,"unit_price"?: number | null,"updated_at"?: string,"vendor_id"?: string | null,"wedding_id": string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"estimated_amount"?: number,"id"?: string,"name"?: string,"notes"?: string,"pax_basis"?: string | null,"pax_manual"?: number | null,"pricing_mode"?: string,"sort_order"?: number,"template_key"?: string | null,"unit_price"?: number | null,"updated_at"?: string,"vendor_id"?: string | null,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "budget_items_category_fkey"
      columns: ["category_id","wedding_id"]
isOneToOne: false
      referencedRelation: "budget_categories"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "budget_items_vendor_fkey"
      columns: ["vendor_id","wedding_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "budget_items_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"checkins": {
                  Row: {
                    "checked_in_at": string,"client_op_id": string,"created_at": string,"crew_device_id": string | null,"event_session_id": string,"guest_id": string,"id": string,"member_id": string | null,"method": string,"pax_actual": number,"received_at": string,"updated_at": string,"voided_at": string | null,"voided_by": string | null,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_in_at"?: string,"client_op_id": string,"created_at"?: string,"crew_device_id"?: string | null,"event_session_id": string,"guest_id": string,"id"?: string,"member_id"?: string | null,"method": string,"pax_actual"?: number,"received_at"?: string,"updated_at"?: string,"voided_at"?: string | null,"voided_by"?: string | null,"wedding_id": string
                  }
                  Update: {
                    "checked_in_at"?: string,"client_op_id"?: string,"created_at"?: string,"crew_device_id"?: string | null,"event_session_id"?: string,"guest_id"?: string,"id"?: string,"member_id"?: string | null,"method"?: string,"pax_actual"?: number,"received_at"?: string,"updated_at"?: string,"voided_at"?: string | null,"voided_by"?: string | null,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkins_device_fkey"
      columns: ["crew_device_id","wedding_id"]
isOneToOne: false
      referencedRelation: "crew_devices"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "checkins_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guest_status"
      referencedColumns: ["guest_id","wedding_id"]
    },{
      foreignKeyName: "checkins_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "checkins_member_fkey"
      columns: ["member_id","wedding_id"]
isOneToOne: false
      referencedRelation: "wedding_members"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "checkins_session_fkey"
      columns: ["event_session_id","wedding_id"]
isOneToOne: false
      referencedRelation: "event_sessions"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "checkins_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"checklist_items": {
                  Row: {
                    "assignee_member_id": string | null,"created_at": string,"description": string,"due_date": string | null,"id": string,"kind": string,"needs_review": boolean,"notes": string,"sort_order": number,"source": string,"stage": string,"status": string,"template_key": string | null,"title": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_member_id"?: string | null,"created_at"?: string,"description"?: string,"due_date"?: string | null,"id"?: string,"kind"?: string,"needs_review"?: boolean,"notes"?: string,"sort_order"?: number,"source"?: string,"stage": string,"status"?: string,"template_key"?: string | null,"title": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "assignee_member_id"?: string | null,"created_at"?: string,"description"?: string,"due_date"?: string | null,"id"?: string,"kind"?: string,"needs_review"?: boolean,"notes"?: string,"sort_order"?: number,"source"?: string,"stage"?: string,"status"?: string,"template_key"?: string | null,"title"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "checklist_items_assignee_fkey"
      columns: ["assignee_member_id","wedding_id"]
isOneToOne: false
      referencedRelation: "wedding_members"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "checklist_items_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"content_templates": {
                  Row: {
                    "created_at": string,"custom_key": string,"disclaimer": string,"id": string,"items": NonNullable<Json>,"needs_review": boolean,"review_status": string,"reviewed_at": string | null,"reviewed_by": string | null,"summary": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"custom_key": string,"disclaimer"?: string,"id"?: string,"items"?: NonNullable<Json>,"needs_review"?: boolean,"review_status"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"summary"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"custom_key"?: string,"disclaimer"?: string,"id"?: string,"items"?: NonNullable<Json>,"needs_review"?: boolean,"review_status"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"summary"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"contributions": {
                  Row: {
                    "amount": number,"contributed_at": string,"created_at": string,"id": string,"notes": string,"party_id": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"contributed_at"?: string,"created_at"?: string,"id"?: string,"notes"?: string,"party_id": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "amount"?: number,"contributed_at"?: string,"created_at"?: string,"id"?: string,"notes"?: string,"party_id"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contributions_party_fkey"
      columns: ["party_id","wedding_id"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "contributions_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"crew_access": {
                  Row: {
                    "created_at": string,"expires_at": string,"failed_attempts": number,"id": string,"label": string,"locked_until": string | null,"pin_hash": string,"revoked_at": string | null,"token_hash": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at": string,"failed_attempts"?: number,"id"?: string,"label": string,"locked_until"?: string | null,"pin_hash": string,"revoked_at"?: string | null,"token_hash": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string,"failed_attempts"?: number,"id"?: string,"label"?: string,"locked_until"?: string | null,"pin_hash"?: string,"revoked_at"?: string | null,"token_hash"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crew_access_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"crew_devices": {
                  Row: {
                    "created_at": string,"crew_access_id": string,"device_name": string,"id": string,"last_seen_at": string,"revoked_at": string | null,"session_token_hash": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"crew_access_id": string,"device_name": string,"id"?: string,"last_seen_at"?: string,"revoked_at"?: string | null,"session_token_hash": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"crew_access_id"?: string,"device_name"?: string,"id"?: string,"last_seen_at"?: string,"revoked_at"?: string | null,"session_token_hash"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crew_devices_access_fkey"
      columns: ["crew_access_id","wedding_id"]
isOneToOne: false
      referencedRelation: "crew_access"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "crew_devices_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"event_sessions": {
                  Row: {
                    "created_at": string,"ends_at": string | null,"id": string,"kind": string,"maps_url": string,"name": string,"sort_order": number,"starts_at": string | null,"updated_at": string,"venue_address": string,"venue_name": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ends_at"?: string | null,"id"?: string,"kind": string,"maps_url"?: string,"name": string,"sort_order"?: number,"starts_at"?: string | null,"updated_at"?: string,"venue_address"?: string,"venue_name"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"ends_at"?: string | null,"id"?: string,"kind"?: string,"maps_url"?: string,"name"?: string,"sort_order"?: number,"starts_at"?: string | null,"updated_at"?: string,"venue_address"?: string,"venue_name"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_sessions_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"gifts": {
                  Row: {
                    "amount": number | null,"checkin_id": string | null,"client_op_id": string | null,"created_at": string,"description": string,"guest_id": string | null,"id": string,"kind": string,"label": string,"source": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"checkin_id"?: string | null,"client_op_id"?: string | null,"created_at"?: string,"description"?: string,"guest_id"?: string | null,"id"?: string,"kind": string,"label"?: string,"source"?: string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "amount"?: number | null,"checkin_id"?: string | null,"client_op_id"?: string | null,"created_at"?: string,"description"?: string,"guest_id"?: string | null,"id"?: string,"kind"?: string,"label"?: string,"source"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gifts_checkin_fkey"
      columns: ["checkin_id","wedding_id"]
isOneToOne: false
      referencedRelation: "checkins"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "gifts_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guest_status"
      referencedColumns: ["guest_id","wedding_id"]
    },{
      foreignKeyName: "gifts_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "gifts_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"guest_groups": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guest_groups_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"guest_messages": {
                  Row: {
                    "created_at": string,"display_name": string,"guest_id": string,"id": string,"is_hidden": boolean,"message": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"guest_id": string,"id"?: string,"is_hidden"?: boolean,"message": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"guest_id"?: string,"id"?: string,"is_hidden"?: boolean,"message"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guest_messages_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guest_status"
      referencedColumns: ["guest_id","wedding_id"]
    },{
      foreignKeyName: "guest_messages_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "guest_messages_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"guest_sessions": {
                  Row: {
                    "created_at": string,"event_session_id": string,"guest_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_session_id": string,"guest_id": string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"event_session_id"?: string,"guest_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guest_sessions_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guest_status"
      referencedColumns: ["guest_id","wedding_id"]
    },{
      foreignKeyName: "guest_sessions_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "guest_sessions_session_fkey"
      columns: ["event_session_id","wedding_id"]
isOneToOne: false
      referencedRelation: "event_sessions"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "guest_sessions_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"guest_simulations": {
                  Row: {
                    "created_at": string,"id": string,"label": string,"notes": string,"simulated_pax": number,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"label": string,"notes"?: string,"simulated_pax": number,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"label"?: string,"notes"?: string,"simulated_pax"?: number,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guest_simulations_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"guests": {
                  Row: {
                    "category": string,"created_at": string,"group_id": string | null,"id": string,"invite_token": string,"name": string,"name_normalized": string,"notes": string,"opened_at": string | null,"pax_quota": number,"phone": string | null,"phone_normalized": string | null,"qr_token": string,"sent_at": string | null,"side": string,"source": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string,"created_at"?: string,"group_id"?: string | null,"id"?: string,"invite_token"?: string,"name": string,"name_normalized"?: string,"notes"?: string,"opened_at"?: string | null,"pax_quota"?: number,"phone"?: string | null,"phone_normalized"?: string | null,"qr_token"?: string,"sent_at"?: string | null,"side"?: string,"source"?: string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"group_id"?: string | null,"id"?: string,"invite_token"?: string,"name"?: string,"name_normalized"?: string,"notes"?: string,"opened_at"?: string | null,"pax_quota"?: number,"phone"?: string | null,"phone_normalized"?: string | null,"qr_token"?: string,"sent_at"?: string | null,"side"?: string,"source"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guests_group_fkey"
      columns: ["group_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guest_groups"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "guests_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "created_at": string,"id": string,"published_at": string | null,"rsvp_deadline": string | null,"sections": NonNullable<Json>,"slug": string,"status": string,"template_key": string,"theme": NonNullable<Json>,"updated_at": string,"wa_message_template": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"published_at"?: string | null,"rsvp_deadline"?: string | null,"sections"?: NonNullable<Json>,"slug": string,"status"?: string,"template_key"?: string,"theme"?: NonNullable<Json>,"updated_at"?: string,"wa_message_template"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"published_at"?: string | null,"rsvp_deadline"?: string | null,"sections"?: NonNullable<Json>,"slug"?: string,"status"?: string,"template_key"?: string,"theme"?: NonNullable<Json>,"updated_at"?: string,"wa_message_template"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: true
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"moodboard_images": {
                  Row: {
                    "caption": string,"created_at": string,"id": string,"moodboard_id": string,"palette": NonNullable<Json>,"path": string,"sort_order": number,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "caption"?: string,"created_at"?: string,"id"?: string,"moodboard_id": string,"palette"?: NonNullable<Json>,"path": string,"sort_order"?: number,"wedding_id": string
                  }
                  Update: {
                    "caption"?: string,"created_at"?: string,"id"?: string,"moodboard_id"?: string,"palette"?: NonNullable<Json>,"path"?: string,"sort_order"?: number,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "moodboard_images_board_fkey"
      columns: ["moodboard_id","wedding_id"]
isOneToOne: false
      referencedRelation: "moodboards"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "moodboard_images_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"moodboards": {
                  Row: {
                    "created_at": string,"id": string,"sort_order": number,"title": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"sort_order"?: number,"title": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"sort_order"?: number,"title"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "moodboards_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"channel": string,"created_at": string,"dedupe_key": string,"error_message": string | null,"id": string,"kind": string,"read_at": string | null,"sent_at": string | null,"status": string,"title": string,"updated_at": string,"user_id": string | null,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"channel": string,"created_at"?: string,"dedupe_key": string,"error_message"?: string | null,"id"?: string,"kind": string,"read_at"?: string | null,"sent_at"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"user_id"?: string | null,"wedding_id": string
                  }
                  Update: {
                    "body"?: string,"channel"?: string,"created_at"?: string,"dedupe_key"?: string,"error_message"?: string | null,"id"?: string,"kind"?: string,"read_at"?: string | null,"sent_at"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string | null,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "addon_key": string | null,"amount_idr": number,"created_at": string,"id": string,"kind": string,"paid_at": string | null,"payment_url": string | null,"plan_key": string | null,"provider": string,"provider_order_id": string,"quantity": number,"refunded_at": string | null,"status": string,"updated_at": string,"user_id": string | null,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "addon_key"?: string | null,"amount_idr": number,"created_at"?: string,"id"?: string,"kind": string,"paid_at"?: string | null,"payment_url"?: string | null,"plan_key"?: string | null,"provider": string,"provider_order_id": string,"quantity"?: number,"refunded_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string | null,"wedding_id": string
                  }
                  Update: {
                    "addon_key"?: string | null,"amount_idr"?: number,"created_at"?: string,"id"?: string,"kind"?: string,"paid_at"?: string | null,"payment_url"?: string | null,"plan_key"?: string | null,"provider"?: string,"provider_order_id"?: string,"quantity"?: number,"refunded_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string | null,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_addon_key_fkey"
      columns: ["addon_key"]
isOneToOne: false
      referencedRelation: "addon_catalog"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "orders_plan_key_fkey"
      columns: ["plan_key"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "orders_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"parties": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"notes": string,"role": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"notes"?: string,"role"?: string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"notes"?: string,"role"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "parties_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_events": {
                  Row: {
                    "event_key": string,"id": string,"order_id": string | null,"outcome": string,"payload": NonNullable<Json>,"provider": string,"provider_order_id": string | null,"received_at": string,"target_status": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "event_key": string,"id"?: string,"order_id"?: string | null,"outcome": string,"payload"?: NonNullable<Json>,"provider": string,"provider_order_id"?: string | null,"received_at"?: string,"target_status"?: string | null
                  }
                  Update: {
                    "event_key"?: string,"id"?: string,"order_id"?: string | null,"outcome"?: string,"payload"?: NonNullable<Json>,"provider"?: string,"provider_order_id"?: string | null,"received_at"?: string,"target_status"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_events_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"budget_item_id": string,"created_at": string,"due_date": string | null,"id": string,"kind": string,"label": string,"method": string,"notes": string,"paid_at": string | null,"paid_by_party_id": string | null,"status": string,"updated_at": string,"vendor_id": string | null,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"budget_item_id": string,"created_at"?: string,"due_date"?: string | null,"id"?: string,"kind"?: string,"label": string,"method"?: string,"notes"?: string,"paid_at"?: string | null,"paid_by_party_id"?: string | null,"status"?: string,"updated_at"?: string,"vendor_id"?: string | null,"wedding_id": string
                  }
                  Update: {
                    "amount"?: number,"budget_item_id"?: string,"created_at"?: string,"due_date"?: string | null,"id"?: string,"kind"?: string,"label"?: string,"method"?: string,"notes"?: string,"paid_at"?: string | null,"paid_by_party_id"?: string | null,"status"?: string,"updated_at"?: string,"vendor_id"?: string | null,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_budget_item_fkey"
      columns: ["budget_item_id","wedding_id"]
isOneToOne: false
      referencedRelation: "budget_items"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "payments_party_fkey"
      columns: ["paid_by_party_id","wedding_id"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "payments_vendor_fkey"
      columns: ["vendor_id","wedding_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "payments_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"planning_activity": {
                  Row: {
                    "area": string,"day": string,"touches": number,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area": string,"day": string,"touches"?: number,"wedding_id": string
                  }
                  Update: {
                    "area"?: string,"day"?: string,"touches"?: number,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "planning_activity_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "created_at": string,"is_active": boolean,"key": string,"limits": NonNullable<Json>,"name": string,"price_idr": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"is_active"?: boolean,"key": string,"limits": NonNullable<Json>,"name": string,"price_idr"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"is_active"?: boolean,"key"?: string,"limits"?: NonNullable<Json>,"name"?: string,"price_idr"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"full_name": string,"id": string,"locale": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"full_name"?: string,"id": string,"locale"?: string,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"full_name"?: string,"id"?: string,"locale"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"receipt_scans": {
                  Row: {
                    "confirmed_payment_id": string | null,"created_at": string,"extracted_json": NonNullable<Json>,"id": string,"input_tokens": number,"output_tokens": number,"provider": string,"status": string,"updated_at": string,"uploaded_by": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_payment_id"?: string | null,"created_at"?: string,"extracted_json"?: NonNullable<Json>,"id"?: string,"input_tokens"?: number,"output_tokens"?: number,"provider"?: string,"status"?: string,"updated_at"?: string,"uploaded_by"?: string,"wedding_id": string
                  }
                  Update: {
                    "confirmed_payment_id"?: string | null,"created_at"?: string,"extracted_json"?: NonNullable<Json>,"id"?: string,"input_tokens"?: number,"output_tokens"?: number,"provider"?: string,"status"?: string,"updated_at"?: string,"uploaded_by"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "receipt_scans_confirmed_payment_id_fkey"
      columns: ["confirmed_payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receipt_scans_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"registry_claims": {
                  Row: {
                    "amount": number | null,"claimer_contact": string,"claimer_name": string,"confirmed_at": string | null,"created_at": string,"expires_at": string,"gift_id": string | null,"guest_id": string | null,"id": string,"is_anonymous": boolean,"item_id": string,"note": string,"status": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"claimer_contact"?: string,"claimer_name": string,"confirmed_at"?: string | null,"created_at"?: string,"expires_at"?: string,"gift_id"?: string | null,"guest_id"?: string | null,"id"?: string,"is_anonymous"?: boolean,"item_id": string,"note"?: string,"status"?: string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "amount"?: number | null,"claimer_contact"?: string,"claimer_name"?: string,"confirmed_at"?: string | null,"created_at"?: string,"expires_at"?: string,"gift_id"?: string | null,"guest_id"?: string | null,"id"?: string,"is_anonymous"?: boolean,"item_id"?: string,"note"?: string,"status"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "registry_claims_gift_id_fkey"
      columns: ["gift_id"]
isOneToOne: false
      referencedRelation: "gifts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "registry_claims_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guest_status"
      referencedColumns: ["guest_id","wedding_id"]
    },{
      foreignKeyName: "registry_claims_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "registry_claims_item_fkey"
      columns: ["item_id","wedding_id"]
isOneToOne: false
      referencedRelation: "registry_items"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "registry_claims_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"registry_items": {
                  Row: {
                    "created_at": string,"description": string,"external_url": string,"id": string,"is_active": boolean,"mode": string,"photo_path": string | null,"sort_order": number,"target_amount": number | null,"title": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"external_url"?: string,"id"?: string,"is_active"?: boolean,"mode": string,"photo_path"?: string | null,"sort_order"?: number,"target_amount"?: number | null,"title": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"external_url"?: string,"id"?: string,"is_active"?: boolean,"mode"?: string,"photo_path"?: string | null,"sort_order"?: number,"target_amount"?: number | null,"title"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "registry_items_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"rsvps": {
                  Row: {
                    "created_at": string,"event_session_id": string,"guest_id": string,"id": string,"pax_count": number,"responded_at": string,"status": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_session_id": string,"guest_id": string,"id"?: string,"pax_count": number,"responded_at"?: string,"status": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"event_session_id"?: string,"guest_id"?: string,"id"?: string,"pax_count"?: number,"responded_at"?: string,"status"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rsvps_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guest_status"
      referencedColumns: ["guest_id","wedding_id"]
    },{
      foreignKeyName: "rsvps_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "rsvps_session_fkey"
      columns: ["event_session_id","wedding_id"]
isOneToOne: false
      referencedRelation: "event_sessions"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "rsvps_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"rundown_items": {
                  Row: {
                    "created_at": string,"duration_min": number | null,"event_session_id": string | null,"id": string,"location": string,"notes": string,"pic_member_id": string | null,"pic_text": string,"sort_order": number,"starts_at": string | null,"template_key": string | null,"title": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"duration_min"?: number | null,"event_session_id"?: string | null,"id"?: string,"location"?: string,"notes"?: string,"pic_member_id"?: string | null,"pic_text"?: string,"sort_order"?: number,"starts_at"?: string | null,"template_key"?: string | null,"title": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"duration_min"?: number | null,"event_session_id"?: string | null,"id"?: string,"location"?: string,"notes"?: string,"pic_member_id"?: string | null,"pic_text"?: string,"sort_order"?: number,"starts_at"?: string | null,"template_key"?: string | null,"title"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rundown_items_pic_fkey"
      columns: ["pic_member_id","wedding_id"]
isOneToOne: false
      referencedRelation: "wedding_members"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "rundown_items_session_fkey"
      columns: ["event_session_id","wedding_id"]
isOneToOne: false
      referencedRelation: "event_sessions"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "rundown_items_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"savings_deposits": {
                  Row: {
                    "amount": number,"created_at": string,"deposited_at": string,"goal_id": string,"id": string,"notes": string,"party_id": string | null,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"deposited_at"?: string,"goal_id": string,"id"?: string,"notes"?: string,"party_id"?: string | null,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"deposited_at"?: string,"goal_id"?: string,"id"?: string,"notes"?: string,"party_id"?: string | null,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "savings_deposits_goal_fkey"
      columns: ["goal_id","wedding_id"]
isOneToOne: false
      referencedRelation: "savings_goals"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "savings_deposits_party_fkey"
      columns: ["party_id","wedding_id"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "savings_deposits_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"savings_goals": {
                  Row: {
                    "created_at": string,"id": string,"target_amount": number,"target_date": string | null,"title": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"target_amount": number,"target_date"?: string | null,"title": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"target_amount"?: number,"target_date"?: string | null,"title"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "savings_goals_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"seserahan_items": {
                  Row: {
                    "budget_item_id": string | null,"created_at": string,"estimated_amount": number,"id": string,"name": string,"notes": string,"photo_path": string | null,"quantity": number,"sort_order": number,"status": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget_item_id"?: string | null,"created_at"?: string,"estimated_amount"?: number,"id"?: string,"name": string,"notes"?: string,"photo_path"?: string | null,"quantity"?: number,"sort_order"?: number,"status"?: string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "budget_item_id"?: string | null,"created_at"?: string,"estimated_amount"?: number,"id"?: string,"name"?: string,"notes"?: string,"photo_path"?: string | null,"quantity"?: number,"sort_order"?: number,"status"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "seserahan_items_budget_fkey"
      columns: ["budget_item_id","wedding_id"]
isOneToOne: false
      referencedRelation: "budget_items"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "seserahan_items_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"thank_you_messages": {
                  Row: {
                    "created_at": string,"guest_id": string | null,"id": string,"message": string,"recipient_name": string,"sent_at": string | null,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"guest_id"?: string | null,"id"?: string,"message": string,"recipient_name": string,"sent_at"?: string | null,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"guest_id"?: string | null,"id"?: string,"message"?: string,"recipient_name"?: string,"sent_at"?: string | null,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "thank_you_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guest_status"
      referencedColumns: ["guest_id","wedding_id"]
    },{
      foreignKeyName: "thank_you_guest_fkey"
      columns: ["guest_id","wedding_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "thank_you_messages_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"uniform_people": {
                  Row: {
                    "color": string,"created_at": string,"id": string,"name": string,"notes": string,"role": string,"size": string,"sort_order": number,"status": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string,"created_at"?: string,"id"?: string,"name": string,"notes"?: string,"role"?: string,"size"?: string,"sort_order"?: number,"status"?: string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"id"?: string,"name"?: string,"notes"?: string,"role"?: string,"size"?: string,"sort_order"?: number,"status"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "uniform_people_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"vendor_offers": {
                  Row: {
                    "created_at": string,"id": string,"inclusions": string,"is_selected": boolean,"notes": string,"package_name": string,"price": number,"updated_at": string,"vendor_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"inclusions"?: string,"is_selected"?: boolean,"notes"?: string,"package_name": string,"price"?: number,"updated_at"?: string,"vendor_id": string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"inclusions"?: string,"is_selected"?: boolean,"notes"?: string,"package_name"?: string,"price"?: number,"updated_at"?: string,"vendor_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendor_offers_vendor_fkey"
      columns: ["vendor_id","wedding_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "vendor_offers_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"vendors": {
                  Row: {
                    "category_id": string,"contact_name": string,"created_at": string,"email": string,"id": string,"instagram": string,"name": string,"notes": string,"phone": string,"rating": number | null,"status": string,"updated_at": string,"website": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"contact_name"?: string,"created_at"?: string,"email"?: string,"id"?: string,"instagram"?: string,"name": string,"notes"?: string,"phone"?: string,"rating"?: number | null,"status"?: string,"updated_at"?: string,"website"?: string,"wedding_id": string
                  }
                  Update: {
                    "category_id"?: string,"contact_name"?: string,"created_at"?: string,"email"?: string,"id"?: string,"instagram"?: string,"name"?: string,"notes"?: string,"phone"?: string,"rating"?: number | null,"status"?: string,"updated_at"?: string,"website"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendors_category_fkey"
      columns: ["category_id","wedding_id"]
isOneToOne: false
      referencedRelation: "budget_categories"
      referencedColumns: ["id","wedding_id"]
    },{
      foreignKeyName: "vendors_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"wedding_invites": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"permissions": NonNullable<Json>,"revoked_at": string | null,"role": string,"token_hash": string,"updated_at": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"permissions"?: NonNullable<Json>,"revoked_at"?: string | null,"role": string,"token_hash": string,"updated_at"?: string,"wedding_id": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"permissions"?: NonNullable<Json>,"revoked_at"?: string | null,"role"?: string,"token_hash"?: string,"updated_at"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wedding_invites_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"wedding_members": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"permissions": NonNullable<Json>,"role": string,"updated_at": string,"user_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"permissions"?: NonNullable<Json>,"role": string,"updated_at"?: string,"user_id": string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"permissions"?: NonNullable<Json>,"role"?: string,"updated_at"?: string,"user_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wedding_members_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                },"weddings": {
                  Row: {
                    "archived_at": string | null,"ceremony_type": string | null,"city": string,"created_at": string,"created_by": string | null,"customs": (string)[],"date_end": string | null,"date_is_final": boolean,"date_start": string | null,"display_name": string,"guest_estimate": number,"guest_quota_bride": number | null,"guest_quota_groom": number | null,"id": string,"limits": NonNullable<Json>,"partner_a_name": string,"partner_b_name": string,"plan": string,"status": string,"timezone": string,"total_budget": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"ceremony_type"?: string | null,"city"?: string,"created_at"?: string,"created_by"?: string | null,"customs"?: (string)[],"date_end"?: string | null,"date_is_final"?: boolean,"date_start"?: string | null,"display_name": string,"guest_estimate"?: number,"guest_quota_bride"?: number | null,"guest_quota_groom"?: number | null,"id"?: string,"limits": NonNullable<Json>,"partner_a_name": string,"partner_b_name": string,"plan": string,"status"?: string,"timezone"?: string,"total_budget"?: number,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"ceremony_type"?: string | null,"city"?: string,"created_at"?: string,"created_by"?: string | null,"customs"?: (string)[],"date_end"?: string | null,"date_is_final"?: boolean,"date_start"?: string | null,"display_name"?: string,"guest_estimate"?: number,"guest_quota_bride"?: number | null,"guest_quota_groom"?: number | null,"id"?: string,"limits"?: NonNullable<Json>,"partner_a_name"?: string,"partner_b_name"?: string,"plan"?: string,"status"?: string,"timezone"?: string,"total_budget"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "weddings_plan_fkey"
      columns: ["plan"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["key"]
    }
                  ]
                }
          }
          Views: {
            "guest_status": {
                  Row: {
                    "guest_id": string,"status": string | null,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                           "guest_id"?: string | null,"status"?: never,"wedding_id"?: string | null
                         }
                        Update: {
                           "guest_id"?: string | null,"status"?: never,"wedding_id"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "guests_wedding_id_fkey"
      columns: ["wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "accept_wedding_invite":
{ Args: { "p_token_hash": string }; Returns: string
                           },
"create_wedding":
{ Args: { "p_ceremony_type"?: string,"p_city"?: string,"p_customs"?: (string)[],"p_date_end"?: string,"p_date_is_final"?: boolean,"p_date_start"?: string,"p_display_name": string,"p_guest_estimate"?: number,"p_partner_a_name": string,"p_partner_b_name": string,"p_plan"?: Json,"p_timezone"?: string,"p_total_budget"?: number }; Returns: string
                           },
"rpc_apply_moodboard_theme":
{ Args: { "p_theme": Json,"p_wedding_id": string }; Returns: undefined
                           },
"rpc_apply_payment_event":
{ Args: { "p_event_key": string,"p_gross_amount": number,"p_payload"?: Json,"p_provider": string,"p_provider_order_id": string,"p_target_status": string }; Returns: string
                           },
"rpc_cancel_pending_order":
{ Args: { "p_order_id": string,"p_wedding_id": string }; Returns: string
                           },
"rpc_claim_registry_item":
{ Args: { "p_amount"?: number,"p_claimer_contact"?: string,"p_claimer_name": string,"p_invite_token"?: string,"p_is_anonymous"?: boolean,"p_item_id": string,"p_note"?: string,"p_slug": string,"p_ttl_hours"?: number }; Returns: Json
                           },
"rpc_confirm_registry_claim":
{ Args: { "p_claim_id": string,"p_wedding_id": string }; Returns: string
                           },
"rpc_create_order":
{ Args: { "p_key": string,"p_kind": string,"p_provider"?: string,"p_quantity"?: number,"p_wedding_id": string }; Returns: Json
                           },
"rpc_crew_check_in":
{ Args: { "p_checked_in_at"?: string,"p_client_op_id": string,"p_crew_device_id": string,"p_event_session_id": string,"p_gift_description"?: string,"p_gift_kind"?: string,"p_gift_label"?: string,"p_guest_id"?: string,"p_method"?: string,"p_pax_actual"?: number,"p_qr_token"?: string,"p_walk_in_name"?: string,"p_wedding_id": string }; Returns: Json
                           },
"rpc_decide_ai_action":
{ Args: { "p_action_id": string,"p_approve": boolean }; Returns: Json
                           },
"rpc_enqueue_notification":
{ Args: { "p_body"?: string,"p_channel": string,"p_dedupe_key": string,"p_kind": string,"p_title": string,"p_user_id": string,"p_wedding_id": string }; Returns: {
              "id": string,"inserted": boolean
            }[]
                           },
"rpc_expire_registry_claims":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"rpc_hit_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: {
              "allowed": boolean,"current_count": number,"reset_at": string
            }[]
                           },
"rpc_import_custom_template":
{ Args: { "p_custom_key": string,"p_wedding_id": string }; Returns: number
                           },
"rpc_list_orphan_wedding_files":
{ Args: { "p_limit"?: number,"p_older_than_minutes"?: number }; Returns: {
              "bucket_id": string,"path": string
            }[]
                           },
"rpc_mark_invitation_opened":
{ Args: { "p_invite_token": string }; Returns: boolean
                           },
"rpc_mark_notification_delivery":
{ Args: { "p_error_message"?: string,"p_id": string,"p_status": string }; Returns: undefined
                           },
"rpc_mark_template_reviewed":
{ Args: { "p_custom_key": string,"p_reviewer_name": string }; Returns: undefined
                           },
"rpc_planning_activation_report":
{ Args: { "p_since": string }; Returns: {
              "activated": boolean,"active_days": number,"budget_filled": boolean,"created_on": string,"returned_next_week": boolean,"session_with_guests": boolean,"vendor_recorded": boolean,"wedding_id": string
            }[]
                           },
"rpc_prune_rate_limits":
{ Args: { "p_older_than_seconds"?: number }; Returns: number
                           },
"rpc_public_album":
{ Args: { "p_slug": string }; Returns: {
              "display_name": string,"path": string,"uploader_name": string
            }[]
                           },
"rpc_public_rsvp_stats":
{ Args: { "p_slug": string }; Returns: {
              "attending_guests": number,"attending_pax": number,"declined_guests": number
            }[]
                           },
"rpc_reserve_album_photo":
{ Args: { "p_consent": boolean,"p_mime_type": string,"p_size_bytes": number,"p_slug": string,"p_uploader_name": string }; Returns: Json
                           },
"rpc_set_budget_item_shares":
{ Args: { "p_budget_item_id": string,"p_shares": Json,"p_wedding_id": string }; Returns: undefined
                           },
"rpc_set_order_payment_url":
{ Args: { "p_order_id": string,"p_payment_url": string }; Returns: undefined
                           },
"rpc_submit_rsvp":
{ Args: { "p_display_name"?: string,"p_invite_token": string,"p_message"?: string,"p_responses": Json }; Returns: Json
                           },
"rpc_write_audit_log":
{ Args: { "p_action": string,"p_actor_id": string,"p_actor_type": string,"p_entity_id"?: string,"p_entity_type"?: string,"p_meta"?: Json,"p_wedding_id": string }; Returns: string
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
