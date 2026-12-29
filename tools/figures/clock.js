let now=1000,q=[];performance.now=()=>now;window.requestAnimationFrame=f=>q.push(f);
window.tick=ms=>{now+=ms;const a=q;q=[];for(const f of a)f(now)};
