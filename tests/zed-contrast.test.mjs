import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const themes=JSON.parse(readFileSync(new URL('../Zed/lucy.json',import.meta.url),'utf8')).themes;
function luminance(color){return [1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0)}
for(const theme of themes)test(`${theme.name} source tokens retain readable contrast`,()=>{const style=theme.style,bg=luminance(style['editor.background']);for(const [name,token] of Object.entries(style.syntax)){if(!token.color)continue;const fg=luminance(token.color),ratio=(Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05);assert(ratio>=4.5,`${name}: ${ratio}`)}});
