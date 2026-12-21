import { createHash } from 'node:crypto'
import { rolldown } from 'rolldown'

// Classic, ES2015 version of the same application for browsers without
// modules or dynamic import. CSS and web fonts come from the normal page.
export function legacy(origin) {
  let loader
  return {
    name: 'mytree-classic',
    apply: 'build',
    async buildStart() {
      const bundle = await rolldown({
        input: 'src/main.ts',
        transform: { target: 'es2015', define: {
          'import.meta.env.DEV': 'false',
          'import.meta.env.VITE_API_URL': JSON.stringify(origin),
          'import.meta.env.VITE_FLAT_ONLY': 'true',
        } },
        plugins: [{
          name: 'illustration-only',
          resolveId(id) {
            if (id.endsWith('.css') || id.startsWith('@fontsource') || id === './spatial') return '\0skip'
          },
          load(id) { if (id === '\0skip') return 'export function createViewer(){}' },
        }],
      })
      const emit = (name, source) => {
        const hash = createHash('sha256').update(source).digest('hex').slice(0,8)
        const fileName = 'assets/' + name + '-' + hash + '.js'
        this.emitFile({ type:'asset', fileName, source })
        return './' + fileName
      }
      try {
        const {output} = await bundle.generate({format:'iife', codeSplitting:false, minify:true})
        const classic = emit('classic', output[0].code)
        // Safari 10.1 understands module tags but cannot parse import().
        // Waiting for load also catches a failed module download without
        // ever starting a second instance on a successful navigation.
        loader = emit('startup', `window.addEventListener("load",function(){
  if(document.documentElement.hasAttribute("data-mytree"))return;
  var script=document.createElement("script");
  script.src="${classic}";
  document.head.appendChild(script);
});`)
      } finally { await bundle.close() }
    },
    transformIndexHtml() {
      return [{tag:'script',attrs:{defer:true,src:loader},injectTo:'body'}]
    },
  }
}
