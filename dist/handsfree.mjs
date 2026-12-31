// The foreground consultation owns the microphone. Keep explicit stops separate
// from temporary suspension while the page or a non-clinical dialog is hidden.
export function handsFree({page,win,available,start,stop,running,quiet}){
 let wanted=true,suspended=false,wasQuiet=false,finished=false;
 function enter(){
  if(!wanted||finished||page.hidden||!available()||running())return;
  suspended=false;start(wasQuiet);wasQuiet=false
 }
 function suspend(){
  if(suspended)return;
  suspended=true;
  wasQuiet=quiet();
  if(running())stop()
 }
 function disable(){wanted=false;suspended=false;wasQuiet=false;stop()}
 function enable(){wanted=true;finished=false;enter()}
 function finish(){
  finished=true;wasQuiet=false;
  if(running())stop()
 }
 function newVisit(){finished=false;enter()}
 function failed(){wanted=false}
 page.addEventListener('visibilitychange',()=>page.hidden?suspend():enter());
 win.addEventListener('pagehide',suspend);
 win.addEventListener('pageshow',enter);
 return {enter,suspend,disable,enable,failed,finish,newVisit}
}
