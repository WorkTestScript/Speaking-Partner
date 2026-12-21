import { Injectable } from '@angular/core';
import { DEFAULT_SESSION, DEFAULT_SETTINGS, migrateSettings, ReportHistoryItem, Session, Settings } from './models';

const REPORT_HISTORY_LIMIT = 20;

@Injectable({ providedIn: 'root' })
export class StorageService {
  private db?: Promise<IDBDatabase>;
  private open(): Promise<IDBDatabase> {
    return (this.db ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('speaking-partner', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('data');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));
  }
  private async read<T>(key: string, fallback: T): Promise<T> {
    try {
      const db = await this.open();
      return await new Promise<T>((resolve, reject) => {
        const req = db.transaction('data').objectStore('data').get(key);
        req.onsuccess = () => resolve(req.result ?? structuredClone(fallback));
        req.onerror = () => reject(req.error);
      });
    } catch {
      return structuredClone(fallback);
    }
  }
  async write(key: string, value: unknown): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('data', 'readwrite');
      tx.objectStore('data').put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  async settings(): Promise<Settings> {
    const saved = await this.read<Partial<Settings>>('settings', DEFAULT_SETTINGS);
    return migrateSettings(saved);
  }
  session() {
    return this.read<Session>('session', DEFAULT_SESSION);
  }
  async clearHistory(): Promise<void> {
    await this.write('history', []);
  }
  async history(): Promise<Session[]> {
    return this.read<Session[]>('history', []);
  }
  async archive(session: Session): Promise<void> {
    const history = await this.history();
    await this.write('history', [structuredClone(session), ...history]);
  }
  async reportHistory(): Promise<ReportHistoryItem[]> {
    const saved = await this.read<ReportHistoryItem[] | null>('report-history', null);
    if (saved) return saved.slice(0, REPORT_HISTORY_LIMIT);
    const [current, archived] = await Promise.all([this.session(), this.history()]);
    return [current, ...archived].flatMap(session => {
      const reports = [...session.messages].reverse()
        .filter(message => message.role === 'user' && message.correction)
        .map(message => ({ report: message.correction!, topic: session.topic, createdAt: null }));
      if (!reports.length && session.report) {
        reports.push({ report: session.report, topic: session.topic, createdAt: null });
      }
      return reports;
    }).slice(0, REPORT_HISTORY_LIMIT);
  }
  async addReport(item: ReportHistoryItem): Promise<void> {
    const initial = await this.reportHistory();
    const db = await this.open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('data', 'readwrite');
      const store = tx.objectStore('data');
      const request = store.get('report-history');
      request.onsuccess = () => {
        const existing: ReportHistoryItem[] = request.result ?? initial;
        store.put([structuredClone(item), ...existing].slice(0, REPORT_HISTORY_LIMIT), 'report-history');
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }
  async clearReportHistory(): Promise<void> {
    await this.write('report-history', []);
  }
}
