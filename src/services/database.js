const DB_NAME = 'text-to-pdf-manager';
const STORE = 'documents';
const EMPLOYEE_STORE = 'employees';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt');
        store.createIndex('category', 'category');
      }
      if (!db.objectStoreNames.contains(EMPLOYEE_STORE)) {
        db.createObjectStore(EMPLOYEE_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveDocument(document) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(document);
    tx.oncomplete = () => resolve(document);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getDocuments() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result.sort((a, b) => b.createdAt - a.createdAt));
    request.onerror = () => reject(request.error);
  });
}

export async function deleteDocument(id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}


export async function getEmployees() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(EMPLOYEE_STORE, 'readonly').objectStore(EMPLOYEE_STORE).getAll();
    request.onsuccess = () => resolve(request.result.sort((a, b) => b.lastUsedAt - a.lastUsedAt));
    request.onerror = () => reject(request.error);
  });
}

export async function saveEmployee(name, lastUsedAt = Date.now()) {
  const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
  if (!cleanName) return;
  const db = await openDatabase();
  const id = cleanName.toLocaleLowerCase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(EMPLOYEE_STORE, 'readwrite');
    const store = tx.objectStore(EMPLOYEE_STORE);
    const request = store.get(id);
    request.onsuccess = () => {
      const existing = request.result;
      store.put({ id, name: existing?.name || cleanName, lastUsedAt: Math.max(existing?.lastUsedAt || 0, lastUsedAt) });
    };
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}
