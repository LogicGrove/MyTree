import { copyFile, cp, readdir, unlink } from 'node:fs/promises'
import { build } from 'vite'

await build()
await copyFile('node_modules/three/LICENSE', 'dist/assets/three-LICENSE.txt')
for (const font of ['fraunces', 'nunito-sans']) {
  await copyFile(`node_modules/@fontsource-variable/${font}/LICENSE`, `dist/assets/${font}-OFL.txt`)
}

// Only the branch publishing mode needs a checked-in copy of the build.
if (process.argv.includes('--pages')) {
  await cp('dist/assets', 'assets', { recursive: true })
  await copyFile('dist/index.html', 'index.html')
  const current = new Set(await readdir('dist/assets'))
  for (const file of await readdir('assets')) {
    if (!current.has(file) && /-[\w-]{8}\.(js|css|woff2|webp|hdr)$/.test(file)) {
      await unlink(`assets/${file}`)
    }
  }
}

