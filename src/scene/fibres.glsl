 // Limit this pass to the fibres on the roots, branches and spiral.
 // The outer light tracks, floating dust and flowers retain the room light.
 if(woodline>0.){
  bool limb=k>=0.&&t<.9;
  bool rootWire=k== -2.&&(t>0.||position.y>0.);
  bool ribbon=k== -3.||k== -5.;
  if(limb||rootWire||ribbon){
   float wood=walnutAt(p.y);
   if(limb)wood*=1.-smoothstep(.77,.9,t);
   float goldThread=smoothstep(.02,.21,hue.r-hue.b);
   float power=max(hue.r,max(hue.g,hue.b));
   vec3 chestnut=mix(vec3(.29,.117,.048),vec3(.94,.59,.274),goldThread);
   if(ribbon)chestnut=mix(vec3(.7,.34,.156),vec3(1.,.82,.51),goldThread);
   if(info.z<0.)chestnut=vec3(.92,.53,.235);
   vec3 woodInk=mix(chestnut,vec3(1.,.76,.46),clamp(wave*.8+.58*hit,0.,1.));
   base=mix(base,woodInk*power,wood);
  }
 }
