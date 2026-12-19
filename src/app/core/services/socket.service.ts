/* 
    * BELAFRICA - Plateforme diaspora africaine
    * Copyright (c) 2025 Rollin Loic Tianga. Tous droits reserves.
    * Code source confidentiel - Usage interdit sans autorisation
    */
import { Injectable, OnDestroy } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';
import { Observable, Subject } from 'rxjs';
import { Message } from '../models/message.model';
import { StorageService } from './storage.service';
import { NotificationService } from './notification.service';
import { mapBackendMessageToFrontend } from '../mappers/message.mapper';

@Injectable({
  providedIn: 'root'
})
export class SocketService implements OnDestroy {
  private socket?: Socket;
  private currentUserId?: string;

  // Les evenements passent par des flux permanents : un abonne n'a plus besoin
  // que le socket existe deja au moment ou il s'abonne.
  private newMessage$ = new Subject<Message>();
  private messageUpdated$ = new Subject<Message>();
  private genericEvents = new Map<string, Subject<any>>();

  // Conversations rejointes, pour les rejoindre de nouveau apres une reconnexion.
  private joinedConversations = new Set<string>();

  private readonly RELAYED_EVENTS = [
    'messageDeleted',
    'userTyping',
    'userStoppedTyping',
    'messagesRead'
  ];

  constructor(
    private storageService: StorageService,
    private notificationService: NotificationService
  ) {}

  initializeSocket(userId?: string): void {
    this.currentUserId = userId;
    if (this.socket && this.socket.connected) {
      return;
    }
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = undefined;
    }
    this.connect();
  }

  private connect(): void {
    const token = this.storageService.getItem('belafrica_token');
    if (!token) {
      console.warn('Pas de token, connexion socket reportee.');
      return;
    }
    const baseUrl = environment.apiUrl.replace('/api', '');
    this.socket = io(baseUrl, {
      withCredentials: true,
      auth: { token },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000
    });

    this.socket.on('connect', () => {
      console.log('Connecte au serveur Socket.IO:', this.socket?.id);
      // Apres une coupure, le serveur a oublie nos salles : on les rejoint de nouveau.
      this.joinedConversations.forEach(id => this.socket?.emit('joinConversation', id));
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Deconnecte du serveur Socket.IO, raison:', reason);
    });

    this.socket.on('connect_error', (err) => {
      console.error('Erreur connexion Socket.IO:', err.message);
    });

    this.socket.on('newMessage', (data: any) => this.handleNewMessage(data));

    this.socket.on('messageUpdated', (data: any) => {
      const mapped = mapBackendMessageToFrontend(data, this.currentUserId);
      this.messageUpdated$.next({ ...mapped, content: mapped.encryptedContent || '' });
    });

    this.RELAYED_EVENTS.forEach(eventName => {
      this.socket?.on(eventName, (data: any) => this.eventSubject(eventName).next(data));
    });
  }

  private handleNewMessage(data: any): void {
    const mapped = mapBackendMessageToFrontend(data, this.currentUserId);
    const messageWithContent: Message = {
      ...mapped,
      content: mapped.isDeleted ? 'Message supprime' : (mapped.encryptedContent || (data.content || ''))
    };
    this.newMessage$.next(messageWithContent);

    if (data.sender_id !== this.currentUserId) {
      const senderName = data.user?.pseudo || 'Nouveau message';
      const preview = '📨 Nouveau message de ' + senderName;
      this.notificationService.notifyNewMessage(
        senderName,
        preview,
        data.conversation_id || ''
      );
    }
  }

  private eventSubject(eventName: string): Subject<any> {
    let subject = this.genericEvents.get(eventName);
    if (!subject) {
      subject = new Subject<any>();
      this.genericEvents.set(eventName, subject);
    }
    return subject;
  }

  joinConversation(conversationId: string) {
    this.joinedConversations.add(conversationId);
    if (this.socket?.connected) this.socket.emit('joinConversation', conversationId);
  }

  leaveConversation(conversationId: string) {
    this.joinedConversations.delete(conversationId);
    if (this.socket) this.socket.emit('leaveConversation', conversationId);
  }

  onNewMessage(): Observable<Message> {
    return this.newMessage$.asObservable();
  }

  onMessageUpdated(): Observable<Message> {
    return this.messageUpdated$.asObservable();
  }

  onMessageDeleted(): Observable<{ messageId: string; conversationId: string }> {
    return this.listenToEvent<{ messageId: string; conversationId: string }>('messageDeleted');
  }

  emitStartTyping(conversationId: string) {
    this.socket?.emit('startTyping', { conversationId });
  }

  emitStopTyping(conversationId: string) {
    this.socket?.emit('stopTyping', { conversationId });
  }

  onUserTyping(): Observable<{ userId: string, pseudo: string, conversationId: string }> {
    return this.listenToEvent<{ userId: string, pseudo: string, conversationId: string }>('userTyping');
  }

  onUserStoppedTyping(): Observable<{ userId: string, pseudo: string, conversationId: string }> {
    return this.listenToEvent<{ userId: string, pseudo: string, conversationId: string }>('userStoppedTyping');
  }

  emitMarkAsRead(conversationId: string, messageIds: string[]) {
    this.socket?.emit('markAsRead', { conversationId, messageIds });
  }

  onMessagesRead(): Observable<{ conversationId: string, userId: string, messageIds: string[] }> {
    return this.listenToEvent<{ conversationId: string, userId: string, messageIds: string[] }>('messagesRead');
  }

  private listenToEvent<T>(eventName: string): Observable<T> {
    return this.eventSubject(eventName).asObservable() as Observable<T>;
  }

  ngOnDestroy() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
    }
  }
}
