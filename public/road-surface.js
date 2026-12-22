// The seed block has baked wheel wear. Streamed streets derive the pair of
// contact paths from their lane widths and fade them through intersections.
const wheelWear = `
float osWidth = tw / (oneWay > 0.5 ? lanes : 2.0 * max(1.0, floor(lanes * 0.5)));
float osAcross = x - left;
float osOffset = abs(mod(osAcross, osWidth) - 0.5 * osWidth);
float osStraight = smoothstep(6.0, 14.0, min(y, Lg-y));
float osTracks = osStraight * step(0.0, min(osAcross, tw-osAcross))
  * (1.0 - smoothstep(0.07, 0.43, abs(osOffset - 0.78 + 0.065*sin(y*0.39))));
osTracks *= 1.0 - clamp(body * (white + yellow), 0.0, 1.0);
`;

export function finishRoad(material, streamed = false) {
  const prepare = material.onBeforeCompile;
  material.envMapIntensity = 0.55;
  material.onBeforeCompile = function (shader, renderer) {
    prepare.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
vec2 osPoint = ${streamed ? "vWXZ" : "vMapUv * 12.0"};
${streamed ? wheelWear : "float osTracks = 0.0;"}
// Rotate the binder variation off the base texture's repeat axes.
vec2 osUv = mat2(0.8, -0.6, 0.6, 0.8) * osPoint / 29.3;
float osBinder = texture2D(map, osUv).r;
float osGrain = clamp((osBinder - 0.075) * 5.0, -0.32, 0.32);
float osStone = 1.0 - smoothstep(0.14, 0.36, diffuseColor.r);
diffuseColor.rgb *= 1.0 + osStone * (osGrain - 0.19 * osTracks);
`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = mix(0.72, clamp(0.68 + osGrain * 0.55 - osTracks * 0.21, 0.39, 0.92), osStone);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
// Screen-space height gradient fades out as aggregate becomes subpixel.
float osDetail = 1.0 - smoothstep(0.03, 0.19, length(fwidth(osPoint)));
vec2 osSlope = vec2(dFdx(osBinder), dFdy(osBinder));
normal = normalize(normal - vec3(osSlope, 0.0) * osDetail * osStone * 1.4);`);
  };
  material.customProgramCacheKey = () => streamed ? "asphalt-street" : "asphalt-block";
  return material;
}
