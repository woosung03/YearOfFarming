# 알고리즘 카드 47개 — 수업 사이트 「Coding Art with Algorithms」

- 출처: https://class-coding-art-algorithm.vercel.app/ (p5.js, 카드 상세 = `/algorithm/<name 소문자-하이픈>`). 2026-12-03 사이트 JS 번들에서 카드 데이터(no·name·tags)를 그대로 옮김 — 설명은 사이트 문장 요약
- 쓰는 법: 월별 작품은 **주 알고리즘 1 + 보조 1**(사용자 승인 2026-12-03). 알고리즘이 손글씨 서술의 뜻을 시각화하고, 관람자 인터랙션이 알고리즘 변수를 직접 움직인다(장식 금지). 작품 카드에 "알고리즘 · <name>" 한 줄(`design-ui`)
- 공용 구현(배치 2 계약 7fc138b): Perlin/Simplex·fBm·Curl = `src/algo/noise.js` `createNoise(seed)` · Poisson Disk = `src/algo/poisson.js` `PoissonSampler` — 작품은 import해서 쓰고 고치지 않음(부족하면 보고란에 제안)
- p5.js 2D 예제를 Three.js 3D 밭(부채꼴 15~160 m) 위로 옮긴다: 격자·점·선 → 지면 위 인스턴스/정점/텍스처

## 월별 배정 (사용자 승인 2026-12-03)
| 월 | 주 | 보조 | 한 줄 |
|---|---|---|---|
| 3 | 09 L-System | 07 Curl Noise | 클릭 1번 = 문법 1세대, 밭 전체로 가지 침 / 꽃가루 빛이 방향 없이 떠오름 |
| 4 | 21 SDF & Metaballs + 37 Marching Squares | 44 Random Walk | 두 랜턴 빛 웅덩이 등고선이 줄어 떨어짐 / 0.3배 먼지 |
| 5 | 36 Abelian Sandpile | 10 Cellular Automata | 미룬 잡초가 무너져 번짐 / 잡초가 이웃 칸으로 퍼짐 |
| 6 | 04 Phyllotaxis | 22 Particle System | 해바라기 두 송이 꽃판이 황금각 나선으로 채워짐 / 꽃가루·열기 |
| 9 | 06 Fractal Brownian Motion | 01 Flow Field (+ 20 Poisson Disk) | 지평선까지 출렁이는 대지 / 마른 풀 바람 결, 띄엄띄엄 심긴 씨 |
| 10 | 28 Boids / Flocking | 03 Easing & Interpolation | 놓아준 상자들이 무리 지어 하늘로 / 흩어진 뒤 정적 |
| 11 | 42 Wave Function Collapse | 15 Voronoi Diagram | 새 고랑 청사진이 칸칸이 결정됨 / 옛 작물이 조각나 흙으로 |
| 12 | 13 Space Colonization | 38 Shape Morphing | 유인점이 적어 빨리 완성되는 작물 / 소원 글자 → 씨앗 |
| 공용 | 20 Poisson Disk (풀·소품 배치) · 07 Curl Noise (헛간 굴뚝 연기) · 14 DLA (11월 서리 성에) · 27 Harmonograph (엔딩, 배치 2 이후) | | 구현(배치 2 wt-b): `src/world.js` createGrass · `src/barn.js` createSmoke · `src/frost.js` |

## 배치 3 변경 (사용자 승인 2026-12-04 — 위 표와 다르면 이 표가 이김, 상세 = 각 mXX.md §배치 3 재기획)
| 월 | 주 | 보조 | 한 줄 |
|---|---|---|---|
| 3 | 09 L-System | 07 Curl Noise | 땅속 뿌리가 시간에 따라 세대 진행 / 흙 속 물기가 뿌리 끝으로 |
| 4 | 09 L-System | 44 Random Walk | 덜 자란 세대의 왜소한 나무 / 벌레가 잎을 파먹은 길 |
| 5 | 12 Differential Growth | 10 Cellular Automata | 덩굴이 구불구불 밀고 들어와 나무를 감음 / 가뭄이 칸칸이 번짐 |
| 6 | 13 Space Colonization | 22 Particle System | 두 큰 가지가 할 일(유인점) 쪽으로 폭발 성장 / 열기 |
| 9 | 06 fBm + 01 Flow Field | 31 TSP Art | (대지·바람 유지) / 혼자 이어 긋는 한붓 고랑 |
| 12 | 11 Reaction-Diffusion | 38 Shape Morphing | 해가 오를수록 빨리 녹는 눈 무늬 / 새싹 빛이 3월 씨앗으로 |
- 10·11월 = 배치 2 그대로. 카드 줄(`months.js` `algo`)은 배치 3 계약 커밋에서 갱신

