import sys,glob
from PIL import Image
d,o,*k=sys.argv[1:]; fs=[f"{d}/{int(x):02d}.jpg" for x in k]; ims=[Image.open(f).resize((1000,562)) for f in fs]
s=Image.new("RGB",(2010,572*((len(ims)+1)//2)),"black")
for i,m in enumerate(ims): s.paste(m,(1010*(i%2),572*(i//2)))
s.save(o,quality=88)
