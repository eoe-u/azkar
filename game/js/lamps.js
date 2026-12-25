// Every street lamp in the town lights walls, cars and people, yet only four are worked out per pixel:
// the lamps stand on a regular grid, so the shader can find the nearest ones by itself.
import * as THREE from 'three';
const C = THREE.ShaderChunk, K = 'lights_fragment_begin', A = 'getPointLightInfo( pointLight, geometryPosition, directLight );', E = '#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )';
if (C[K].includes(A) && C[K].includes(E)) {
  C[K] = C[K].replace('PointLight pointLight;', `PointLight pointLight;
	vec3 lmW = cameraPosition + transpose( mat3( viewMatrix ) ) * geometryPosition; bool lmT = abs( lmW.x ) < 322. && lmW.z > -245. && lmW.z < 256.;`).replace(A, A + `
		#if UNROLLED_LOOP_INDEX == 0
		if ( lmT ) { directLight.color = vec3( 0. ); directLight.visible = false; }
		#endif`).replace(E, `#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	if ( lmT && pointLights[ 0 ].color.r > .01 && lmW.y < 13. ) {
		vec2 lmB = ( floor( lmW.xz / 76. ) + .5 ) * 76., lmL = lmW.xz - lmB, lmS = vec2( lmL.x < 0. ? -1. : 1., lmL.y < 0. ? -1. : 1. ), lmH; bool lmV = abs( lmL.y ) > abs( lmL.x );
		for ( int k = 0; k < 4; k ++ ) {
			if ( k == 0 ) lmH = lmB + lmS * vec2( 14., 30.9 ); else if ( k == 1 ) lmH = lmB + lmS * vec2( 30.9, 14. ); else if ( k == 2 ) lmH = lmB + lmS * ( lmV ? vec2( 14., 45.1 ) : vec2( 45.1, 14. ) ); else lmH = vec2( floor( ( lmW.x + 298. ) / 30. ) * 30. - 283., 235.3 );
			if ( k < 3 ? abs( lmH.x ) > 303. || abs( lmH.y ) > 227. : lmW.z < 216. || abs( lmH.x ) > 300. ) continue;
			vec3 lmD = vec3( lmH.x, 6., lmH.y ) - lmW; float lmQ = dot( lmD, lmD ); if ( lmQ > 420. ) continue; lmD /= sqrt( lmQ ); float lmA = 1. - lmQ * lmQ / 176400.;
			directLight.direction = normalize( ( viewMatrix * vec4( lmD, 0. ) ).xyz ); directLight.color = pointLights[ 0 ].color * lmA * lmA / max( lmQ, 1.2 ) * mix( .1, 1., smoothstep( .02, .7, lmD.y ) ) * 2.3; directLight.visible = true;
			RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		}
	}
#endif
` + E);
} else console.warn('street lamp lighting is not available with this three.js build');
