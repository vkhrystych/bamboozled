# contact sheet of film/<dir>: python3 tools/strip.py <dir> <columns>
import sys,glob
from PIL import Image,ImageDraw
F=sorted(glob.glob(f'film/{sys.argv[1]}/*.jpg'));c=int(sys.argv[2]);w=2400//c;h=w*9//16;S=Image.new('RGB',(c*w,-(-len(F)//c)*h))
for i,f in enumerate(F):
  im=Image.open(f).resize((w,h));ImageDraw.Draw(im).text((4,h-16),f'{int(f[-9:-4])/60:.2f}',fill='yellow');S.paste(im,(i%c*w,i//c*h))
S.save(f'film/{sys.argv[1]}.jpg')
