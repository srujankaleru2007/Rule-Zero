import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
export default defineConfig({ plugins: [react(),{
  name:'visual-lab-capture',
  configureServer(server) {
    server.middlewares.use('/__visual-lab/capture',async(req,res)=>{
      if(req.method!=='POST') {res.statusCode=405;res.end();return;}
      const requested=req.headers['x-visual-stage'];
      const stage=requested==='before'?'before':requested==='river'?'river':'after';
      const fps=Number(req.headers['x-visual-fps']);
      const chunks:Buffer[]=[];let size=0;
      for await(const chunk of req) {
        size+=chunk.length;
        if(size>16*1024*1024) {res.statusCode=413;res.end();return;}
        chunks.push(Buffer.from(chunk));
      }
      const png=Buffer.concat(chunks);
      if(png.length<8 || png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a' || !Number.isFinite(fps)) {
        res.statusCode=400;res.end();return;
      }
      const dir=resolve('artifacts/visual');await mkdir(dir,{recursive:true});
      await writeFile(resolve(dir,'muspelheim-'+stage+'.png'),png);
      await writeFile(resolve(dir,'muspelheim-'+stage+'.json'),JSON.stringify({fps,stage,seed:82411},null,2));
      res.end('Saved');
    });
  }
}], server: { proxy: { '/api': 'http://localhost:3001' } } });
