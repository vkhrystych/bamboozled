# joins shots/m_* into two sheets
from PIL import Image
for t,h in (('p',900),('l',420)):
  a=[Image.open(f'shots/m_{t}_{n}.png').convert('RGB') for n in ('title','recs','how','play','run','dash','dead','pause','win')]; a=[i.resize((i.width*h//i.height,h)) for i in a]; w=a[0].width+8; c=9 if t=='p' else 2; S=Image.new('RGB',(w*c,(h+8)*-(-len(a)//c)))
  for i,x in enumerate(a): S.paste(x,(i%c*w,i//c*(h+8)))
  S.save(f'shots/M_{t}.png')
