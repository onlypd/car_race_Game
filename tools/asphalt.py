"""Blender -b -P tools/asphalt.py: synthesize seamless 2K asphalt and tyre wear."""
import bpy,numpy as np
from pathlib import Path
N=2048
rng=np.random.default_rng(975)
def field(w,h):
    a=rng.normal(size=(h,w))
    x=np.arange(N)*w/N
    y=np.arange(N)*h/N
    i=x.astype(int);j=y.astype(int)
    b=a[:,i]*(1-x+i)+a[:,(i+1)%w]*(x-i)
    return (b[j].T*(1-y+j)+b[(j+1)%h].T*(y-j)).T
u=np.arange(N)/N
wear=np.exp(-((np.cos(2*np.pi*u)+.31)/.36)**2)
base=.39+.022*field(5,5)+.024*field(23,23)+.042*field(368,368)+.043*field(900,900)
base+=.055*field(N,N)+.016*field(320,8)-wear*(.046+.022*field(256,4))
data=np.ones((N,N,4),dtype=np.float32)
for k,t in enumerate([.984,1.,1.026]):data[:,:,k]=np.clip(base*t,.1,.9)
image=bpy.data.images.new('Aggregate',N,N,alpha=False)
image.pixels.foreach_set(data.ravel())
image.filepath_raw=str(Path(__file__).resolve().parents[1]/'public/circuits/asphalt.webp')
image.file_format='WEBP'
image.save()
