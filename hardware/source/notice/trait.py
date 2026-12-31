# ajoute les traits noirs facon notice : contours entre pieces + aretes vives
import sys,numpy as np
from PIL import Image,ImageFilter
def trait(p,seuil=.62):
    im=Image.open(p+'.png').convert('RGBA'); w,h=im.size
    a=np.asarray(Image.open(p+'_id.png').convert('RGBA')).astype('int16'); n=np.asarray(Image.open(p+'_no.png').convert('RGB')).astype('float32')/127.5-1
    def d(x,f): 
        o=np.zeros(x.shape[:2],'float32'); u=f(x[:-1],x[1:]); o[:-1]=np.maximum(o[:-1],u); o[1:]=np.maximum(o[1:],u); u=f(x[:,:-1],x[:,1:]); o[:,:-1]=np.maximum(o[:,:-1],u); o[:,1:]=np.maximum(o[:,1:],u); return o
    ob=d(a,lambda p,q:(np.abs(p-q).sum(-1)>6).astype('float32')); fond=a[...,3]<128; b0=d(fond[...,None],lambda p,q:(p!=q)[...,0].astype('float32'))
    ar=d(n,lambda p,q:np.linalg.norm(p-q,axis=-1)); ar=np.clip((ar-seuil*.55)/(seuil*.6),0,1)
    fl=(a[...,:3].min(-1)>=254)&~fond; fl=np.asarray(Image.fromarray((fl*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)))>0; b0=np.where(fl,b0*.45,b0); ob=np.where(fl,ob*.22,ob); ar=np.where(fl,0,ar)
    den=np.asarray(Image.fromarray((ar*255).astype('uint8')).filter(ImageFilter.BoxBlur(9))).astype('float32')/255; ar=ar*np.clip(1.25-den*2.6,.22,1)
    fort=np.maximum(ob,b0); ff=np.asarray(Image.fromarray((fort*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)).resize((w,h),Image.BOX)).astype('float32')/255
    fa=np.asarray(Image.fromarray((ar*255).astype('uint8')).resize((w,h),Image.BOX)).astype('float32')/255*.75
    k=np.maximum(ff*.95,fa)[...,None]; bg=Image.new('RGBA',(w,h),'white'); bg.alpha_composite(im); x=np.asarray(bg.convert('RGB')).astype('float32')
    return Image.fromarray(np.clip(x*(1-k)+np.array([22,24,28])*k,0,255).astype('uint8'))
if __name__=='__main__':
    for p in sys.argv[1:]: trait(p).save(p+'_t.png')
