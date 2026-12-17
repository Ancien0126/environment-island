import {localGuideLine} from './guide-reading';

const PAGE_LENGTH=110;
type ComparisonPhoto={
 mode:'pair'|'single'|'none';
 single?:{file:string;title:string};
 before?:{file:string;title:string};
 after?:{file:string;title:string};
};
function paginate(text:string){
 const sentences=text.match(/[^。！？!?；;\n]+[。！？!?；;\n]*/gu)??[text];
 const pages:string[]=[];
 let current='';
 for(const sentence of sentences){
  const parts=Array.from(sentence.trim());
  while(parts.length){
   if(current&&current.length+parts.length>PAGE_LENGTH){pages.push(current);current=''}
   current+=parts.splice(0,PAGE_LENGTH).join('');
  }
 }
 if(current)pages.push(current);
 return pages;
}

export function bindGuideDialogue(dialog:HTMLDialogElement,onTalking:(talking:boolean)=>void){
 const title=dialog.querySelector('#guide-title')!;
 const aiStatus=dialog.querySelector<HTMLElement>('#guide-ai-status')!;
 const imagery=dialog.querySelector<HTMLElement>('#guide-imagery')!;
 const singleImage=dialog.querySelector<HTMLImageElement>('#guide-image-single')!;
 const imagePair=dialog.querySelector<HTMLElement>('.guide-image-pair')!;
 const beforeImage=dialog.querySelector<HTMLImageElement>('#guide-image-before')!;
 const afterImage=dialog.querySelector<HTMLImageElement>('#guide-image-after')!;
 const yearReading=dialog.querySelector<HTMLElement>('.guide-years')!;
 const line=dialog.querySelector('#guide-line')!;
 const announcer=dialog.querySelector('#guide-announcement')!;
 const count=dialog.querySelector('#guide-page')!;
 const next=dialog.querySelector<HTMLButtonElement>('#guide-next')!;
 const close=dialog.querySelector<HTMLButtonElement>('#guide-close')!;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let request:AbortController|undefined;
 let pages:string[]=[],index=0,reveal:number|undefined;

 function stopWriting(){
  if(reveal!==undefined){window.clearInterval(reveal);reveal=undefined}
 }
 function completePage(){
  stopWriting();
  line.textContent=pages[index];
  announcer.textContent=pages[index];
  next.setAttribute('aria-label',index===pages.length-1?'结束讲解':'下一段');
 }
 function showComparison(photo?:ComparisonPhoto){
  const mode=photo?.mode??'none';
  imagery.hidden=mode==='none';
  singleImage.hidden=mode!=='single';
  imagePair.hidden=mode!=='pair';
  for(const image of [singleImage,beforeImage,afterImage]){image.removeAttribute('src');image.removeAttribute('alt')}
  if(mode==='single'&&photo?.single){
   singleImage.src=import.meta.env.BASE_URL+'images/governance/'+photo.single.file;
   singleImage.alt=photo.single.title;
  }else if(mode==='pair'&&photo?.before&&photo.after){
   beforeImage.src=import.meta.env.BASE_URL+'images/governance/'+photo.before.file;
   beforeImage.alt=photo.before.title;
   afterImage.src=import.meta.env.BASE_URL+'images/governance/'+photo.after.file;
   afterImage.alt=photo.after.title;
  }else imagery.hidden=true;
 }
 function showPage(){
  count.textContent=pages.length>1?(index+1)+' / '+pages.length:'';
  if(reduced.matches){completePage();return}
  line.textContent='';
  const glyphs=Array.from(pages[index]);
  let visible=0;
  next.setAttribute('aria-label','显示完整段落');
  onTalking(true);
  reveal=window.setInterval(()=>{
   visible+=2;
   if(visible>=glyphs.length){completePage();return}
   line.textContent=glyphs.slice(0,visible).join('');
  },30);
 }
 function present(label:string,text:string,photo?:ComparisonPhoto){
  title.textContent=label;
  aiStatus.hidden=true;
  showComparison(photo);
  yearReading.hidden=false;
  line.textContent='';announcer.textContent='';count.textContent='';
  pages=paginate(text);index=0;next.disabled=false;
  if(!dialog.open)dialog.showModal();
  onTalking(true);showPage();next.focus();
 }
 function advance(){
  if(!pages.length)return;
  if(reveal!==undefined){completePage();return}
  index+=1;
  if(index===pages.length)dialog.close();
  else showPage();
 }
 next.onclick=advance;
 close.onclick=()=>dialog.close();
 line.addEventListener('click',advance);
 dialog.addEventListener('keydown',event=>{
  if(event.repeat||event.target===next||event.target===close)return;
  if(event.key===' '||event.key==='Enter'){event.preventDefault();advance()}
 });
 dialog.addEventListener('close',()=>{
  // A rapid reopen may happen before the previous close event is delivered.
  if(dialog.open)return;
  request?.abort();stopWriting();
  onTalking(false);
 });
 return {
  close(){if(dialog.open)dialog.close();request?.abort();stopWriting();onTalking(false)},
  async open(id:string,label:string,year:number,photo?:ComparisonPhoto){
   if(dialog.open)return;
   request?.abort();
   stopWriting();
   const pending=new AbortController();
   request=pending;
   title.textContent=label;
   aiStatus.hidden=true;
   showComparison(photo);
   yearReading.hidden=false;
   line.textContent='让我瞧瞧这儿有什么变化…';
   announcer.textContent=line.textContent;
   count.textContent='';
   pages=[];index=0;next.disabled=true;
   dialog.showModal();
   onTalking(true);
   let text='';
   try{
    const signal=AbortSignal.any([pending.signal,AbortSignal.timeout(7000)]);
    const response=await fetch(import.meta.env.BASE_URL+'api/guide?'+new URLSearchParams({id,year:String(year)}),{method:'POST',signal});
    if(response.ok){
     const result: {line?:string;ai?:boolean}=await response.json();
     if(result.line?.trim()){
      text=result.line.trim();
      aiStatus.hidden=!result.ai;
     }
    }
   }catch{/* Static builds use the island's bundled data. */}
   if(!text&&!pending.signal.aborted)text=await localGuideLine(id,year,pending.signal);
   if(request!==pending||pending.signal.aborted||!dialog.open)return;
   pages=paginate(text);
   next.disabled=false;showPage();next.focus();
  },
  conclusion(text:string){
   if(dialog.open)return;
   request?.abort();stopWriting();
   present('我们把小岛都逛遍啦！',text);
  },
 };
}