## 전체 목록
| no | name | tags |
|---|---|---|
| 01 | Flow Field | noise, particle, vector |
| 02 | Trigonometric Wave | sin, cos, oscillation, wave |
| 03 | Easing & Interpolation | lerp, easing, motion, time |
| 04 | Phyllotaxis | golden-angle(137.5°), spiral, pattern, trig |
| 05 | Perlin / Simplex Noise | noise, random, texture, organic |
| 06 | Fractal Brownian Motion | fBm, fractal, octave, noise |
| 07 | Curl Noise | curl, fluid, vector, divergence-free |
| 08 | IFS & Fractal | IFS, chaos-game, self-similarity, recursive |
| 09 | L-System | grammar, recursive, branching, turtle |
| 10 | Cellular Automata | grid, rule, emergence, life |
| 11 | Reaction-Diffusion | diffusion, Turing, pattern, chemistry |
| 12 | Differential Growth | growth, organic, repulsion, curve |
| 13 | Space Colonization | branching, venation, growth, tree |
| 14 | Diffusion-Limited Aggregation | random-walk, aggregation, fractal, growth (성에·나뭇가지) |
| 15 | Voronoi Diagram | voronoi, spatial, cell, partition (균열) |
| 16 | Delaunay Triangulation | triangulation, mesh, dual, geometry |
| 17 | Circle Packing | packing, growth, collision, stippling |
| 18 | Truchet Tiles | tile, rotation, pattern, grid |
| 19 | Wang Tiles | tile, edge-matching, aperiodic, constraint |
| 20 | Poisson Disk Sampling | sampling, blue-noise, distribution (Bridson) |
| 21 | SDF & Metaballs | SDF, metaball, marching-squares, implicit |
| 22 | Particle System | emitter, lifespan, force, integration |
| 23 | Spring & Constraint | spring, verlet, constraint, cloth |
| 24 | N-Body Gravity | gravity, n-body, orbit, force |
| 25 | Double Pendulum | angular-velocity, chaos, gravity, pendulum |
| 26 | Elastic Collision | collision, momentum, restitution, physics |
| 27 | Harmonograph | damping, oscillation, lissajous, curve |
| 28 | Boids / Flocking | boids, swarm, agent, emergence (분리·정렬·응집) |
| 29 | Attractor System | attractor, gravity, lissajous, orbit |
| 30 | Penrose Tiling | tiling, aperiodic, geometry, pattern |
| 31 | TSP Art | pathfinding, optimization, single-line, stippling |
| 32 | Maze Generation | maze, DFS, backtracking, procedural |
| 33 | Escape-Time Fractal | fractal, complex-number, iteration, mandelbrot |
| 34 | Physarum (Slime Mold) | agent, trail, emergent, network |
| 35 | Quadtree | quadtree, recursive, spatial, subdivision |
| 36 | Abelian Sandpile | grid, avalanche, fractal, emergence |
| 37 | Marching Squares | contour, isoline, grid, scalar-field |
| 38 | Shape Morphing | interpolation, blend, transition, animation |
| 39 | Stippling | stippling, voronoi, lloyd, halftone |
| 40 | 2D Ray Casting | raycast, visibility, shadow, intersection |
| 41 | Strange Attractor | chaos, iteration, strange-attractor, fractal |
| 42 | Wave Function Collapse | constraint, tile, generative, procedural (엔트로피 낮은 칸부터) |
| 43 | Flow Map Visualization | vector-field, streamline, LIC, visualization |
| 44 | Random Walk | random, walk, stochastic, path |
| 45 | Dithering | pixel, halftone, error-diffusion, image |
| 46 | Agent System | agent, behavior, emergence, swarm |
| 47 | Chladni Figures | resonance, eigenmode, cymatics, wave |
