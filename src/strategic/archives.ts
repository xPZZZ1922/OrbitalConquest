import {parseSave,SAVE_KEY,storeImportedSave} from "./save.ts";

const prefix=SAVE_KEY+".history.";
type Store=Pick<Storage,"getItem"|"setItem">;
export function historyList(store:Store){
  return Array.from({length:6},(_,i)=>{
    const key=prefix+i,raw=store.getItem(key);
    if(!raw)return;
    try{
      const {date,save}=JSON.parse(raw);
      const data=parseSave(save);
      if(!data||!Number.isFinite(date))return;
      return {key,date,save,data};
    }catch{return;}
  }).filter(v=>!!v).sort((a,b)=>b.date-a.date);
}
export function archive(store:Store,save:string,date=Date.now()){
  if(!parseSave(save))return false;
  try{
    const list=historyList(store);
    const key=Array.from({length:6},(_,i)=>prefix+i).find(k=>!list.some(e=>e.key===k))??list.at(-1)!.key;
    store.setItem(key,JSON.stringify({date,save}));
    return true;
  }catch{return false;}
}
export function rewind(save:string){
  try{
    if(!storeImportedSave(localStorage,save))return false;
    sessionStorage.setItem(SAVE_KEY+".paused","1");
    location.reload();return true;
  }catch{return false;}
}