"""CPU diagnostic renders of production skinned geometry. These are not browser screenshots."""
import json,sys,os,math
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from numba import njit
source=sys.argv[1] if len(sys.argv)>1 else '/private/tmp/asterion-rig-review'
out=sys.argv[2] if len(sys.argv)>2 else 'artifacts/combat-v2/rig-review'
os.makedirs(out,exist_ok=True)
g=json.load(open(source+'/geometry.json'));faces=np.array(g['faces'],dtype=np.int32);uv=np.array(g['uvs'],dtype=np.float32)
poses=np.fromfile(source+'/poses.bin',dtype=np.float32).reshape((-1,g['count'],3))
size=512;textures=np.ones((len(g['materials']),size,size,3),dtype=np.float32);colors=[];emissive=[]
for i,mat in enumerate(g['materials']):
 colors.append(mat['color']);emissive.append(mat['emissive'])
 if mat['texture']:
  textures[i]=np.array(Image.open(source+'/'+mat['texture']).convert('RGB').resize((size,size)),dtype=np.float32)/255
colors=np.array(colors,dtype=np.float32);emissive=np.array(emissive)
@njit
def raster(projected,vertices,faces,uv,tex,colors,emissive,w,h,light):
 image=np.empty((h,w,3),dtype=np.uint8);image[:,:,:]=np.array([23,32,40],dtype=np.uint8);depth=np.ones((h,w),np.float32)*1e9
 for face in faces:
  i0,i1,i2,mi=face;a=projected[i0];b=projected[i1];c=projected[i2]
  area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  if abs(area)<.001:continue
  nx=np.cross(vertices[i1]-vertices[i0],vertices[i2]-vertices[i0]);length=np.sqrt(np.dot(nx,nx))
  shade=1.0 if emissive[mi] else .36+.64*max(0,np.dot(nx,light)/max(length,1e-10))
  for y in range(max(0,int(min(a[1],b[1],c[1]))),min(h-1,int(max(a[1],b[1],c[1])))+1):
   for x in range(max(0,int(min(a[0],b[0],c[0]))),min(w-1,int(max(a[0],b[0],c[0])))+1):
    u=((b[0]-x)*(c[1]-y)-(b[1]-y)*(c[0]-x))/area;v=((c[0]-x)*(a[1]-y)-(c[1]-y)*(a[0]-x))/area;t=1-u-v
    if u<0 or v<0 or t<0:continue
    z=u*a[2]+v*b[2]+t*c[2]
    if z>=depth[y,x]:continue
    depth[y,x]=z;tu=(uv[i0,0]*u+uv[i1,0]*v+uv[i2,0]*t)%1;tv=(uv[i0,1]*u+uv[i1,1]*v+uv[i2,1]*t)%1
    for k in range(3):image[y,x,k]=min(255,int(255*(tex[mi,int(tv*(tex.shape[1]-1)),int(tu*(tex.shape[2]-1)),k]**2.2*colors[mi,k]*shade)**(1/2.2)))
 return image
w,h=400,440
views=[('FRONT',0),('SIDE',math.pi/2),('REAR',math.pi)]
font=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',11)
def render(si,view):
 sample=g['samples'][si];v=poses[si];angle=view[1];right=np.array([math.cos(angle),0,-math.sin(angle)]);forward=np.array([-math.sin(angle),0,-math.cos(angle)]);center=np.array(sample['root']);center[1]=1.9 if sample['kind']=='attack' and sample['index']==10 else 1.4;scale=82 if sample['kind']=='attack' and sample['index']==10 else 110
 if sample['kind']=='stance' and sample['label']=='middle':center[1]=.9;scale=170
 rel=v-center
 p=np.column_stack((rel@right*scale+w/2,-rel[:,1]*scale+h/2,rel@forward));light=np.array([math.sin(angle)*.5,1,math.cos(angle)*.5]);light/=np.linalg.norm(light);light=light.astype(np.float32)
 image=Image.fromarray(raster(p,v,faces,uv,textures,colors,emissive,w,h,light));draw=ImageDraw.Draw(image)
 draw.text((9,8),view[0]+' / '+sample['phase'],fill='#a9dfe4',font=font);draw.text((9,25),f"{sample['time']:.3f}s   {sample['label']}",fill='#d1d9df',font=font)
 draw.line([(8,h-66),(w-8,h-66)],fill='#547079');draw.text((9,h-20),'OFFLINE RIG / NOT GAMEPLAY',fill='#9cabb5',font=font)
 return image
for index in sorted(set(s['index'] for s in g['samples'] if s['kind']=='attack')):
 samples=[i for i,s in enumerate(g['samples']) if s['kind']=='attack' and s['index']==index];sheet=Image.new('RGB',(w*len(samples),h*3))
 for row,view in enumerate(views):
  for col,si in enumerate(samples):sheet.paste(render(si,view),(col*w,row*h))
 sheet.save(f"{out}/{index+1:02d}-{g['samples'][samples[0]]['label']}.jpg",quality=87)
 print('rendered',index+1,flush=True)
for kind in ['guard','stance']:
 samples=[i for i,s in enumerate(g['samples']) if s['kind']==kind];sheet=Image.new('RGB',(w*len(samples),h*3))
 for row,view in enumerate(views):
  for col,si in enumerate(samples):sheet.paste(render(si,view),(col*w,row*h))
 sheet.save(f'{out}/{kind}s.jpg',quality=90)
json.dump({'notice':'Offline geometry diagnostic, not browser/gameplay capture','samples':len(g['samples']),'viewsPerTime':len(views),'views':len(g['samples'])*len(views)},open(out+'/manifest.json','w'),indent=2)
