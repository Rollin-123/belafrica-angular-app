/*
 * BELAFRICA - Plateforme diaspora africaine
 * Copyright © 2025 Rollin Loic Tianga. Tous droits réservés.
 *
 * Outils de dates pour la messagerie : heure locale de l'appareil,
 * séparateurs de jours (Aujourd'hui, Hier, date) comme dans WhatsApp.
 */

/**
 * La base stocke created_at sans fuseau (TIMESTAMP). Supabase renvoie alors
 * "2026-12-19T22:51:00" sans "Z" et le navigateur le lit comme une heure locale.
 * On force la lecture en UTC pour que l'heure suive le fuseau de l'appareil.
 */
export function parseServerDate(value: Date | string | number | null | undefined): Date {
  if (value instanceof Date) { return value; }
  if (value === null || value === undefined || value === '') { return new Date(NaN); }
  if (typeof value === 'number') { return new Date(value); }
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  const looksLikeIso = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(value);
  const normalized = looksLikeIso && !hasZone ? value.replace(' ', 'T') + 'Z' : value;
  return new Date(normalized);
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Heure affichée dans la bulle, dans le fuseau de l'appareil. */
export function formatBubbleTime(value: Date | string | number): string {
  const date = parseServerDate(value);
  if (isNaN(date.getTime())) { return ''; }
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/** Clé stable d'un jour local, utilisée pour regrouper les messages. */
export function dayKey(value: Date | string | number): string {
  const date = parseServerDate(value);
  if (isNaN(date.getTime())) { return 'invalid'; }
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/** Libellé du séparateur : Aujourd'hui, Hier, jour de la semaine, ou date complète. */
export function formatDayLabel(value: Date | string | number, now: Date = new Date()): string {
  const date = parseServerDate(value);
  if (isNaN(date.getTime())) { return ''; }

  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / MS_PER_DAY);

  if (diffDays === 0) { return "Aujourd'hui"; }
  if (diffDays === 1) { return 'Hier'; }
  if (diffDays > 1 && diffDays < 7) {
    const weekday = date.toLocaleDateString('fr-FR', { weekday: 'long' });
    return weekday.charAt(0).toUpperCase() + weekday.slice(1);
  }

  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('fr-FR', sameYear
    ? { day: 'numeric', month: 'long' }
    : { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Vrai si ce message ouvre un nouveau jour par rapport au précédent. */
export function startsNewDay(
  current: { timestamp: Date | string | number },
  previous: { timestamp: Date | string | number } | undefined
): boolean {
  if (!previous) { return true; }
  return dayKey(current.timestamp) !== dayKey(previous.timestamp);
}
