import{a7 as o}from"./index-wQyma7XH.js";import"./clipPlaneFragmentDeclaration-DofZqR3-.js";import"./effects-DniWHk6h.js";import"./passPostProcess-oLXJBJ7d.js";import"./hdr-B0WGkQGa.js";import"./abstractEngine.cubeTexture-CNSLds54.js";import"./environmentTextureTools-CEy4k32G.js";import"./dumpTools-CjHYp4ad.js";import"./workerPool-CfMXSLnf.js";import"./loading-C34w-piR.js";import"./helperFunctions-CVJ-A9e_.js";const e="colorPixelShader",r=`#if defined(VERTEXCOLOR) || defined(INSTANCESCOLOR) && defined(INSTANCES)
#define VERTEXCOLOR
varying vec4 vColor;
#else
uniform vec4 color;
#endif
#include<clipPlaneFragmentDeclaration>
#include<fogFragmentDeclaration>
#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void) {
#define CUSTOM_FRAGMENT_MAIN_BEGIN
#include<clipPlaneFragment>
#if defined(VERTEXCOLOR) || defined(INSTANCESCOLOR) && defined(INSTANCES)
gl_FragColor=vColor;
#else
gl_FragColor=color;
#endif
#include<fogFragment>(color,gl_FragColor)
#define CUSTOM_FRAGMENT_MAIN_END
}`;o.ShadersStore[e]||(o.ShadersStore[e]=r);const N={name:e,shader:r};export{N as colorPixelShader};
