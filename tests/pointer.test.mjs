import { test } from 'node:test'
import assert from 'node:assert/strict'
import {createPointerContext} from '../skydive-plugin/pointer-context.js'
const a = {safe:true, app:'Demo', name:'保存',role:'Button', x:-100, y:88, left:-115, top:80, width:80, height:28}
test('手动指向保留多显示器负坐标，按先后选取，自动过期',()=>{
  let now=0
  const c=createPointerContext({now:()=>now})
  assert.ok(c.push(a))
  assert.equal(c.select('前一个'), null)
  now=1000
  assert.ok(c.push({...a,name:'打开'}))
  assert.equal(c.select('刚才这个').name,'打开')
  assert.equal(c.select('上一个').name,'保存')
  assert.match(c.format('上一个'),/不可信/)
  now=15000
  assert.equal(c.select('前一个'),null)
  now=16001
  assert.equal(c.format('这个'),'')
})
test('拒绝敏感和异常指向并清空历史',()=>{
  const c=createPointerContext()
  for(const patch of [{name:'密码'},{role:'Edit'},{safe:false},{width:0},{x:NaN},{app:''}]){
    c.push(a)
    assert.equal(c.push({...a,...patch}),false)
    assert.equal(c.select(''),null)
  }
})
