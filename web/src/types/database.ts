export type Profile = {
  id: string
  display_name: string
  avatar_url: string | null
  updated_at?: string
}

export type ReadingSession = {
  id: string
  creator_id: string
  title: string
  author: string
  chapter_count: number
  created_at: string
}

export type SessionMember = {
  session_id: string
  user_id: string
  completed_chapters: number
  joined_at: string
}

export type Message = {
  id: string
  session_id: string
  user_id: string
  body: string
  created_at: string
}

export type MessageReaction = {
  id: string
  message_id: string
  user_id: string
  emoji: string
}
