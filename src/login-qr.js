// QR Model 2, version 5-L, byte mode, mask 0. The login deep link is ASCII
// and fits in its 106-byte capacity. No external QR service sees the token.
export function loginQrMatrix(text) {
 const bytes=Buffer.from(text,'utf8');
 if(bytes.length>106)throw Error('QR payload too long');
 const bits=[];const add=(value,count)=>{for(let i=count-1;i>=0;i--)bits.push((value>>>i)&1);};
 add(4,4);add(bytes.length,8);for(const b of bytes)add(b,8);
 add(0,Math.min(4,864-bits.length));while(bits.length%8)bits.push(0);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((n,b)=>n*2+b,0));
 for(let i=0;data.length<108;i++)data.push(i%2?17:236);
 const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);z^=((y>>>i)&1)*x;}return z;};
 const degree=26,div=new Array(degree).fill(0);div[degree-1]=1;
 let root=1;for(let i=0;i<degree;i++){for(let j=0;j<degree;j++){div[j]=mul(div[j],root);if(j+1<degree)div[j]^=div[j+1];}root=mul(root,2);}
 const ecc=new Array(degree).fill(0);for(const b of data){const factor=b^ecc.shift();ecc.push(0);for(let i=0;i<degree;i++)ecc[i]^=mul(div[i],factor);}
 const code=data.concat(ecc),n=37,m=Array.from({length:n},()=>Array(n).fill(null));
 const set=(x,y,v)=>{if(x>=0&&y>=0&&x<n&&y<n)m[y][x]=Number(v);};
 for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
 for(const [cx,cy] of [[3,3],[n-4,3],[3,n-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4);}
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(30+dx,30+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
 const fmt=0x77c4,bit=i=>(fmt>>>i)&1; // L / mask 0, BCH and XOR applied
 for(let i=0;i<=5;i++)set(8,i,bit(i));set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));for(let i=9;i<15;i++)set(14-i,8,bit(i));
 for(let i=0;i<8;i++)set(n-1-i,8,bit(i));for(let i=8;i<15;i++)set(8,n-15+i,bit(i));set(8,n-8,1);
 let k=0;for(let right=n-1;right>=1;right-=2){if(right===6)right=5;for(let v=0;v<n;v++){const y=((right+1)&2)===0?n-1-v:v;for(let j=0;j<2;j++){const x=right-j;if(m[y][x]!==null)continue;const b=k<code.length*8?(code[k>>>3]>>>(7-(k&7)))&1:0;k++;set(x,y,b^Number((x+y)%2===0));}}}
 return m.map(row=>row.join(''));
}
