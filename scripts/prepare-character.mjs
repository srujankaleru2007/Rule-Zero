// Offline conversion for the supplied static GLB. Requires meshoptimizer.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as opt } from 'meshoptimizer';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Provide input and output GLB paths');
await opt.ready;
const file = readFileSync(input);
const jsonLength = file.readUInt32LE(12);
const doc = JSON.parse(file.subarray(20, 20 + jsonLength).toString());
const bin = file.subarray(28 + jsonLength);
const oldViews = doc.bufferViews, oldAccessors = doc.accessors;
const views = [], accessors = [], chunks = [];
let offset = 0;
function append(data, target) {
  const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const index = views.length;
  views.push({buffer: 0, byteOffset: offset, byteLength: bytes.length, ...(target ? {target} : {})});
  const pad = (4 - bytes.length % 4) % 4;
  chunks.push(bytes, Buffer.alloc(pad)); offset += bytes.length + pad;
  return index;
}
const sizes = {SCALAR:1, VEC2:2, VEC3:3, VEC4:4};
const constructors = {5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
function readAccessor(id) {
  const a = oldAccessors[id], v = oldViews[a.bufferView], Type = constructors[a.componentType];
  if (!Type) throw new Error('Unsupported accessor type');
  const n = sizes[a.type], stride = v.byteStride ?? n * Type.BYTES_PER_ELEMENT;
  const result = new Type(a.count * n), start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  for (let i=0; i<a.count; i++) {
    for (let k=0; k<n; k++) {
      const pos = start + i*stride + k*Type.BYTES_PER_ELEMENT;
      result[i*n+k] = Type === Float32Array ? bin.readFloatLE(pos) :
        Type === Uint16Array ? bin.readUInt16LE(pos) : bin.readUInt32LE(pos);
    }
  }
  return result;
}
let before = 0, after = 0;
for (const mesh of doc.meshes) for (const p of mesh.primitives) {
  const original = p.attributes;
  const pos = readAccessor(original.POSITION);
  const indices = Uint32Array.from(readAccessor(p.indices));
  before += indices.length/3;
  const [reduced] = opt.simplify(indices, pos, 3, Math.floor(indices.length*.13/3)*3, .012, ['Permissive']);
  after += reduced.length/3;
  const [remap, count] = opt.compactMesh(reduced);
  const attrs = {};
  for (const [name,id] of Object.entries(original)) {
    if (name === 'TEXCOORD_3') continue;
    const a = oldAccessors[id], n = sizes[a.type], data = readAccessor(id);
    const compact = new data.constructor(count*n);
    for(let i=0; i<remap.length; i++) if(remap[i] !== 0xffffffff)
      compact.set(data.subarray(i*n,i*n+n),remap[i]*n);
    const view = append(compact,34962);
    const entry = {bufferView:view,componentType:a.componentType,count,type:a.type};
    if(name==='POSITION') {
      entry.min = [Infinity,Infinity,Infinity]; entry.max = [-Infinity,-Infinity,-Infinity];
      for(let i=0;i<compact.length;i++) {const k=i%3; entry.min[k]=Math.min(entry.min[k],compact[i]); entry.max[k]=Math.max(entry.max[k],compact[i]);}
    }
    attrs[name]=accessors.push(entry)-1;
  }
  const compactIndices = count <= 65535 ? Uint16Array.from(reduced) : reduced;
  p.attributes=attrs;
  p.indices=accessors.push({bufferView:append(compactIndices,34963),componentType:count<=65535?5123:5125,count:reduced.length,type:'SCALAR'})-1;
}
for (const image of doc.images) {
  const v=oldViews[image.bufferView], start=v.byteOffset??0;
  image.bufferView=append(bin.subarray(start,start+v.byteLength));
}
doc.bufferViews=views; doc.accessors=accessors; doc.buffers=[{byteLength:offset}];
const json=Buffer.from(JSON.stringify(doc)), jsonPad=Buffer.alloc((4-json.length%4)%4,32);
const jsonChunk=Buffer.concat([json,jsonPad]), binary=Buffer.concat(chunks);
const header=Buffer.alloc(20); header.writeUInt32LE(0x46546c67,0); header.writeUInt32LE(2,4);
header.writeUInt32LE(28+jsonChunk.length+binary.length,8); header.writeUInt32LE(jsonChunk.length,12); header.writeUInt32LE(0x4e4f534a,16);
const bh=Buffer.alloc(8); bh.writeUInt32LE(binary.length,0); bh.writeUInt32LE(0x004e4942,4);
writeFileSync(output,Buffer.concat([header,jsonChunk,bh,binary]));
console.log({before,after,bytes:28+jsonChunk.length+binary.length});
