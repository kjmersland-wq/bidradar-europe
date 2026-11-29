def lum(h):
    h=h.lstrip('#'); r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    f=lambda c: c/12.92 if c<=0.03928 else ((c+0.055)/1.055)**2.4
    return .2126*f(r)+.7152*f(g)+.0722*f(b)
def cr(a,b):
    la,lb=sorted([lum(a),lum(b)],reverse=True); return (la+.05)/(lb+.05)
L=dict(bg='#F6F8FC',surface='#FFFFFF',text='#0B1B3A',text2='#4A5878',muted='#5B6985',primary='#0A1F44',blue='#2B6BE6',blueText='#1F55C4',cyanText='#0E7C90',success='#0F7B45',warn='#8A5A00',danger='#C0283A',onBlue='#FFFFFF')
D=dict(bg='#061431',surface='#0C1A38',raised='#132447',text='#E8EEFB',text2='#A9B8D8',muted='#93A3C6',blue='#6EA2FF',cyan='#5ED6EA',success='#4CD08B',warn='#F2B84B',danger='#FF7A86',onBlue='#061431')
pairs=[('light text on bg',L['text'],L['bg']),('light text on surface',L['text'],L['surface']),('light secondary on surface',L['text2'],L['surface']),('light muted on surface',L['muted'],L['surface']),('light link blue on surface',L['blueText'],L['surface']),('light cyan text on surface',L['cyanText'],L['surface']),('light success on surface',L['success'],L['surface']),('light warning on surface',L['warn'],L['surface']),('light danger on surface',L['danger'],L['surface']),('white on primary button blue 2B6BE6','#FFFFFF',L['blue']),('white on navy','#FFFFFF',L['primary']),
('dark text on bg',D['text'],D['bg']),('dark text on surface',D['text'],D['surface']),('dark secondary on surface',D['text2'],D['surface']),('dark muted on surface',D['muted'],D['surface']),('dark link blue on surface',D['blue'],D['surface']),('dark cyan on surface',D['cyan'],D['surface']),('dark success on surface',D['success'],D['surface']),('dark warning on surface',D['warn'],D['surface']),('dark danger on surface',D['danger'],D['surface']),('dark text on raised',D['text'],D['raised']),('navy text on dark-mode blue button 6EA2FF',D['onBlue'],D['blue'])]
for n,a,b in pairs: print(f'{cr(a,b):5.2f}  {n}')
