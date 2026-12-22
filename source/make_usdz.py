# Convert the same native glTF geometry to a self-contained uncompressed USDZ.
import struct,json,zipfile,math,io,re
from pathlib import Path
src=Path('snowglobe.glb').read_bytes();n=struct.unpack_from('<I',src,12)[0];j=json.loads(src[20:20+n]);binOff=28+n
def access(i):
 a=j['accessors'][i];b=j['bufferViews'][a['bufferView']];off=binOff+b.get('byteOffset',0)+a.get('byteOffset',0);N={'SCALAR':1,'VEC3':3}[a['type']];typ={5126:'f',5123:'H',5125:'I',5121:'B'}[a['componentType']];d=struct.calcsize(typ)*N
 return [struct.unpack_from('<'+typ*N,src,off+k*b.get('byteStride',d)) for k in range(a['count'])]
def ff(v):return f'{v:.5f}'
def tup(v):return '('+', '.join(ff(x) for x in v)+')'
out=io.StringIO();w=out.write
w('#usda 1.0\n(\n    defaultPrim = "SnowGlobe"\n    metersPerUnit = 1\n    upAxis = "Y"\n)\ndef Xform "SnowGlobe" {\n')
w(' def Scope "Materials" {\n')
for i,m in enumerate(j['materials']):
 p=m.get('pbrMetallicRoughness',{});c=p.get('baseColorFactor',[1,1,1,1])[:3];es=m.get('extensions',{}).get('KHR_materials_emissive_strength',{}).get('emissiveStrength',1);em=[x*es for x in m.get('emissiveFactor',[0,0,0])]
 w(f'  def Material "M{i}" {{\n   token outputs:surface.connect = </SnowGlobe/Materials/M{i}/Surface.outputs:surface>\n   def Shader "Surface" {{\n    uniform token info:id = "UsdPreviewSurface"\n    color3f inputs:diffuseColor = {tup(c)}\n    color3f inputs:emissiveColor = {tup(em)}\n    float inputs:metallic = {p.get("metallicFactor",0)}\n    float inputs:roughness = {p.get("roughnessFactor",.65)}\n    token outputs:surface\n   }}\n  }}\n')
w(' }\n')
for mi,m in enumerate(j['meshes']):
 for k,p in enumerate(m['primitives']):
  x=access(p['attributes']['POSITION']);norm=access(p['attributes']['NORMAL']);idx=[a[0] for a in access(p['indices'])]
  name=f'Part_{mi}_{k}';w(f' def Mesh "{name}" (\n  prepend apiSchemas = ["MaterialBindingAPI"]\n ) {{\n  uniform token subdivisionScheme = "none"\n  bool doubleSided = true\n')
  w('  point3f[] points = ['+', '.join(tup((a*.07,(b+1.23)*.07,c*.07)) for a,b,c in x)+']\n')
  w('  normal3f[] normals = ['+', '.join(tup(v) for v in norm)+'] ( interpolation = "vertex" )\n')
  w('  int[] faceVertexCounts = ['+ ','.join(['3']*(len(idx)//3))+']\n  int[] faceVertexIndices = ['+','.join(map(str,idx))+']\n')
  w(f'  rel material:binding = </SnowGlobe/Materials/M{p["material"]}>\n }}\n')
w('}\n')
data=out.getvalue().encode();name='SnowGlobe.usda';zi=zipfile.ZipInfo(name);zi.compress_type=zipfile.ZIP_STORED
# The payload begins on a 64-byte boundary, as required by the USDZ specification.
pad=(-30-len(name)-4)%64;zi.extra=struct.pack('<HH',0xcafe,pad)+bytes(pad)
with zipfile.ZipFile('snowglobe.usdz','w',compression=zipfile.ZIP_STORED) as z:z.writestr(zi,data)
with zipfile.ZipFile('snowglobe.usdz') as z:
 q=z.infolist()[0];assert (q.header_offset+30+len(q.filename)+len(q.extra))%64==0;assert z.testzip() is None
print('USDZ',Path('snowglobe.usdz').stat().st_size)
