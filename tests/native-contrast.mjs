import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
const theme=process.cwd(), section=process.env.LUCY_SECTION_VARIANTS_DIR;
assert(section,'Set LUCY_SECTION_VARIANTS_DIR to the owning native harness checkout.');
const {launchObsidian}=await import(resolve(section,'tests/obsidian-harness.mjs'));
process.env.OBSIDIAN_THEME_DIR=theme;process.chdir(section);
const {page,close}=await launchObsidian({files:{'Theme.md':'#### Generated heading\n\nInline `code`\n\n```js\n// Generated comment\nconst value = 1;\n```\n'}});
const results=[];
try{
 await page.evaluate(async()=>{const leaf=app.workspace.getLeaf();await leaf.openFile(app.vault.getFileByPath('Theme.md'));await leaf.setViewState({type:'markdown',state:{file:'Theme.md',mode:'preview'}})});
 await page.locator('.markdown-preview-view h4').waitFor({state:'visible'});
 for(const scheme of ['light','dark'])for(const accent of ['#7c5ce7','#2459a8']){
  await page.evaluate(({scheme,accent})=>{document.body.classList.remove('theme-light','theme-dark');document.body.classList.add('theme-'+scheme);document.body.style.setProperty('--color-accent',accent);app.workspace.trigger('css-change')},{scheme,accent});
  const values=await page.evaluate(()=>{
   const pixel=c=>{const cv=document.createElement('canvas');cv.width=cv.height=1;const cx=cv.getContext('2d');cx.fillStyle=c;cx.fillRect(0,0,1,1);return [...cx.getImageData(0,0,1,1).data]};
   const lum=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
   const root=app.workspace.getLeavesOfType('markdown').find(l=>l.view.file?.path==='Theme.md').view.previewMode.renderer.sizerEl;
   return ['h4','p code','pre .token.comment'].map(selector=>{const el=root.querySelector(selector);if(!el)throw Error('Missing native token '+selector);let bg,node=el;while(node){bg=pixel(getComputedStyle(node).backgroundColor);if(bg[3])break;node=node.parentElement}const fg=pixel(getComputedStyle(el).color),a=lum(fg),b=lum(bg);return {selector,foreground:fg,background:bg,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}});
  });
  for(const v of values)assert(v.contrast>=4.5,`${scheme} ${accent} ${v.selector}: ${v.contrast}`);
  results.push({scheme,accent,values});
 }
 const artifacts={};for(const file of ['theme.css','manifest.json'])artifacts[file]=createHash('sha256').update(await readFile(resolve(theme,file))).digest('hex');
 const evidence={obsidian:process.env.OBSIDIAN_ASAR,artifacts,results};
 if(process.env.LUCY_TEST_OUTPUT){await mkdir(process.env.LUCY_TEST_OUTPUT,{recursive:true});await writeFile(resolve(process.env.LUCY_TEST_OUTPUT,'native-contrast.json'),JSON.stringify(evidence,null,2))}console.log(JSON.stringify(evidence,null,2));
}finally{await close()}
