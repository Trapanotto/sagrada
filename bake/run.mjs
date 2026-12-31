// The whole bake: model → simplified levels → light → streaming tree and surfaces.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const dir = '.bake'
mkdirSync(dir, { recursive: true })
const run = (cmd, ...args) => { console.log('▸', cmd, ...args); execFileSync(cmd, args, { stdio: 'inherit' }) }
run('node', 'bake/export.mjs', dir, 'model')
run('node', 'bake/lods.mjs', dir)
run(process.env.CXX ?? 'clang++', '-std=c++20', '-O3', '-ffast-math', '-pthread', '-o', dir + '/light', 'bake/light.cpp')
run(dir + '/light', dir, process.env.RAYS ?? '100')
run('node', 'bake/encode.mjs', dir, 'public/world')
run('node', 'bake/textures.mjs', 'model/materials', 'public/surface')
