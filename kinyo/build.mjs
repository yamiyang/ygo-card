import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'

for (const [name, entry] of [['template', 'index.tsx'], ['yugioh', 'index.ts']]) {
  const directory = `packages/${name}`
  await build({
    entryPoints: [`${directory}/src/${entry}`],
    outfile: `${directory}/dist/index.js`,
    bundle: true,
    packages: 'external',
    format: 'esm',
    target: 'es2022',
  })
  execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', `${directory}/tsconfig.json`], {
    stdio: 'inherit',
  })
}

await build({
  entryPoints: ['packages/yugioh/src/node.ts'],
  outfile: 'packages/yugioh/dist/node.js',
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'esm',
  target: 'node22',
})

await build({
  entryPoints: ['packages/yugioh/src/node-runtime.ts'],
  outfile: 'packages/yugioh/dist/node-runtime.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  minify: true,
})
