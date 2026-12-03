// Voice recording. Audio never leaves the device: takes are stored in this browser's IndexedDB.
(function () {
  'use strict';

  const KEEP = 3; // takes kept per question

  const DB = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((resolve, reject) => {
        const req = indexedDB.open('clear-to-pass-audio', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('takes');
        req.onsuccess = () => { this.db = req.result; resolve(this.db); };
        req.onerror = () => reject(req.error);
      });
    },
    async get(qid) {
      try {
        const db = await this.open();
        return await new Promise(res => {
          const r = db.transaction('takes').objectStore('takes').get(qid);
          r.onsuccess = () => res(r.result || []);
          r.onerror = () => res([]);
        });
      } catch (e) { return []; }
    },
    async add(qid, blob) {
      try {
        const list = (await this.get(qid)).concat([{ blob, ts: Date.now() }]).slice(-KEEP);
        const db = await this.open();
        await new Promise(res => {
          const tx = db.transaction('takes', 'readwrite');
          tx.objectStore('takes').put(list, qid);
          tx.oncomplete = res; tx.onerror = res;
        });
        return true;
      } catch (e) { return false; }
    },
    async clear() {
      try {
        const db = await this.open();
        await new Promise(res => {
          const tx = db.transaction('takes', 'readwrite');
          tx.objectStore('takes').clear();
          tx.oncomplete = res; tx.onerror = res;
        });
      } catch (e) { /* ignore */ }
    }
  };

  const Rec = {
    supported: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder),
    mr: null, stream: null, chunks: [], startedAt: 0,
    get active() { return !!(this.mr && this.mr.state === 'recording'); },
    async start() {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.chunks = [];
      this.mr = new MediaRecorder(this.stream);
      this.mr.ondataavailable = e => { if (e.data && e.data.size) this.chunks.push(e.data); };
      this.mr.start();
      this.startedAt = Date.now();
    },
    stop() {
      return new Promise(resolve => {
        if (!this.mr || this.mr.state === 'inactive') { this.release(); return resolve(null); }
        const mr = this.mr;
        mr.onstop = () => {
          const blob = this.chunks.length ? new Blob(this.chunks, { type: mr.mimeType || 'audio/webm' }) : null;
          this.release();
          resolve(blob);
        };
        mr.stop();
      });
    },
    release() {
      if (this.stream) this.stream.getTracks().forEach(t => t.stop());
      this.stream = null; this.mr = null;
    }
  };

  window.Voice = { DB, Rec };
})();
