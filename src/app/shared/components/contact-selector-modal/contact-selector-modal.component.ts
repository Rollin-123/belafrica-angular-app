import { Component, OnInit } from '@angular/core';
import { ContactSyncService } from '../../../core/services/contact-sync.service';
import { ModalService } from '../../../core/services/modal.service';

@Component({
  selector: 'app-contact-selector-modal',
  template: `
    <div class="modal-overlay" (click)="close()">
      <div class="modal-container" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <h3>Nouvelle conversation</h3>
          <button class="close-btn" (click)="close()">×</button>
        </div>
        <div class="modal-body">
          <div class="search-tabs">
            <button [class.active]="searchMode === 'pseudo'" (click)="searchMode='pseudo'">Par pseudo</button>
            <button [class.active]="searchMode === 'phone'" (click)="searchMode='phone'">Par numéro</button>
          </div>
          <div class="search-input">
            <input
              type="text"
              [(ngModel)]="query"
              [placeholder]="searchMode === 'pseudo' ? 'Pseudo...' : '+33612345678'"
              (keyup.enter)="search()"
            />
            <button (click)="search()">Rechercher</button>
          </div>
          <div class="results">
            @for (user of results; track user.id) {
              <div class="result-item" (click)="selectUser(user.id)">
                <div class="avatar">{{ user.pseudo.charAt(0) }}</div>
                <div class="info">
                  <div class="name">{{ user.pseudo }}</div>
                  <div class="community">{{ user.community }}</div>
                </div>
              </div>
            }
            @if (error) { <div class="error">{{ error }}</div> }
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; }
    .modal-container { background: white; border-radius: 16px; width: 90%; max-width: 400px; max-height: 80vh; overflow: auto; }
    .modal-header { display: flex; justify-content: space-between; padding: 16px; border-bottom: 1px solid #E2E8F0; }
    .close-btn { background: none; border: none; font-size: 24px; cursor: pointer; }
    .modal-body { padding: 16px; }
    .search-tabs { display: flex; gap: 8px; margin-bottom: 16px; }
    .search-tabs button { flex: 1; padding: 8px; background: #F7FAFC; border: 1px solid #E2E8F0; border-radius: 8px; cursor: pointer; }
    .search-tabs button.active { background: #F2A900; color: white; border-color: #F2A900; }
    .search-input { display: flex; gap: 8px; margin-bottom: 16px; }
    .search-input input { flex: 1; padding: 8px; border: 1px solid #E2E8F0; border-radius: 8px; }
    .search-input button { background: #F2A900; border: none; border-radius: 8px; padding: 8px 16px; cursor: pointer; }
    .result-item { display: flex; align-items: center; gap: 12px; padding: 12px; border-bottom: 1px solid #F0F2F5; cursor: pointer; }
    .result-item:hover { background: #FFFBEE; }
    .avatar { width: 40px; height: 40px; background: #F2A900; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; }
    .error { color: #E53E3E; margin-top: 12px; text-align: center; }
  `]
})
export class ContactSelectorModalComponent implements OnInit {
  searchMode: 'pseudo' | 'phone' = 'pseudo';
  query = '';
  results: any[] = [];
  error = '';

  constructor(private contactSyncService: ContactSyncService, private modalService: ModalService) {}

  ngOnInit() {}

  search() {
    if (!this.query.trim()) return;
    if (this.searchMode === 'pseudo') {
      this.contactSyncService.searchByPseudo(this.query).subscribe({
        next: (res: any) => this.results = res.users || [],
        error: () => this.error = 'Aucun membre trouvé'
      });
    } else {
      this.contactSyncService.searchByPhone(this.query).subscribe({
        next: (res: any) => this.results = res.user ? [res.user] : [],
        error: () => this.error = 'Numéro non trouvé'
      });
    }
  }

  selectUser(userId: string) {
    this.modalService.closeContactSelector(userId);
  }

  close() {
    this.modalService.closeContactSelector(null);
  }
}