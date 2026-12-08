import {Sim, type Colony} from "./sim";

export const saveKey="red-meridian-v1";
export const openSave = new Promise<IDBDatabase | undefined>(resolve=>{
  try {
    const request=indexedDB.open("red-meridian",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("colonies");
    request.onsuccess=()=>resolve(request.result);
    request.onerror=request.onblocked=()=>resolve(undefined);
  } catch {resolve(undefined);}
});

export function decode(value: unknown): Colony | undefined {
  const snapshot=value as Colony;
  return Sim.migrate(snapshot);

}

export async function restore(db: IDBDatabase | undefined) {
  if(db) {
    const data=await new Promise<unknown>(resolve=>{
      try {
        const request=db.transaction("colonies").objectStore("colonies").get(saveKey);
        request.onsuccess=()=>resolve(request.result);
        request.onerror=()=>resolve(undefined);
      } catch {resolve(undefined);}
    });
    if(data!==undefined) {
      const restored=decode(data);
      if(restored) return restored;
    }
  }
  try {
    return decode(JSON.parse(localStorage.getItem(saveKey)??"null"));
  } catch {return undefined;}
}

export function storeSave(db: IDBDatabase | undefined, state: Colony): Promise<string> {
  const saveFallback=()=>{
    try {
      localStorage.setItem(saveKey,JSON.stringify(state));
      return "Saved in browser storage";
    } catch {return "Autosave unavailable. Export to keep your progress.";}
  };
  if(!db) return Promise.resolve(saveFallback());
  return new Promise(resolve=>{
    try {
      const tx=db.transaction("colonies","readwrite");
      tx.objectStore("colonies").put(state,saveKey);
      tx.oncomplete=()=>resolve("Saved on this device");
      tx.onabort=()=>resolve(saveFallback());
    } catch {resolve(saveFallback());}
  });
}

