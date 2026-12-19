/*
    * BELAFRICA - Plateforme diaspora africaine
    * Copyright (c) 2025 Rollin Loic Tianga. Tous droits reserves.
    * Code source confidentiel - Usage interdit sans autorisation
*/
export interface PrivateConversation {
  id: string;
  participant: {
    id: string;
    pseudo: string;
    avatarUrl?: string;
    community: string;
    isOnline?: boolean;
    lastSeen?: Date;
  };
  lastMessage?: {
    content: string;
    createdAt: Date;
    isFromMe: boolean;
    isRead: boolean;
  };
  unreadCount: number;
  updatedAt: Date;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderPseudo: string;
  senderAvatar?: string;
  content: string;
  messageType: 'text' | 'image' | 'video' | 'file' | 'voice';
  mediaUrl?: string;
  reactions: { [emoji: string]: string[] };
  readBy: string[];
  createdAt: Date;
  isDeleted: boolean;
  isFromMe: boolean;
}