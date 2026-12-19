import { Component, Input, Output, EventEmitter } from '@angular/core';
import { Message } from '../../../core/models/conversation.model';

@Component({
  selector: 'app-message-bubble',
  template: `
    <div class="message-bubble" [class.own]="message.isFromMe">
      <div class="content">{{ message.content }}</div>
      <div class="time">{{ message.createdAt | date:'HH:mm' }}</div>
    </div>
  `,
  styles: [`
    .message-bubble { padding: 8px 12px; border-radius: 18px; margin: 4px 0; max-width: 70%; }
    .own { background: #F2A900; align-self: flex-end; }
    .content { word-break: break-word; }
  `]
})
export class MessageBubbleComponent {
  @Input() message!: Message;
  @Input() currentUser: any;
  @Input() editingMessageId: string | null = null;
  @Input() editMessageContent = '';
  @Output() contextMenuRequest = new EventEmitter<any>();
  @Output() scrollToRequest = new EventEmitter<string>();
  @Output() editKeydown = new EventEmitter<any>();
  @Output() editInput = new EventEmitter<string>();
  @Output() cancelEditRequest = new EventEmitter<void>();
  @Output() saveEditRequest = new EventEmitter<void>();
}