import sys
from PIL import Image
out,cols,*n=sys.argv[1:];cols=int(cols);a=[Image.open(f'shots/{x}.png').convert('RGB') for x in n];w,h=a[0].size;r=-(-len(a)//cols);k=min(1,2000/(w*cols));w2,h2=int(w*k),int(h*k)
c=Image.new('RGB',(w2*cols,h2*r))
for i,x in enumerate(a):c.paste(x.resize((w2,h2)),(i%cols*w2,i//cols*h2))
c.save(f'shots/{out}.png')
