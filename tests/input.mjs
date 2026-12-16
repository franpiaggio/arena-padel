import assert from 'node:assert/strict'
import {match,onlineMatch,press,exchange,receive,takeOnlineShot,rush,canSuper,positions,motion,tick,inReach} from '../game/engine.js'

for (const singles of [false,true]) for(const assist of [false,true]) {
  for (const kind of ['drive','lob','rush']) {
    const g=onlineMatch(false,[assist,false],singles)
    const other=onlineMatch(true,[false,false],singles)
    press(g,0,false,0,.6)
    assert(!takeOnlineShot(g,0))
    assert(receive(other,exchange(g)))
    // The returner cannot volley an incoming serve, regardless of proximity.
    const p=other.players[0]
    Object.assign(other.ball,{x:p.x,y:p.y+.2,z:1.2,vy:27})
    press(other,0)
    assert(!takeOnlineShot(other,0))
    other.ball.bounces=1
    other.ball.serve=false
    assert(inReach(other,0))
    if(kind==='rush'){
      p.energy=100
      assert(canSuper(other,p))
      assert(rush(other,0,-1,0))
    } else press(other,0,kind==='lob',-.7,.8)
    const before=other.t
    assert(takeOnlineShot(other,0))
    assert.equal(other.t,before)
    assert(!takeOnlineShot(other,0),'no duplicate')
    const packet=exchange(other)
    if(kind!=='drive')assert.equal(packet.style,kind)
    assert(receive(g,packet))
    assert.equal(g.receiver,0)
    assert(!receive(g,packet))
  }
  const g=onlineMatch(true,[assist,false],singles)
  g.phase='play'
  g.receiver=0
  const p=g.players[0]
  Object.assign(g.ball,{x:p.x,y:p.y-1.8,z:1.2,vx:0,vy:9,vz:1,serve:false})
  press(g,0)
  assert(!takeOnlineShot(g,0))
  assert(p.tap>0)
  for(let i=0;i<50 && g.receiver===0;i++)tick(g,1/120)
  assert.equal(g.receiver,1,'early shot kept its contact buffer')
  const solo=match('solo',1,[assist,false],false,singles)
  assert(!takeOnlineShot(solo,0))
  assert(positions(g).concat(motion(g)).every(Number.isFinite))
}
console.log('Online contact in the input event, single delivery, early swings, service and timing OK.')
