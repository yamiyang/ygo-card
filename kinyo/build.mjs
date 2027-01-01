import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { copyFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs'
import { relative, sep } from 'node:path'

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

const yugiohPackage = 'packages/yugioh'
const mold = '../source/mold'
const files = new Set([
  'cn.ttf', 'cn_simplify.TTF', 'copyright.ttf', 'en.ttf', 'en_name.ttf',
  'jp.ttf', 'jp_notation.otf', 'link.ttf', 'number.ttf', 'password.ttf', 'race.ttf',
])
const imageDirectories = new Set(['arrow', 'attribute', 'frame', 'holo', 'icon', 'star'])
cpSync(mold, `${yugiohPackage}/dist/mold`, {
  recursive: true,
  filter(source) {
    const [directory, ...path] = relative(mold, source).split(sep)
    if (!directory) return true
    if (directory === 'font') return path.length === 0 || (path.length === 1 && files.has(path[0]))
    if (!imageDirectories.has(directory)) return false
    if (directory === 'attribute') return path.length < 2 || /\.png$/i.test(source)
    return path.length === 0 || (path.length === 1 && /\.(jpg|png)$/i.test(source))
  },
})
copyFileSync('../LICENSE', `${yugiohPackage}/dist/LICENSE`)
const readme = readFileSync('../README.md', 'utf8')
  .replace(
    /\]\((?!https?:|#)([^)]+)\)/g,
    (_, path) => `](https://github.com/yamiyang/ygo-card/blob/master/${path})`,
  )
  .replace(
    /(<img src=")(demo\/[^"]+)/g,
    (_, prefix, path) => `${prefix}https://raw.githubusercontent.com/yamiyang/ygo-card/master/${encodeURI(decodeURI(path))}`,
  )
writeFileSync(`${yugiohPackage}/README.md`, readme)
