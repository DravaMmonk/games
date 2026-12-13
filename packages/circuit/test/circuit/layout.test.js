import test from 'node:test'
import assert from 'node:assert/strict'
import { layoutAt, pipelineLayout, reflowLayout } from '../../core/board/layout.js'
const roleOf = (n) => n.type === 'in' ? 'source' : n.type === 'out' ? 'sink' : 'part'
const sizeOf = () => ({w:100,h:64})
const options = {roleOf,sizeOf,width:700,portY:(_id,key,side)=>side==='in'&&key==='b'?66:46}
const graph = {nodes:[{id:'in',type:'in'},{id:'a'},{id:'b'},{id:'c'},{id:'k'},{id:'out',type:'out'}],wires:[{from:'in',to:'a',port:'a'},{from:'a',to:'b',port:'a'},{from:'b',to:'c',port:'a'},{from:'k',to:'c',port:'b'},{from:'c',to:'out',port:'a'}]}
const blocks=[{id:'first',view:'ports',nodes:['a','b']},{id:'last',view:'ports',nodes:['c']}]
test('mode reflow retains the changed block anchor and never mutates stored coordinates',()=>{
 const before=pipelineLayout(graph,blocks,options), saved=structuredClone(graph)
 const hidden=pipelineLayout(graph,blocks.map(b=>b.id==='first'?{...b,view:'hidden'}:b),options)
 const after=reflowLayout(layoutAt(hidden,before.nodes,sizeOf),'first')
 assert.equal(after.units[0].x,before.units[0].x);assert.equal(after.units[0].y,before.units[0].y)
 assert.deepEqual(graph,saved)
})
