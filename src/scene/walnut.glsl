   // Cylindrical coordinates follow the transported frame of each limb.
   // Grain and pores stay fixed to the wood when the visitor turns the tree.
   float wood=walnutAt(altitude);
   if(wood>0.){
    vec2 q=normalize(section);
    float path=a*24.+params.x*1.815;
    float curl=sin(path+q.x*3.)+.52*sin(2.6*path+q.y*2.);
    float grain=dot(q,vec2(13.,8.))+1.42*curl;
    float thread=.5+.5*sin(grain);
    float pores=.5+.5*cos(grain*2.4+sin(4.*path));
    float cut=.24+.27*thread+.18*pores+.13*sin(path*.72)+.21*(m-.3);
    vec3 bark=mix(vec3(.106,.041,.031),vec3(.61,.328,.172),clamp(cut,0.,1.));
    vec3 honey=vec3(1.,.67,.369);
    // Fine luminous seams separate the wood laminations.
    if(m>.85)bark=vec3(.63,.346,.171);
    if(m<.05)bark=mix(vec3(.35,.127,.057),vec3(.88,.508,.233),thread*.74);
    vec3 finished=bark*(.49+.81*key+.28*side+.19*thread);
    finished+=honey*(.14*f+.04*line+.19*rim+.16*strip+.09*amber);
    // Satin highlights pick up the sky as the trunk turns in the light.
    vec3 sky=year.x*vec3(1.,.76,.7)+year.y*vec3(.85,.99,.82)
            +year.z*vec3(1.,.81,.52)+year.w*vec3(.71,.85,1.);
    finished+=sky*(.22*strip+.4*amber)*(.61+caustic);
    float polish=.34+.24*thread+.32*strip;
    finished+=honey*(.075*pulse+.35*caustic*polish+.45*localFlare*(.56+pulse));
    if(m<.05||m>.85){
     float trace=1.-smoothstep(.01,.095,abs(fract(a-.22*time+.132*params.x)-.5));
     finished+=honey*(.12+.16*skim+.16*pulse+.52*trace+.42*caustic);
     finished+=sky*(.14*strip+.32*trace);
    }
    float edge=4.*wood*(1.-wood);
    col=mix(col,finished,wood)+edge*honey*(.49+.38*f);
    ice=mix(ice,vec3(.97,.45,.17),wood);
    warm=mix(warm,vec3(1.,.78,.48),wood);
    jewel=mix(jewel,vec3(.39,.17,.09),wood);
    orchid=mix(orchid,vec3(.85,.49,.21),wood);
   }
