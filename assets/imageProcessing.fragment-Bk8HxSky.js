import{a7 as r}from"./index-wQyma7XH.js";import"./effects-DniWHk6h.js";import"./helperFunctions-CVJ-A9e_.js";import"./passPostProcess-oLXJBJ7d.js";import"./hdr-B0WGkQGa.js";import"./abstractEngine.cubeTexture-CNSLds54.js";import"./environmentTextureTools-CEy4k32G.js";import"./dumpTools-CjHYp4ad.js";import"./workerPool-CfMXSLnf.js";import"./loading-C34w-piR.js";const e="imageProcessingPixelShader",i=`varying vec2 vUV;uniform sampler2D textureSampler;
#include<imageProcessingDeclaration>
#include<helperFunctions>
#include<imageProcessingFunctions>
#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void)
{vec4 result=texture2D(textureSampler,vUV);result.rgb=max(result.rgb,vec3(0.));
#ifdef IMAGEPROCESSING
#ifndef FROMLINEARSPACE
result.rgb=toLinearSpace(result.rgb);
#endif
result=applyImageProcessing(result);
#else
#ifdef FROMLINEARSPACE
result=applyImageProcessing(result);
#endif
#endif
gl_FragColor=result;}`;r.ShadersStore[e]||(r.ShadersStore[e]=i);const u={name:e,shader:i};export{u as imageProcessingPixelShader};
