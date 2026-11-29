t=open('/home/claude/ggum-race/app.template.html',encoding='utf-8').read()
m=open('/home/claude/ggum-race/matter.min.js',encoding='utf-8').read()
p=open('/home/claude/ggum-race/physics.js',encoding='utf-8').read()
assert '</script' not in m and '</script' not in p
t=t.replace('/*__MATTER__*/',m).replace('/*__PHYSICS__*/',p)
t=t.replace('/*__KK_HEAD__*/',open('/home/claude/ggum-race/assets/head.b64').read()).replace('/*__KK_FULL__*/',open('/home/claude/ggum-race/assets/full.b64').read())
open('/home/claude/ggum-race/index.html','w',encoding='utf-8').write(t)
print(len(t))
