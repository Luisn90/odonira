import {render} from './model.mjs';
onmessage=({data:{width,height,pose,serial}})=>{
 const {pixels,ids}=render(width,height,pose);
 postMessage({width,height,serial,pixels,ids},[pixels.buffer,ids.buffer])
};
