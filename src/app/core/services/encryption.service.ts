/*
    * BELAFRICA - Plateforme diaspora africaine
    * Copyright © 2025 Rollin Loic Tianga. Tous droits réservés.
    * Code source confidentiel - Usage interdit sans autorisation
    *
    * Chiffrement de bout en bout (E2E) de la messagerie.
    *
    * Principe :
    *  - chaque appareil génère une paire de clés ECDH P-256 au premier usage ;
    *  - la clé privée ne quitte JAMAIS l'appareil et n'est pas exportable
    *    (extractable = false, stockée dans IndexedDB) ;
    *  - la clé publique est publiée côté serveur pour que les autres pairs puissent chiffrer ;
    *  - la clé de conversation est dérivée par ECDH puis HKDF, avec l'identifiant
    *    de conversation comme sel : deux conversations n'ont donc jamais la même clé ;
    *  - le serveur ne voit que du texte chiffré et l'IV, jamais la clé.
    *
    * Limite assumée : sans sauvegarde de clé, un nouvel appareil ne peut pas relire
    * les anciens messages. C'est le prix d'un vrai E2E sans mot de passe.
    */

import { Injectable } from '@angular/core';

const DB_NAME = 'belafrica-e2e';
const DB_VERSION = 1;
const STORE = 'identity';
const IDENTITY_KEY = 'device-keypair';
const HKDF_INFO = 'belafrica-message-v1';

export interface EncryptedPayload {
  iv: string;
  ciphertext: string;
}

@Injectable({
  providedIn: 'root'
})
export class EncryptionService {
  private identityPromise: Promise<CryptoKeyPair> | null = null;
  private conversationKeys = new Map<string, CryptoKey>();

  // ==========================================================================
  // Utilitaires Base64
  // ==========================================================================

  private bufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private base64ToBytes(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  // ==========================================================================
  // Stockage local de l'identité (IndexedDB)
  // ==========================================================================

  private openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  private async readIdentityFromStorage(): Promise<CryptoKeyPair | null> {
    try {
      const db = await this.openDatabase();
      return await new Promise<CryptoKeyPair | null>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const store = tx.objectStore(STORE);
        const request = store.get(IDENTITY_KEY);
        request.onsuccess = () => resolve((request.result as CryptoKeyPair) || null);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.warn('E2E : lecture de l\'identité impossible', error);
      return null;
    }
  }

  private async writeIdentityToStorage(keyPair: CryptoKeyPair): Promise<void> {
    const db = await this.openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const request = store.put(keyPair, IDENTITY_KEY);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // ==========================================================================
  // Identité de l'appareil
  // ==========================================================================

  async getIdentity(): Promise<CryptoKeyPair> {
    if (!this.identityPromise) {
      this.identityPromise = (async () => {
        const stored = await this.readIdentityFromStorage();
        if (stored && stored.privateKey && stored.publicKey) {
          return stored;
        }
        const generated = await crypto.subtle.generateKey(
          { name: 'ECDH', namedCurve: 'P-256' },
          false,
          ['deriveKey', 'deriveBits']
        ) as CryptoKeyPair;
        await this.writeIdentityToStorage(generated);
        return generated;
      })();
    }
    return this.identityPromise;
  }

  async getPublicKeyBase64(): Promise<string> {
    const identity = await this.getIdentity();
    const raw = await crypto.subtle.exportKey('raw', identity.publicKey);
    return this.bufferToBase64(raw);
  }

  // ==========================================================================
  // Dérivation de la clé de conversation
  // ==========================================================================

  async deriveConversationKey(peerPublicKeyBase64: string, conversationId: string): Promise<CryptoKey> {
    const cached = this.conversationKeys.get(conversationId);
    if (cached) {
      return cached;
    }

    const identity = await this.getIdentity();
    const peerKey = await crypto.subtle.importKey(
      'raw',
      this.base64ToBytes(peerPublicKeyBase64),
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      []
    );

    const sharedSecret = await crypto.subtle.deriveBits(
      { name: 'ECDH', public: peerKey },
      identity.privateKey,
      256
    );

    const hkdfKey = await crypto.subtle.importKey(
      'raw',
      sharedSecret,
      'HKDF',
      false,
      ['deriveKey']
    );

    const salt = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(conversationId));

    const conversationKey = await crypto.subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: new Uint8Array(salt),
        info: new TextEncoder().encode(HKDF_INFO)
      },
      hkdfKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );

    this.conversationKeys.set(conversationId, conversationKey);
    return conversationKey;
  }

  clearConversationKeys(): void {
    this.conversationKeys.clear();
  }

  // ==========================================================================
  // Chiffrement et déchiffrement des messages
  // ==========================================================================

  async encryptText(plaintext: string, key: CryptoKey): Promise<EncryptedPayload> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plaintext);
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
    return {
      iv: this.bufferToBase64(iv.buffer as ArrayBuffer),
      ciphertext: this.bufferToBase64(encrypted)
    };
  }

  async decryptText(ciphertextBase64: string, ivBase64: string, key: CryptoKey): Promise<string> {
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: this.base64ToBytes(ivBase64) },
      key,
      this.base64ToBytes(ciphertextBase64)
    );
    return new TextDecoder().decode(decrypted);
  }

  async encryptForConversation(plaintext: string, peerPublicKeyBase64: string, conversationId: string): Promise<EncryptedPayload> {
    const key = await this.deriveConversationKey(peerPublicKeyBase64, conversationId);
    return this.encryptText(plaintext, key);
  }

  async decryptFromConversation(ciphertextBase64: string, ivBase64: string, peerPublicKeyBase64: string, conversationId: string): Promise<string> {
    const key = await this.deriveConversationKey(peerPublicKeyBase64, conversationId);
    return this.decryptText(ciphertextBase64, ivBase64, key);
  }
}
